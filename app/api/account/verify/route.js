import { getDb } from "@/lib/db";
import { hashCode, setCustomerSession, publicCustomer } from "@/lib/customer";
import { str, cleanPhone, readJson } from "@/lib/validate";
import { rateLimit, tooMany } from "@/lib/ratelimit";

export const dynamic = "force-dynamic";

// POST { target, code, name? }: checks the code, creates the account if new, and logs in.
export async function POST(req) {
  if (!rateLimit(req, "otp-verify", 15, 10 * 60_000)) return tooMany();
  try {
    const b = await readJson(req, 1_000);
    const raw = str(b.target, 120).toLowerCase();
    const channel = raw.includes("@") ? "email" : "sms";
    const target = channel === "email" ? raw : cleanPhone(raw);
    const code = String(b.code || "").replace(/\D/g, "");
    if (code.length !== 6) return Response.json({ error: "Enter the 6-digit code" }, { status: 400 });

    const db = await getDb();
    const otps = db.collection("otps");
    const otp = await otps.findOne({ target, used: { $ne: true }, expiresAt: { $gt: new Date() } }, { sort: { createdAt: -1 } });
    if (!otp) return Response.json({ error: "This code has expired. Please ask for a new one." }, { status: 400 });
    if (otp.attempts >= 5) return Response.json({ error: "Too many wrong tries. Please ask for a new code." }, { status: 429 });
    if (otp.hash !== hashCode(target, code)) {
      await otps.updateOne({ _id: otp._id }, { $inc: { attempts: 1 } });
      return Response.json({ error: "Wrong code. Please check and try again." }, { status: 400 });
    }
    // Single use: only the request that flips `used` may log in.
    const claimed = await otps.updateOne({ _id: otp._id, used: { $ne: true } }, { $set: { used: true } });
    if (!claimed.modifiedCount) return Response.json({ error: "This code was already used" }, { status: 400 });

    const field = channel === "email" ? "email" : "phone";
    const name = str(b.name, 60);
    const now = new Date();
    const customer = await db.collection("customers").findOneAndUpdate(
      { [field]: target },
      { $set: { lastLoginAt: now, [`${field}Verified`]: true, ...(name ? { name } : {}) }, $setOnInsert: { [field]: target, createdAt: now } },
      { upsert: true, returnDocument: "after" }
    );
    await setCustomerSession(customer._id);
    return Response.json({ customer: publicCustomer(customer) });
  } catch (e) {
    console.error(e);
    return Response.json({ error: "Could not log you in right now" }, { status: 500 });
  }
}
