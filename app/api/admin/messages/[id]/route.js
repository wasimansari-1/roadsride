import { adminOnly } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { readJson, oid } from "@/lib/validate";

export const dynamic = "force-dynamic";

export const PATCH = adminOnly(async (req, { params }) => {
  const { id } = await params;
  const b = await readJson(req, 1_000);
  const db = await getDb();
  await db.collection("messages").updateOne({ _id: oid(id) }, { $set: { read: !!b.read } });
  return Response.json({ ok: true });
});

export const DELETE = adminOnly(async (req, { params }) => {
  const { id } = await params;
  const db = await getDb();
  await db.collection("messages").deleteOne({ _id: oid(id) });
  return Response.json({ ok: true });
});
