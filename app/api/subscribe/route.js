import { getDb } from "@/lib/db";
import { str, isEmail, readJson } from "@/lib/validate";
import { rateLimit, tooMany } from "@/lib/ratelimit";

export const dynamic = "force-dynamic";

export async function POST(req) {
  if (!rateLimit(req, "subscribe", 5, 60_000)) return tooMany();
  try {
    const b = await readJson(req, 1_000);
    const email = str(b.email, 120).toLowerCase();
    if (!isEmail(email)) return Response.json({ error: "Please enter a valid email" }, { status: 400 });
    const db = await getDb();
    await db.collection("subscribers").updateOne({ email }, { $setOnInsert: { email, createdAt: new Date() } }, { upsert: true });
    return Response.json({ ok: true });
  } catch (e) {
    console.error(e);
    return Response.json({ error: "Could not subscribe right now" }, { status: 500 });
  }
}
