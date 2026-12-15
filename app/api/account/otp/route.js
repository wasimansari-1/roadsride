import crypto from "crypto";
import { getDb } from "@/lib/db";
import { getSettings } from "@/lib/store";
import { otpChannels, sendOtp } from "@/lib/otp-send";
import { hashCode } from "@/lib/customer";
import { str, cleanPhone, isPhone, isEmail, readJson } from "@/lib/validate";
import { rateLimit, tooMany } from "@/lib/ratelimit";

export const dynamic = "force-dynamic";

// POST { target, mode, name }: target is a 10-digit mobile number or an email. Sends a 6-digit code.
// mode "login" needs an existing account; "signup" needs a name (an existing account just logs in).
export async function POST(req) {
  if (!rateLimit(req, "otp-send", 5, 10 * 60_000)) return tooMany();
  try {
    const b = await readJson(req, 1_000);
    const raw = str(b.target, 120).toLowerCase();
    const channel = raw.includes("@") ? "email" : "sms";
    const target = channel === "email" ? raw : cleanPhone(raw);
    if (channel === "email" ? !isEmail(target) : !isPhone(target)) {
      return Response.json({ error: channel === "email" ? "Please enter a valid email" : "Please enter a valid 10-digit mobile number" }, { status: 400 });
    }
    const mode = b.mode === "signup" ? "signup" : b.mode === "login" ? "login" : "";
    if (mode === "signup" && str(b.name, 60).length < 2) return Response.json({ error: "Please enter your name" }, { status: 400 });

    const db = await getDb();
    const settings = await getSettings(db);
    if (!otpChannels(settings)[channel]) {
      return Response.json({ error: channel === "email" ? "Email login is not available. Please use your mobile number." : "Mobile login is not available. Please use your email." }, { status: 400 });
    }

    if (mode === "login" && !(await db.collection("customers").findOne({ [channel === "email" ? "email" : "phone"]: target }, { projection: { _id: 1 } }))) {
      return Response.json({ error: "No account found. Please sign up first.", noAccount: true }, { status: 404 });
    }

    const otps = db.collection("otps");
    const now = new Date();
    // At most one code a minute and five an hour for the same number/email.
    const recent = await otps.find({ target, createdAt: { $gt: new Date(now - 60 * 60_000) } }).sort({ createdAt: -1 }).limit(5).toArray();
    if (recent[0] && now - recent[0].createdAt < 60_000) return Response.json({ error: "Please wait a minute before asking for a new code" }, { status: 429 });
    if (recent.length >= 5) return Response.json({ error: "Too many codes requested. Please try again in an hour." }, { status: 429 });

    const code = String(crypto.randomInt(0, 1_000_000)).padStart(6, "0");
    await otps.insertOne({ target, channel, hash: hashCode(target, code), attempts: 0, createdAt: now, expiresAt: new Date(now.getTime() + 10 * 60_000) });
    await sendOtp(channel, target, code, settings);
    return Response.json({ ok: true, channel });
  } catch (e) {
    console.error("OTP send failed", e);
    return Response.json({ error: "Could not send the code right now. Please try again." }, { status: 500 });
  }
}
