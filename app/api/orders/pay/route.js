import { getDb } from "@/lib/db";
import { getSettings, paymentMethods } from "@/lib/store";
import { PAYMENT_WINDOW_MIN } from "@/lib/orders";
import { sendOrderEmails } from "@/lib/order-email";
import { startPayment } from "@/lib/checkout-payment";
import { str, cleanPhone, readJson } from "@/lib/validate";
import { rateLimit, tooMany } from "@/lib/ratelimit";

export const dynamic = "force-dynamic";

// For an order still waiting for payment: { action: "retry" } starts a new PayU attempt,
// { action: "cod" } switches it to plain Cash on Delivery (when the store allows that).
export async function POST(req) {
  if (!rateLimit(req, "order-pay", 10, 60_000)) return tooMany();
  try {
    const b = await readJson(req, 2_000);
    const orderId = str(b.orderId, 30).toUpperCase();
    const phone = cleanPhone(b.phone);
    const db = await getDb();
    const order = await db.collection("orders").findOne({ orderId, "customer.phone": phone });
    if (!order) return Response.json({ error: "Order not found" }, { status: 404 });
    if (order.status !== "payment_pending") return Response.json({ error: "This order no longer needs a payment" }, { status: 409 });
    if (Date.now() - new Date(order.createdAt).getTime() > PAYMENT_WINDOW_MIN * 60_000) {
      return Response.json({ error: "This order has expired. Please place it again." }, { status: 410 });
    }

    if (b.action === "cod") {
      const settings = await getSettings(db);
      if (!paymentMethods(settings, order.items || []).includes("COD")) return Response.json({ error: "Cash on Delivery is not available" }, { status: 400 });
      const total = order.total + (order.prepaidDiscount || 0);
      const now = new Date();
      const updated = await db.collection("orders").findOneAndUpdate(
        { _id: order._id, status: "payment_pending" },
        {
          $set: { paymentMethod: "COD", paymentStatus: "pending", prepaidDiscount: 0, total, payNow: 0, payLater: total, status: "pending", updatedAt: now },
          $push: { history: { status: "pending", at: now, note: "Customer switched to Cash on Delivery" } },
        },
        { returnDocument: "after" }
      );
      if (updated) await sendOrderEmails(updated, settings);
      return Response.json({ ok: true, total });
    }

    return Response.json({ pay: await startPayment(db, order, req) });
  } catch (e) {
    console.error(e);
    return Response.json({ error: "Could not start the payment" }, { status: 500 });
  }
}
