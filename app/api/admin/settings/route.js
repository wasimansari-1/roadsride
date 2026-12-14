import { revalidatePath } from "next/cache";
import { adminOnly } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { getSettings } from "@/lib/store";
import { DEFAULT_SETTINGS } from "@/lib/seed-data";
import { readJson, str, num } from "@/lib/validate";

export const dynamic = "force-dynamic";

export const GET = adminOnly(async () => {
  const db = await getDb();
  return Response.json({ settings: await getSettings(db) });
});

export const PUT = adminOnly(async (req) => {
  const b = await readJson(req, 20_000);
  const s = {};
  for (const [k, def] of Object.entries(DEFAULT_SETTINGS)) {
    if (b[k] === undefined) continue;
    if (typeof def === "number") s[k] = num(b[k]);
    else if (typeof def === "boolean") s[k] = !!b[k];
    else if (Array.isArray(def)) s[k] = (Array.isArray(b[k]) ? b[k] : []).map((x) => str(x, 40)).filter(Boolean).slice(0, 30);
    else s[k] = str(b[k], 300);
  }
  if (s.whatsapp !== undefined) s.whatsapp = s.whatsapp.replace(/\D/g, "");
  const db = await getDb();
  await db.collection("settings").updateOne({ _id: "store" }, { $set: s }, { upsert: true });
  revalidatePath("/");
  return Response.json({ settings: await getSettings(db) });
});
