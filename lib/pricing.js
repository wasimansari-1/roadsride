// Pure price maths, shared by the checkout page (preview) and the order API (the real total).

// The part of the cart a coupon can discount: all lines, or only the coupon's products.
export function eligibleSubtotal(lines, coupon) {
  const only = Array.isArray(coupon?.products) ? coupon.products : [];
  return lines.filter((l) => !only.length || only.includes(l.slug)).reduce((s, l) => s + l.price * l.qty, 0);
}

// Why a coupon cannot be used on this cart, or "" when it can.
export function couponProblem(lines, coupon) {
  if (!coupon) return "";
  const base = eligibleSubtotal(lines, coupon);
  if (coupon.products?.length && base === 0) return "This coupon is not valid for the items in your cart";
  if (base < (coupon.minOrder || 0)) return `Add items worth ₹${coupon.minOrder - base} more to use this coupon`;
  return "";
}

export function couponDiscount(lines, coupon) {
  if (!coupon || couponProblem(lines, coupon)) return 0;
  const base = eligibleSubtotal(lines, coupon);
  let d = coupon.type === "percent" ? Math.round((base * coupon.value) / 100) : coupon.value;
  if (coupon.maxDiscount) d = Math.min(d, coupon.maxDiscount);
  return Math.max(0, Math.min(d, base));
}

// method: "COD" (pay all on delivery), "ONLINE" (pay all now), "COD_ADVANCE" (booking amount now, rest on delivery).
export function computeTotals(lines, settings, coupon, method = "COD") {
  const subtotal = lines.reduce((s, l) => s + l.price * l.qty, 0);
  const discount = couponDiscount(lines, coupon);
  const afterDiscount = subtotal - discount;
  const shipping =
    subtotal === 0 || (settings.freeShippingAbove > 0 && afterDiscount >= settings.freeShippingAbove)
      ? 0
      : Number(settings.shippingFee) || 0;
  const pct = Math.min(50, Math.max(0, Number(settings.prepaidDiscountPercent) || 0));
  const prepaidDiscount = method === "ONLINE" ? Math.round((afterDiscount * pct) / 100) : 0;
  const total = afterDiscount - prepaidDiscount + shipping;
  const payNow =
    method === "ONLINE" ? total : method === "COD_ADVANCE" ? Math.min(total, Math.max(1, Number(settings.codAdvanceAmount) || 0)) : 0;
  return { subtotal, discount, prepaidDiscount, shipping, total, payNow, payLater: total - payNow };
}

// Short customer-facing text for a coupon, e.g. "10% off (up to ₹200) on orders above ₹500".
export function couponText(c) {
  const amt = c.type === "percent" ? `${c.value}% off` : `₹${c.value} off`;
  const cap = c.type === "percent" && c.maxDiscount ? ` (up to ₹${c.maxDiscount})` : "";
  const min = c.minOrder ? ` on orders above ₹${c.minOrder}` : "";
  return amt + cap + min;
}
