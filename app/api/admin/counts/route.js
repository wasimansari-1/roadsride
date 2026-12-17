import { adminOnly } from "@/lib/auth";
import { getDb } from "@/lib/db";

export const dynamic = "force-dynamic";

// Small numbers for the sidebar badges: things that need the admin's attention.
export const GET = adminOnly(async () => {
  const db = await getDb();
  const [orders, reviews, messages] = await Promise.all([
    db.collection("orders").countDocuments({ status: "pending", deleted: { $ne: true } }),
    db.collection("reviews").countDocuments({ $or: [{ status: "pending" }, { reports: { $gt: 0 } }] }),
    db.collection("messages").countDocuments({ read: false }),
  ]);
  return Response.json({ orders, reviews, messages });
});
