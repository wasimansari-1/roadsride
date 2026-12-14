import { adminOnly } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { serialize } from "@/lib/store";

export const dynamic = "force-dynamic";

export const GET = adminOnly(async () => {
  const db = await getDb();
  const [list, leads] = await Promise.all([
    db.collection("subscribers").find({}).sort({ createdAt: -1 }).limit(1000).toArray(),
    db.collection("leads").find({}).sort({ createdAt: -1 }).limit(1000).toArray(),
  ]);
  return Response.json({ subscribers: list.map(serialize), leads: leads.map(serialize) });
});
