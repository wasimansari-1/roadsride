import { adminOnly } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { serialize } from "@/lib/store";

export const dynamic = "force-dynamic";

export const GET = adminOnly(async () => {
  const db = await getDb();
  const list = await db.collection("messages").find({}).sort({ createdAt: -1 }).limit(200).toArray();
  return Response.json({ messages: list.map(serialize) });
});
