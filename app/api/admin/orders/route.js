import { adminOnly } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { serialize } from "@/lib/store";
import { expireUnpaid } from "@/lib/orders";

export const dynamic = "force-dynamic";

const STATUSES = ["payment_pending", "pending", "confirmed", "shipped", "delivered", "cancelled", "returned"];

export const GET = adminOnly(async (req) => {
  const url = new URL(req.url);
  const status = url.searchParams.get("status") || "";
  const q = (url.searchParams.get("q") || "").trim().slice(0, 60);
  const page = Math.max(1, parseInt(url.searchParams.get("page") || "1", 10));
  const limit = 20;

  const filter = {};
  // "All" hides online orders that are still waiting for payment; they have their own tab.
  if (STATUSES.includes(status)) filter.status = status;
  else filter.status = { $ne: "payment_pending" };
  if (q) {
    const esc = q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    filter.$or = [
      { orderId: { $regex: esc, $options: "i" } },
      { "customer.name": { $regex: esc, $options: "i" } },
      { "customer.phone": { $regex: esc } },
      { "customer.city": { $regex: esc, $options: "i" } },
    ];
  }

  const db = await getDb();
  await expireUnpaid(db).catch((e) => console.error("expireUnpaid", e));
  const [orders, total, counts] = await Promise.all([
    db.collection("orders").find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).toArray(),
    db.collection("orders").countDocuments(filter),
    db.collection("orders").aggregate([{ $group: { _id: "$status", n: { $sum: 1 } } }]).toArray(),
  ]);
  return Response.json({
    orders: orders.map(serialize),
    total,
    page,
    pages: Math.max(1, Math.ceil(total / limit)),
    counts: Object.fromEntries(counts.map((c) => [c._id, c.n])),
  });
});
