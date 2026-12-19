import { revalidatePath } from "next/cache";
import { adminOnly } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { serialize } from "@/lib/store";
import { readJson } from "@/lib/validate";
import { cleanReview } from "@/lib/review-input";

export const dynamic = "force-dynamic";

const STATUSES = ["pending", "approved", "hidden"];

export const GET = adminOnly(async (req) => {
  const url = new URL(req.url);
  const status = url.searchParams.get("status") || "";
  const product = url.searchParams.get("product") || "";
  const page = Math.max(1, parseInt(url.searchParams.get("page") || "1", 10));
  const limit = 20;
  const filter = {};
  if (STATUSES.includes(status)) filter.status = status;
  if (status === "reported") filter.reports = { $gt: 0 };
  if (product) filter.product = product;

  const db = await getDb();
  const col = db.collection("reviews");
  const [list, total, counts] = await Promise.all([
    col.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).toArray(),
    col.countDocuments(filter),
    col.aggregate([{ $group: { _id: "$status", n: { $sum: 1 } } }]).toArray(),
  ]);
  const reported = await col.countDocuments({ reports: { $gt: 0 } });
  return Response.json({
    reviews: list.map(serialize),
    total,
    page,
    pages: Math.max(1, Math.ceil(total / limit)),
    counts: { ...Object.fromEntries(counts.map((c) => [c._id, c.n])), reported },
  });
});

// Admin adds a review by hand, e.g. to bring over reviews from the old website.
export const POST = adminOnly(async (req) => {
  const db = await getDb();
  const r = await cleanReview(db, await readJson(req, 3_500_000), { requireProduct: true });
  if (r.error) return Response.json({ error: r.error }, { status: 400 });
  const doc = { helpful: 0, reports: 0, phone: "", source: "admin", status: "approved", ...r.data };
  const ins = await db.collection("reviews").insertOne(doc);
  revalidatePath("/", "layout");
  return Response.json({ review: serialize({ ...doc, _id: ins.insertedId }) });
});
