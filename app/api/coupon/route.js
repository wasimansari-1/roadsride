import { getDb } from "@/lib/db";
import { findCoupon } from "@/lib/store";
import { str, num, readJson } from "@/lib/validate";
import { rateLimit, tooMany } from "@/lib/ratelimit";

export const dynamic = "force-dynamic";

export async function POST(req) {
  if (!rateLimit(req, "coupon", 15, 60_000)) return tooMany();
  try {
    const body = await readJson(req, 2_000);
    const code = str(body.code, 30).toUpperCase();
    const subtotal = num(body.subtotal);
    const db = await getDb();
    const c = await findCoupon(db, code);
    if (!c) return Response.json({ error: "This coupon code is not valid" }, { status: 404 });
    if (subtotal < (c.minOrder || 0)) {
      return Response.json({ error: `Add items worth ₹${c.minOrder - subtotal} more to use this coupon` }, { status: 400 });
    }
    return Response.json({
      coupon: { code: c.code, type: c.type, value: c.value, minOrder: c.minOrder || 0, maxDiscount: c.maxDiscount || 0, active: true },
    });
  } catch (e) {
    console.error(e);
    return Response.json({ error: "Could not check the coupon" }, { status: 500 });
  }
}
