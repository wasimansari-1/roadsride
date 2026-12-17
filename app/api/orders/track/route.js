import { getDb } from "@/lib/db";
import { str, cleanPhone, readJson } from "@/lib/validate";
import { rateLimit, tooMany } from "@/lib/ratelimit";

export const dynamic = "force-dynamic";

// Look up orders by order id, or all recent orders for a phone number.
export async function POST(req) {
  if (!rateLimit(req, "track", 20, 60_000)) return tooMany();
  try {
    const body = await readJson(req, 2_000);
    const orderId = str(body.orderId, 30).toUpperCase();
    const phone = cleanPhone(body.phone);
    if (phone.length !== 10) return Response.json({ error: "Enter the mobile number used for the order" }, { status: 400 });

    const db = await getDb();
    const query = { "customer.phone": phone, deleted: { $ne: true } };
    if (orderId) query.orderId = orderId;
    const orders = await db
      .collection("orders")
      .find(query, {
        projection: { _id: 0, orderId: 1, items: 1, total: 1, subtotal: 1, shipping: 1, discount: 1, status: 1, history: 1, createdAt: 1, courier: 1, trackingNumber: 1, paymentMethod: 1, paymentStatus: 1, payNow: 1, payLater: 1, amountPaid: 1, prepaidDiscount: 1, "payment.error": 1 },
      })
      .sort({ createdAt: -1 })
      .limit(10)
      .toArray();
    if (!orders.length) return Response.json({ error: "No order found with these details" }, { status: 404 });
    return Response.json({ orders });
  } catch (e) {
    console.error(e);
    return Response.json({ error: "Could not check the order right now" }, { status: 500 });
  }
}
