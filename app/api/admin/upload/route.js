import { Binary } from "mongodb";
import { adminOnly } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { readJson } from "@/lib/validate";

export const dynamic = "force-dynamic";

const TYPES = ["image/webp", "image/jpeg", "image/png", "image/avif"];

// Images are resized and compressed in the browser first, then stored in MongoDB.
export const POST = adminOnly(async (req) => {
  const b = await readJson(req, 3_500_000);
  const m = /^data:(image\/[a-z+]+);base64,(.+)$/.exec(String(b.data || ""));
  if (!m || !TYPES.includes(m[1])) return Response.json({ error: "Please upload a JPG, PNG or WebP image" }, { status: 400 });
  const buf = Buffer.from(m[2], "base64");
  if (buf.length > 2_500_000) return Response.json({ error: "Image is too large (max 2.5 MB after compression)" }, { status: 413 });
  const db = await getDb();
  const r = await db.collection("images").insertOne({ data: new Binary(buf), type: m[1], size: buf.length, createdAt: new Date() });
  return Response.json({ url: `/api/img/${r.insertedId}` });
});
