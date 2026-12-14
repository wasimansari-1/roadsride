import { paymentForm } from "./payu";

// Base URL PayU should send the customer back to.
export function siteUrl(req) {
  if (process.env.SITE_URL) return process.env.SITE_URL.replace(/\/$/, "");
  const h = req.headers;
  const host = h.get("x-forwarded-host") || h.get("host");
  const proto = h.get("x-forwarded-proto") || (host?.startsWith("localhost") ? "http" : "https");
  return `${proto}://${host}`;
}

// Creates a new PayU transaction for an order (every attempt needs its own txnid).
export async function startPayment(db, order, req) {
  const attempt = (order.payment?.attempts || 0) + 1;
  const txnid = `${order.orderId}T${attempt}`;
  await db.collection("orders").updateOne(
    { _id: order._id },
    { $set: { "payment.txnid": txnid, "payment.attempts": attempt, "payment.startedAt": new Date() } }
  );
  return paymentForm({
    txnid,
    amount: order.payNow,
    productinfo: `RoadsRide order ${order.orderId}`,
    name: order.customer.name,
    email: order.customer.email,
    phone: order.customer.phone,
    orderId: order.orderId,
    returnUrl: `${siteUrl(req)}/api/payu/return`,
  });
}
