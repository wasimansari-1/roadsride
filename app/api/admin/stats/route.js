import { adminOnly } from "@/lib/auth";
import { getDb } from "@/lib/db";

export const dynamic = "force-dynamic";

export const GET = adminOnly(async () => {
  const db = await getDb();
  const orders = db.collection("orders");
  const now = new Date();
  const startToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const start30 = new Date(startToday.getTime() - 29 * 86400000);

  const notDeleted = { deleted: { $ne: true } };
  const [byStatus, today, last30, daily, top, lowStock, recent, unread] = await Promise.all([
    orders.aggregate([{ $match: notDeleted }, { $group: { _id: "$status", count: { $sum: 1 }, revenue: { $sum: "$total" } } }]).toArray(),
    orders.aggregate([
      { $match: { ...notDeleted, createdAt: { $gte: startToday }, status: { $nin: ["cancelled", "payment_pending"] } } },
      { $group: { _id: null, count: { $sum: 1 }, revenue: { $sum: "$total" } } },
    ]).toArray(),
    orders.aggregate([
      { $match: { ...notDeleted, createdAt: { $gte: start30 }, status: { $nin: ["cancelled", "payment_pending"] } } },
      { $group: { _id: null, count: { $sum: 1 }, revenue: { $sum: "$total" } } },
    ]).toArray(),
    orders.aggregate([
      { $match: { ...notDeleted, createdAt: { $gte: start30 }, status: { $nin: ["cancelled", "payment_pending"] } } },
      { $group: { _id: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt", timezone: "+05:30" } }, revenue: { $sum: "$total" }, count: { $sum: 1 } } },
      { $sort: { _id: 1 } },
    ]).toArray(),
    orders.aggregate([
      { $match: { ...notDeleted, status: { $nin: ["cancelled", "payment_pending"] } } },
      { $unwind: "$items" },
      { $group: { _id: "$items.slug", name: { $first: "$items.name" }, image: { $first: "$items.image" }, qty: { $sum: "$items.qty" }, revenue: { $sum: { $multiply: ["$items.price", "$items.qty"] } } } },
      { $sort: { qty: -1 } },
      { $limit: 5 },
    ]).toArray(),
    db.collection("products").find({ stock: { $lte: 10 } }, { projection: { name: 1, stock: 1, images: { $slice: 1 } } }).limit(10).toArray(),
    orders.find({ ...notDeleted, status: { $ne: "payment_pending" } }, { projection: { orderId: 1, "customer.name": 1, "customer.city": 1, total: 1, status: 1, createdAt: 1 } }).sort({ createdAt: -1 }).limit(6).toArray(),
    db.collection("messages").countDocuments({ read: false }),
  ]);

  // Fill missing days so the chart has 30 bars.
  const map = new Map(daily.map((d) => [d._id, d]));
  const days = [];
  for (let i = 0; i < 30; i++) {
    const d = new Date(start30.getTime() + i * 86400000 + 5.5 * 3600000);
    const key = d.toISOString().slice(0, 10);
    days.push({ date: key, revenue: map.get(key)?.revenue || 0, count: map.get(key)?.count || 0 });
  }

  const status = Object.fromEntries(byStatus.map((s) => [s._id, s.count]));
  const totalOrders = byStatus.reduce((s, x) => s + x.count, 0);
  const totalRevenue = byStatus.filter((s) => s._id !== "cancelled" && s._id !== "payment_pending").reduce((s, x) => s + x.revenue, 0);

  return Response.json({
    totalOrders,
    totalRevenue,
    status,
    today: today[0] || { count: 0, revenue: 0 },
    last30: last30[0] || { count: 0, revenue: 0 },
    days,
    top,
    lowStock,
    recent,
    unread,
  });
});
