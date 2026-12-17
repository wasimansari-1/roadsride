import { adminOnly } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { serialize } from "@/lib/store";
import { readJson, oid, str } from "@/lib/validate";

export const dynamic = "force-dynamic";

const STATUSES = ["payment_pending", "pending", "confirmed", "shipped", "delivered", "cancelled", "returned"];
const RESTOCK = ["cancelled", "returned"];
const PAY_STATUSES = ["pending", "paid", "advance_paid", "failed", "refunded"];

export const PATCH = adminOnly(async (req, { params }) => {
  const { id } = await params;
  const b = await readJson(req, 5_000);
  const db = await getDb();
  const orders = db.collection("orders");
  const order = await orders.findOne({ _id: oid(id) });
  if (!order) return Response.json({ error: "Order not found" }, { status: 404 });

  if (b.restore) {
    const r = await orders.findOneAndUpdate(
      { _id: order._id },
      { $set: { deleted: false, updatedAt: new Date() }, $unset: { deletedAt: "" } },
      { returnDocument: "after" }
    );
    return Response.json({ order: serialize(r) });
  }

  const set = { updatedAt: new Date() };
  const push = {};
  if (b.courier !== undefined) set.courier = str(b.courier, 60);
  if (b.trackingNumber !== undefined) set.trackingNumber = str(b.trackingNumber, 80);
  if (b.adminNote !== undefined) set.adminNote = str(b.adminNote, 500);
  if (b.paymentStatus && PAY_STATUSES.includes(b.paymentStatus)) set.paymentStatus = b.paymentStatus;

  if (b.status && b.status !== order.status) {
    if (!STATUSES.includes(b.status)) return Response.json({ error: "Invalid status" }, { status: 400 });
    set.status = b.status;
    // Cash collected on delivery completes the payment for COD and COD + booking orders.
    if (b.status === "delivered" && order.paymentMethod !== "ONLINE") {
      set.paymentStatus = "paid";
      set.amountPaid = order.total;
    }
    push.history = { status: b.status, at: new Date(), note: str(b.note, 200) };

    // Put stock back when an order is cancelled/returned, take it again if re-opened.
    const wasOut = RESTOCK.includes(order.status);
    const nowOut = RESTOCK.includes(b.status);
    if (wasOut !== nowOut) {
      const sign = nowOut ? 1 : -1;
      for (const it of order.items) {
        await db.collection("products").updateOne({ slug: it.slug }, { $inc: { stock: sign * it.qty, sold: -sign * it.qty } });
      }
    }
  }

  const update = { $set: set };
  if (push.history) update.$push = push;
  const r = await orders.findOneAndUpdate({ _id: order._id }, update, { returnDocument: "after" });
  return Response.json({ order: serialize(r) });
});

export const DELETE = adminOnly(async (req, { params }) => {
  const { id } = await params;
  const permanent = new URL(req.url).searchParams.get("permanent") === "1";
  const db = await getDb();
  if (permanent) {
    await db.collection("orders").deleteOne({ _id: oid(id) });
  } else {
    const now = new Date();
    await db.collection("orders").updateOne({ _id: oid(id) }, { $set: { deleted: true, deletedAt: now, updatedAt: now } });
  }
  return Response.json({ ok: true, permanent });
});
