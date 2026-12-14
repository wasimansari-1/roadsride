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
  if (s.offerPopupCode !== undefined) s.offerPopupCode = s.offerPopupCode.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 20);
  for (const k of ["dispatchDays", "deliveryMinDays", "deliveryMaxDays"]) if (s[k] !== undefined) s[k] = Math.min(30, Math.round(s[k]));
  if (s.deliveryMinDays !== undefined && s.deliveryMaxDays !== undefined && s.deliveryMaxDays < s.deliveryMinDays) {
    return Response.json({ error: "“Delivered by” days must be the same or more than “Delivered from”" }, { status: 400 });
  }
  const db = await getDb();
  if (s.offerPopupEnabled && !(await db.collection("coupons").findOne({ code: s.offerPopupCode || "-", active: true }))) {
    return Response.json({ error: "Offer pop-up: create an active coupon with this code first (Coupons → New coupon)" }, { status: 400 });
  }
  await db.collection("settings").updateOne({ _id: "store" }, { $set: s }, { upsert: true });
  revalidatePath("/");
  return Response.json({ settings: await getSettings(db) });
});
