import crypto from "crypto";

// PayU India hosted checkout. Docs: https://docs.payu.in (Merchant Hosted / PayU Hosted Checkout).
const URLS = { live: "https://secure.payu.in/_payment", test: "https://test.payu.in/_payment" };

export function payuConfig() {
  const key = process.env.PAYU_KEY || "";
  const salt = process.env.PAYU_SALT || "";
  return { key, salt, mode: process.env.PAYU_MODE === "test" ? "test" : "live", ready: !!(key && salt) };
}

const sha512 = (s) => crypto.createHash("sha512").update(s).digest("hex");

// PayU only accepts plain text in these fields.
const plain = (s, max) => String(s || "").replace(/[^a-zA-Z0-9 .@_-]/g, " ").replace(/\s+/g, " ").trim().slice(0, max);

// Fields for the auto-submitted form that sends the customer to PayU.
export function paymentForm({ txnid, amount, productinfo, name, email, phone, orderId, returnUrl }) {
  const { key, salt, mode } = payuConfig();
  const f = {
    key,
    txnid,
    amount: Number(amount).toFixed(2),
    productinfo: plain(productinfo, 100),
    firstname: plain(name, 60) || "Customer",
    email: email || "orders@roadsride.in",
    phone,
    udf1: orderId,
    surl: returnUrl,
    furl: returnUrl,
  };
  // key|txnid|amount|productinfo|firstname|email|udf1|udf2|udf3|udf4|udf5||||||SALT
  f.hash = sha512([f.key, f.txnid, f.amount, f.productinfo, f.firstname, f.email, f.udf1, "", "", "", "", "", "", "", "", "", salt].join("|"));
  return { action: URLS[mode], fields: f };
}

// Checks the reverse hash PayU sends back, so a forged "success" is rejected.
export function verifyResponse(p) {
  const { key, salt } = payuConfig();
  if (!key || !salt || p.key !== key || !p.hash) return false;
  // [additionalCharges|]SALT|status||||||udf5|udf4|udf3|udf2|udf1|email|firstname|productinfo|amount|txnid|key
  const parts = [salt, p.status, "", "", "", "", "", p.udf5 || "", p.udf4 || "", p.udf3 || "", p.udf2 || "", p.udf1 || "", p.email, p.firstname, p.productinfo, p.amount, p.txnid, p.key];
  if (p.additionalCharges) parts.unshift(p.additionalCharges);
  const expected = sha512(parts.join("|"));
  const a = Buffer.from(expected);
  const b = Buffer.from(String(p.hash).toLowerCase());
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}
