// Unpaid online orders hold stock only for a short time.
export const PAYMENT_WINDOW_MIN = 30;

// Puts stock (and the coupon use) back for an order that will not go ahead.
export async function releaseStock(db, order) {
  for (const it of order.items) {
    await db.collection("products").updateOne({ slug: it.slug }, { $inc: { stock: it.qty, sold: -it.qty } });
  }
  if (order.coupon) await db.collection("coupons").updateOne({ code: order.coupon, used: { $gt: 0 } }, { $inc: { used: -1 } });
}

// Cancels online orders whose payment was never completed. Cheap; called on new orders and in admin.
export async function expireUnpaid(db) {
  const cutoff = new Date(Date.now() - PAYMENT_WINDOW_MIN * 60_000);
  const stale = await db.collection("orders").find({ status: "payment_pending", createdAt: { $lt: cutoff } }).limit(50).toArray();
  for (const o of stale) {
    const now = new Date();
    // The status filter makes this safe if two requests race: only one wins and restocks.
    const r = await db.collection("orders").updateOne(
      { _id: o._id, status: "payment_pending" },
      { $set: { status: "cancelled", paymentStatus: "failed", updatedAt: now }, $push: { history: { status: "cancelled", at: now, note: "Payment not completed" } } }
    );
    if (r.modifiedCount) await releaseStock(db, o);
  }
}
