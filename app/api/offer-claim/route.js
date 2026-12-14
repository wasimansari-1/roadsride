import { getDb } from "@/lib/db";
import { getSettings, findCoupon } from "@/lib/store";
import { str, cleanPhone, isPhone, isEmail, readJson } from "@/lib/validate";
import { rateLimit, tooMany } from "@/lib/ratelimit";

export const dynamic = "force-dynamic";

// Checkout pop-up: the customer leaves a mobile number (and email) and gets the offer code.
export async function POST(req) {
  if (!rateLimit(req, "offer-claim", 5, 10 * 60_000)) return tooMany();
  try {
    const b = await readJson(req, 2_000);
    const phone = cleanPhone(b.phone);
    const email = str(b.email, 120).toLowerCase();
    if (!isPhone(phone)) return Response.json({ error: "Please enter a valid 10-digit mobile number" }, { status: 400 });
    if (email && !isEmail(email)) return Response.json({ error: "Please enter a valid email or leave it empty" }, { status: 400 });

    const db = await getDb();
    const s = await getSettings(db);
    const coupon = s.offerPopupEnabled && s.offerPopupCode ? await findCoupon(db, s.offerPopupCode) : null;
    if (!coupon) return Response.json({ error: "This offer has ended" }, { status: 410 });

    const now = new Date();
    await db.collection("leads").updateOne(
      { phone },
      { $set: { ...(email ? { email } : {}), code: coupon.code, updatedAt: now }, $setOnInsert: { phone, source: "checkout-offer", createdAt: now } },
      { upsert: true }
    );
    return Response.json({ code: coupon.code });
  } catch (e) {
    console.error(e);
    return Response.json({ error: "Could not get the offer right now" }, { status: 500 });
  }
}
