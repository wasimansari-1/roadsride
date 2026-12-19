import { revalidatePath } from "next/cache";
import { adminOnly } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { getSettings } from "@/lib/store";
import { payuConfig } from "@/lib/payu";
import { otpChannels } from "@/lib/otp-send";
import { DEFAULT_SETTINGS } from "@/lib/seed-data";
import { readJson, str, num, isEmail, text } from "@/lib/validate";

export const dynamic = "force-dynamic";

// Adds read-only gateway status for the Settings page (never the keys themselves).
// The email App Password is never sent back, only whether one is saved.
async function withPayu(db) {
  const { ready, mode } = payuConfig();
  const s = await getSettings(db);
  const otp = otpChannels(s);
  const { smtpPass, ...rest } = s;
  return { ...rest, smtpPass: "", smtpPassSet: !!smtpPass, payuReady: ready, payuMode: mode, otpEmail: otp.email, otpSms: otp.sms };
}

export const GET = adminOnly(async () => {
  const db = await getDb();
  return Response.json({ settings: await withPayu(db) });
});

export const PUT = adminOnly(async (req) => {
  const b = await readJson(req, 100_000);
  const s = {};
  const SNIPPET_KEYS = ["snippetHead", "snippetBody", "snippetFooter"];
  for (const [k, def] of Object.entries(DEFAULT_SETTINGS)) {
    if (b[k] === undefined || k === "codAdvanceSlabs" || k === "smtpPass") continue;
    if (typeof def === "number") s[k] = num(b[k]);
    else if (typeof def === "boolean") s[k] = !!b[k];
    else if (Array.isArray(def)) s[k] = (Array.isArray(b[k]) ? b[k] : []).map((x) => str(x, 40)).filter(Boolean).slice(0, 30);
    else if (SNIPPET_KEYS.includes(k)) s[k] = text(b[k], 25_000);
    else s[k] = k === "policyText" ? text(b[k], 4000) : str(b[k], 300);
  }
  if (s.smtpUser !== undefined) {
    s.smtpUser = s.smtpUser.trim().toLowerCase();
    if (s.smtpUser && !isEmail(s.smtpUser)) return Response.json({ error: "Login-code email: enter a valid Gmail address" }, { status: 400 });
    if (!s.smtpUser) s.smtpPass = ""; // clearing the address removes the saved password too
  }
  // An empty password box keeps the saved one; Google shows App Passwords with spaces.
  const newPass = str(b.smtpPass, 100).replace(/\s+/g, "");
  if (newPass) s.smtpPass = newPass;
  if (s.whatsapp !== undefined) s.whatsapp = s.whatsapp.replace(/\D/g, "");
  if (s.offerPopupCode !== undefined) s.offerPopupCode = s.offerPopupCode.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 20);
  for (const k of ["dispatchDays", "deliveryMinDays", "deliveryMaxDays"]) if (s[k] !== undefined) s[k] = Math.min(30, Math.round(s[k]));
  if (s.deliveryMinDays !== undefined && s.deliveryMaxDays !== undefined && s.deliveryMaxDays < s.deliveryMinDays) {
    return Response.json({ error: "“Delivered by” days must be the same or more than “Delivered from”" }, { status: 400 });
  }
  if (s.prepaidDiscountPercent !== undefined) s.prepaidDiscountPercent = Math.min(50, s.prepaidDiscountPercent);
  if (b.defaultPaymentMethod !== undefined) s.defaultPaymentMethod = b.defaultPaymentMethod === "ONLINE" ? "ONLINE" : "COD";
  if (s.codAdvanceAmount !== undefined) s.codAdvanceAmount = Math.max(1, Math.min(5000, Math.round(s.codAdvanceAmount)));
  if (b.codAdvanceSlabs !== undefined) {
    // Booking amount by order total: up to 10 slabs, one per "up to" value, smallest first.
    const seen = new Set();
    s.codAdvanceSlabs = (Array.isArray(b.codAdvanceSlabs) ? b.codAdvanceSlabs : [])
      .map((x) => ({ upTo: Math.round(num(x?.upTo)), amount: Math.round(num(x?.amount)) }))
      .filter((x) => x.upTo > 0 && x.upTo <= 1_000_000 && x.amount > 0 && x.amount <= 5000 && !seen.has(x.upTo) && seen.add(x.upTo))
      .sort((a, c) => a.upTo - c.upTo)
      .slice(0, 10);
  }
  if ((s.onlinePaymentEnabled || s.codAdvanceEnabled) && !payuConfig().ready) {
    return Response.json({ error: "PayU keys are not set on the server yet (PAYU_KEY, PAYU_SALT)" }, { status: 400 });
  }
  const db = await getDb();
  if (s.offerPopupEnabled && !(await db.collection("coupons").findOne({ code: s.offerPopupCode || "-", active: true }))) {
    return Response.json({ error: "Offer pop-up: create an active coupon with this code first (Coupons → New coupon)" }, { status: 400 });
  }
  await db.collection("settings").updateOne({ _id: "store" }, { $set: s }, { upsert: true });
  revalidatePath("/", "layout");
  return Response.json({ settings: await withPayu(db) });
});
