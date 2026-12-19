import crypto from "crypto";
import { getDb } from "@/lib/db";
import { getSettings, computeTotals, findCoupon, paymentMethods } from "@/lib/store";
import { couponProblem } from "@/lib/pricing";
import { expireUnpaid } from "@/lib/orders";
import { sendOrderEmails } from "@/lib/order-email";
import { startPayment } from "@/lib/checkout-payment";
import { str, num, isPhone, isPincode, isEmail, cleanPhone, readJson } from "@/lib/validate";
import { rateLimit, tooMany } from "@/lib/ratelimit";

export const dynamic = "force-dynamic";

function newOrderId() {
  const d = new Date();
  const ymd = `${String(d.getFullYear()).slice(2)}${String(d.getMonth() + 1).padStart(2, "0")}${String(d.getDate()).padStart(2, "0")}`;
  return `RR${ymd}${crypto.randomInt(1000, 9999)}${crypto.randomBytes(1).toString("hex").toUpperCase()}`;
}

function bad(msg, status = 400) {
  return Response.json({ error: msg }, { status });
}

export async function POST(req) {
  if (!rateLimit(req, "order", 8, 60_000)) return tooMany();
  let body;
  try {
    body = await readJson(req, 50_000);
  } catch (e) {
    return bad(e.publicMessage || "Invalid request", e.status || 400);
  }

  const c = body.customer || {};
  const customer = {
    name: str(c.name, 80),
    phone: cleanPhone(c.phone),
    email: str(c.email, 120).toLowerCase(),
    address: str(c.address, 300),
    landmark: str(c.landmark, 120),
    city: str(c.city, 60),
    state: str(c.state, 60),
    pincode: str(c.pincode, 6),
  };
  if (customer.name.length < 2) return bad("Please enter your full name");
  if (!isPhone(customer.phone)) return bad("Please enter a valid 10-digit mobile number");
  if (customer.email && !isEmail(customer.email)) return bad("Please enter a valid email or leave it empty");
  if (customer.address.length < 8) return bad("Please enter your full address");
  if (!customer.city || !customer.state) return bad("Please enter city and state");
  if (!isPincode(customer.pincode)) return bad("Please enter a valid 6-digit pincode");

  const rawItems = Array.isArray(body.items) ? body.items.slice(0, 30) : [];
  if (!rawItems.length) return bad("Your cart is empty");

  let db;
  try {
    db = await getDb();
  } catch {
    return bad("We could not place your order right now. Please try again or order on WhatsApp.", 503);
  }

  const settings = await getSettings(db);
  if (!paymentMethods(settings).length) return bad("Orders are paused right now. Please contact us on WhatsApp.");
  await expireUnpaid(db).catch((e) => console.error("expireUnpaid", e));

  const slugs = [...new Set(rawItems.map((i) => str(i.slug, 120)))];
  const products = await db.collection("products").find({ slug: { $in: slugs }, active: true }).toArray();
  const bySlug = new Map(products.map((p) => [p.slug, p]));

  // Build lines from database prices; ignore any price sent by the browser.
  const merged = new Map();
  for (const it of rawItems) {
    const p = bySlug.get(str(it.slug, 120));
    if (!p) return bad("One of the items in your cart is no longer available. Please refresh.");
    const variant = str(it.variant, 60);
    const v = variant ? (p.variants || []).find((x) => x.label === variant) : null;
    if (variant && !v) return bad(`Please choose the option again for ${p.name}`);
    const key = `${p.slug}|${variant}`;
    const qty = num(it.qty, { min: 1, max: 20 });
    const prev = merged.get(key);
    merged.set(key, {
      productId: p._id,
      slug: p.slug,
      name: p.name,
      sku: p.sku || "",
      image: p.images?.[0] || "",
      variant,
      price: v ? v.price : p.price,
      mrp: v ? v.mrp : p.mrp,
      // What goes in the box, saved with the order for packing and the invoice.
      includes: v?.items || [],
      gifts: v?.gifts || [],
      codAdvance: !!p.codAdvance,
      qty: Math.min(20, (prev?.qty || 0) + qty),
    });
  }
  const lines = [...merged.values()];
  const methods = paymentMethods(settings, lines);
  const method = str(body.paymentMethod, 20) || methods[0];
  if (!methods.includes(method)) return bad("This payment option is not available. Please choose another one.");

  const coupon = body.coupon ? await findCoupon(db, body.coupon) : null;
  if (body.coupon && !coupon) return bad("This coupon code is not valid");
  const totals = computeTotals(lines, settings, coupon, method);
  if (coupon && totals.discount === 0) return bad(couponProblem(lines, coupon) || "This coupon cannot be used on this order");

  // Reserve stock atomically; roll back if any line fails.
  const reserved = [];
  const qtyBySlug = new Map();
  for (const l of lines) qtyBySlug.set(l.slug, (qtyBySlug.get(l.slug) || 0) + l.qty);
  for (const [slug, qty] of qtyBySlug) {
    const r = await db.collection("products").updateOne({ slug, stock: { $gte: qty } }, { $inc: { stock: -qty, sold: qty } });
    if (r.modifiedCount !== 1) {
      for (const [s, q] of reserved) await db.collection("products").updateOne({ slug: s }, { $inc: { stock: q, sold: -q } });
      const name = bySlug.get(slug)?.name || "An item";
      return bad(`${name} is out of stock or has fewer pieces left than you selected`);
    }
    reserved.push([slug, qty]);
  }

  const now = new Date();
  const online = totals.payNow > 0;
  // Orders that need an online payment wait as "payment_pending" until PayU confirms.
  const status = online ? "payment_pending" : "pending";
  const order = {
    items: lines,
    customer,
    note: str(body.note, 300),
    paymentMethod: method,
    paymentStatus: "pending",
    amountPaid: 0,
    coupon: coupon ? coupon.code : "",
    ...totals,
    status,
    history: [{ status, at: now, note: online ? "Waiting for online payment" : "Order placed" }],
    courier: "",
    trackingNumber: "",
    createdAt: now,
    updatedAt: now,
  };

  for (let attempt = 0; attempt < 4; attempt++) {
    order.orderId = newOrderId();
    try {
      await db.collection("orders").insertOne(order);
      if (coupon) await db.collection("coupons").updateOne({ _id: coupon._id }, { $inc: { used: 1 } });
      if (!online) await sendOrderEmails(order, settings);
      const pay = online ? await startPayment(db, order, req) : null;
      return Response.json({
        ok: true,
        orderId: order.orderId,
        subtotal: order.subtotal,
        discount: order.discount,
        prepaidDiscount: order.prepaidDiscount,
        shipping: order.shipping,
        total: order.total,
        payNow: order.payNow,
        pay,
      });
    } catch (e) {
      if (e.code !== 11000) {
        console.error(e);
        break;
      }
    }
  }
  for (const [s, q] of reserved) await db.collection("products").updateOne({ slug: s }, { $inc: { stock: q, sold: -q } });
  return bad("Could not place the order. Please try again.", 500);
}
