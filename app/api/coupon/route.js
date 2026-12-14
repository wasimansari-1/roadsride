import { getDb } from "@/lib/db";
import { findCoupon } from "@/lib/store";
import { couponProblem } from "@/lib/pricing";
import { str, num, readJson } from "@/lib/validate";
import { rateLimit, tooMany } from "@/lib/ratelimit";

export const dynamic = "force-dynamic";

// Checks a code against the cart for the checkout preview. The order API checks again with real prices.
export async function POST(req) {
  if (!rateLimit(req, "coupon", 15, 60_000)) return tooMany();
  try {
    const body = await readJson(req, 10_000);
    const code = str(body.code, 30).toUpperCase();
    const lines = (Array.isArray(body.lines) ? body.lines : [])
      .slice(0, 50)
      .map((l) => ({ slug: str(l.slug, 120), price: num(l.price), qty: num(l.qty, { min: 1, max: 20 }) }));
    const db = await getDb();
    const c = await findCoupon(db, code);
    if (!c) return Response.json({ error: "This coupon code is not valid" }, { status: 404 });
    const coupon = {
      code: c.code, type: c.type, value: c.value, minOrder: c.minOrder || 0, maxDiscount: c.maxDiscount || 0,
      products: c.products || [], description: c.description || "", active: true,
    };
    const problem = couponProblem(lines, coupon);
    if (problem) return Response.json({ error: problem }, { status: 400 });
    return Response.json({ coupon });
  } catch (e) {
    console.error(e);
    return Response.json({ error: "Could not check the coupon" }, { status: 500 });
  }
}
