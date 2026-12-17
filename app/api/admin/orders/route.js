import { adminOnly } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { serialize } from "@/lib/store";
import { expireUnpaid } from "@/lib/orders";

export const dynamic = "force-dynamic";

const STATUSES = ["payment_pending", "pending", "confirmed", "shipped", "delivered", "cancelled", "returned"];
const IST_MS = 5.5 * 3600 * 1000;

function istMidnight(y, m, d) {
  return new Date(Date.UTC(y, m, d) - IST_MS);
}

function dateRange(preset) {
  if (!preset || preset === "all") return null;
  const nowIst = new Date(Date.now() + IST_MS);
  const y = nowIst.getUTCFullYear();
  const m = nowIst.getUTCMonth();
  const d = nowIst.getUTCDate();

  switch (preset) {
    case "today":
      return { $gte: istMidnight(y, m, d) };
    case "yesterday":
      return { $gte: istMidnight(y, m, d - 1), $lt: istMidnight(y, m, d) };
    case "last_7":
      return { $gte: istMidnight(y, m, d - 6) };
    case "last_30":
      return { $gte: istMidnight(y, m, d - 29) };
    case "this_month":
      return { $gte: istMidnight(y, m, 1) };
    case "last_6_months":
      return { $gte: istMidnight(y, m - 6, d) };
    case "this_year":
      return { $gte: istMidnight(y, 0, 1) };
    case "last_year":
      return { $gte: istMidnight(y - 1, 0, 1), $lt: istMidnight(y, 0, 1) };
    default:
      return null;
  }
}

export const GET = adminOnly(async (req) => {
  const url = new URL(req.url);
  const status = url.searchParams.get("status") || "";
  const date = url.searchParams.get("date") || "all";
  const q = (url.searchParams.get("q") || "").trim().slice(0, 60);
  const page = Math.max(1, parseInt(url.searchParams.get("page") || "1", 10));
  const limit = 20;

  const createdRange = dateRange(date);
  const dateFilter = createdRange ? { createdAt: createdRange } : {};
  const filter = { ...dateFilter };

  if (status === "deleted") {
    filter.deleted = true;
  } else {
    filter.deleted = { $ne: true };
    // "All" hides online orders that are still waiting for payment; they have their own tab.
    if (STATUSES.includes(status)) filter.status = status;
    else filter.status = { $ne: "payment_pending" };
  }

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
  const col = db.collection("orders");

  const [orders, total, statusCounts, deletedCount, sumAgg] = await Promise.all([
    col.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).toArray(),
    col.countDocuments(filter),
    col.aggregate([{ $match: { ...dateFilter, deleted: { $ne: true } } }, { $group: { _id: "$status", n: { $sum: 1 } } }]).toArray(),
    col.countDocuments({ ...dateFilter, deleted: true }),
    col.aggregate([{ $match: filter }, { $group: { _id: null, amount: { $sum: "$total" } } }]).toArray(),
  ]);

  const counts = Object.fromEntries(statusCounts.map((c) => [c._id, c.n]));
  counts.deleted = deletedCount;
  counts.all = Object.entries(counts)
    .filter(([k]) => k !== "payment_pending" && k !== "deleted")
    .reduce((s, [, n]) => s + n, 0);

  return Response.json({
    orders: orders.map(serialize),
    total,
    totalAmount: sumAgg[0]?.amount || 0,
    page,
    pages: Math.max(1, Math.ceil(total / limit)),
    counts,
  });
});
