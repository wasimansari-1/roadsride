import { ObjectId } from "mongodb";
import { getDb } from "@/lib/db";
import { readJson } from "@/lib/validate";
import { rateLimit, tooMany } from "@/lib/ratelimit";

export const dynamic = "force-dynamic";

// POST { type: "helpful" | "report" }. The browser also remembers votes so one person votes once.
export async function POST(req, { params }) {
  if (!rateLimit(req, "review-vote", 20, 60_000)) return tooMany();
  const { id } = await params;
  if (!ObjectId.isValid(id)) return Response.json({ error: "Not found" }, { status: 404 });
  try {
    const b = await readJson(req, 500);
    const field = b.type === "report" ? "reports" : "helpful";
    const db = await getDb();
    const r = await db.collection("reviews").updateOne({ _id: new ObjectId(id), status: "approved" }, { $inc: { [field]: 1 } });
    if (!r.matchedCount) return Response.json({ error: "Not found" }, { status: 404 });
    return Response.json({ ok: true });
  } catch (e) {
    console.error(e);
    return Response.json({ error: "Could not save" }, { status: 500 });
  }
}
