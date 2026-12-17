import { verifyResponse } from "./payu";
import { inr } from "./format";
import { getSettings } from "./store";
import { sendOrderEmails } from "./order-email";

// Reads PayU's POST (form or JSON) into a plain object.
export async function readPayuBody(req) {
  const type = req.headers.get("content-type") || "";
  if (type.includes("application/json")) return await req.json();
  const form = await req.formData();
  return Object.fromEntries([...form.entries()].map(([k, v]) => [k, String(v)]));
}

// Applies a PayU result to its order. Safe to call twice (return page + webhook).
export async function applyPayuResult(db, p) {
  if (!verifyResponse(p)) return { ok: false, reason: "bad-hash" };
  const orders = db.collection("orders");
  const order = await orders.findOne({ orderId: String(p.udf1 || "") });
  if (!order || !String(p.txnid || "").startsWith(`${order.orderId}T`)) return { ok: false, reason: "unknown-order" };

  const now = new Date();
  const info = {
    "payment.txnid": p.txnid,
    "payment.mihpayid": p.mihpayid || "",
    "payment.mode": p.mode || "",
    "payment.bankRef": p.bank_ref_num || "",
    "payment.status": p.status,
    "payment.updatedAt": now,
  };

  if (p.status !== "success") {
    if (order.paymentStatus === "paid" || order.paymentStatus === "advance_paid") return { ok: true, orderId: order.orderId };
    await orders.updateOne({ _id: order._id }, { $set: { ...info, paymentStatus: "failed", "payment.error": String(p.error_Message || p.field9 || "Payment failed").slice(0, 200), updatedAt: now } });
    return { ok: true, orderId: order.orderId, paid: false };
  }

  // The amount must match what we asked for; anything else is held for a manual check.
  if (Math.abs(Number(p.amount) - order.payNow) > 0.01) {
    await orders.updateOne({ _id: order._id }, { $set: { ...info, "payment.error": `Amount mismatch: got ${p.amount}, expected ${order.payNow}`, updatedAt: now } });
    return { ok: false, reason: "amount", orderId: order.orderId };
  }

  const paidStatus = order.paymentMethod === "ONLINE" ? "paid" : "advance_paid";
  const reopen = order.status === "cancelled"; // paid after the 30-minute window
  const note = `${order.paymentMethod === "ONLINE" ? "Paid online" : "Booking amount paid"} ${inr(order.payNow)} (PayU ${p.mihpayid || p.txnid})`;
  const r = await orders.updateOne(
    { _id: order._id, paymentStatus: { $nin: ["paid", "advance_paid"] } },
    {
      $set: { ...info, paymentStatus: paidStatus, amountPaid: order.payNow, "payment.paidAt": now, ...(order.status === "payment_pending" || reopen ? { status: "pending" } : {}), updatedAt: now },
      $push: { history: { status: "pending", at: now, note: reopen ? `${note} – order reopened` : note } },
    }
  );
  // A reopened order takes its stock again.
  if (r.modifiedCount && reopen) {
    for (const it of order.items) await db.collection("products").updateOne({ slug: it.slug }, { $inc: { stock: -it.qty, sold: it.qty } });
  }
  if (r.modifiedCount) {
    const settings = await getSettings(db);
    const updatedOrder = {
      ...order,
      paymentStatus: paidStatus,
      amountPaid: order.payNow,
      ...(order.status === "payment_pending" || reopen ? { status: "pending" } : {}),
    };
    await sendOrderEmails(updatedOrder, settings);
  }
  return { ok: true, orderId: order.orderId, paid: true };
}
