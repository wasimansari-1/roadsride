import { revalidatePath } from "next/cache";
import { adminOnly } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { serialize } from "@/lib/store";
import { readJson, oid, str, text } from "@/lib/validate";
import { cleanReview } from "@/lib/review-input";

export const dynamic = "force-dynamic";

// PATCH { status } | { reply } | { clearReports } | full edit fields
export const PATCH = adminOnly(async (req, { params }) => {
  const { id } = await params;
  const b = await readJson(req, 3_500_000);
  const db = await getDb();
  const set = {};

  if (b.status !== undefined) {
    if (!["pending", "approved", "hidden"].includes(b.status)) return Response.json({ error: "Invalid status" }, { status: 400 });
    set.status = b.status;
  }
  if (b.reply !== undefined) {
    const t = text(b.reply, 1000);
    set.reply = t ? { text: t, at: new Date() } : null;
  }
  if (b.clearReports) set.reports = 0;
  if (b.edit) {
    const r = await cleanReview(db, b.edit, { requireProduct: false });
    if (r.error) return Response.json({ error: r.error }, { status: 400 });
    Object.assign(set, r.data);
  }
  if (!Object.keys(set).length) return Response.json({ error: "Nothing to change" }, { status: 400 });

  const r = await db.collection("reviews").findOneAndUpdate({ _id: oid(id) }, { $set: set }, { returnDocument: "after" });
  if (!r) return Response.json({ error: "Review not found" }, { status: 404 });
  revalidatePath("/", "layout");
  return Response.json({ review: serialize(r) });
});

export const DELETE = adminOnly(async (req, { params }) => {
  const { id } = await params;
  const db = await getDb();
  await db.collection("reviews").deleteOne({ _id: oid(id) });
  revalidatePath("/", "layout");
  return Response.json({ ok: true });
});
