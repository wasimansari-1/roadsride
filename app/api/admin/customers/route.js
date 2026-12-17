import { adminOnly } from "@/lib/auth";
import { getDb } from "@/lib/db";

export const dynamic = "force-dynamic";

// Customers are built from orders (guest checkout), grouped by mobile number.
export const GET = adminOnly(async (req) => {
  const q = (new URL(req.url).searchParams.get("q") || "").trim().slice(0, 60);
  const db = await getDb();
  const pipeline = [
    { $sort: { createdAt: -1 } },
    {
      $group: {
        _id: "$customer.phone",
        name: { $first: "$customer.name" },
        email: { $first: "$customer.email" },
        city: { $first: "$customer.city" },
        state: { $first: "$customer.state" },
        orders: { $sum: 1 },
        spent: { $sum: { $cond: [{ $in: ["$status", ["cancelled", "returned"]] }, 0, "$total"] } },
        lastOrder: { $first: "$createdAt" },
      },
    },
    { $sort: { lastOrder: -1 } },
    { $limit: 500 },
  ];
  const match = { deleted: { $ne: true } };
  if (q) {
    const esc = q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    match.$or = [{ "customer.name": { $regex: esc, $options: "i" } }, { "customer.phone": { $regex: esc } }];
  }
  pipeline.unshift({ $match: match });
  const list = await db.collection("orders").aggregate(pipeline).toArray();
  return Response.json({ customers: list.map((c) => ({ ...c, phone: c._id })) });
});
