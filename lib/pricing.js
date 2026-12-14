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

// Cash on Delivery needs a booking amount when the setting is on and the cart has a product
// marked for it (or the admin applies it to every product).
export function needsBooking(lines, settings) {
  return !!settings.codAdvanceEnabled && (!!settings.codAdvanceAllProducts || lines.some((l) => l.codAdvance));
}

// The Cash on Delivery option for this cart: "COD_ADVANCE" when a booking amount is needed.
export function codMethod(lines, settings) {
  return needsBooking(lines, settings) ? "COD_ADVANCE" : "COD";
}

// Booking slabs set by the admin, smallest first: [{ upTo: 999, amount: 99 }, ...].
export function bookingSlabs(settings) {
  return (Array.isArray(settings.codAdvanceSlabs) ? settings.codAdvanceSlabs : [])
    .filter((s) => Number(s?.upTo) > 0 && Number(s?.amount) > 0)
    .sort((a, b) => a.upTo - b.upTo);
}

// Booking amount for an order total: the first slab the total fits in, else the amount for bigger orders.
export function bookingAmount(total, settings) {
  const hit = bookingSlabs(settings).find((s) => total <= s.upTo);
  const amount = Math.max(1, Number(hit ? hit.amount : settings.codAdvanceAmount) || 0);
  return Math.min(total, amount);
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
    method === "ONLINE" ? total : method === "COD_ADVANCE" ? bookingAmount(total, settings) : 0;
  return { subtotal, discount, prepaidDiscount, shipping, total, payNow, payLater: total - payNow };
}

// Short customer-facing text for a coupon, e.g. "10% off (up to ₹200) on orders above ₹500".
export function couponText(c) {
  const amt = c.type === "percent" ? `${c.value}% off` : `₹${c.value} off`;
  const cap = c.type === "percent" && c.maxDiscount ? ` (up to ₹${c.maxDiscount})` : "";
  const min = c.minOrder ? ` on orders above ₹${c.minOrder}` : "";
  return amt + cap + min;
}
