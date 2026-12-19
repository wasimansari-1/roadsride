import { adminOnly } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { serialize } from "@/lib/store";
import { readJson, oid, str, num, cleanPhone, isPhone, isEmail, isPincode } from "@/lib/validate";

export const dynamic = "force-dynamic";

const STATUSES = ["payment_pending", "pending", "confirmed", "shipped", "delivered", "cancelled", "returned"];
const RESTOCK = ["cancelled", "returned"];
const PAY_METHODS = ["COD", "ONLINE", "COD_ADVANCE"];
const PAY_STATUSES = ["pending", "paid", "advance_paid", "failed", "refunded"];

const cleanLines = (v) =>
  (Array.isArray(v) ? v : String(v || "").split("\n"))
    .map((x) => str(x, 120))
    .filter(Boolean)
    .slice(0, 15);

function qtyBySlug(items, restocked) {
  const map = new Map();
  if (restocked) return map;
  for (const it of items || []) {
    if (!it?.slug) continue;
    map.set(it.slug, (map.get(it.slug) || 0) + (Number(it.qty) || 0));
  }
  return map;
}

export const PATCH = adminOnly(async (req, { params }) => {
  const { id } = await params;
  const b = await readJson(req, 50_000);
  const db = await getDb();
  const orders = db.collection("orders");
  const order = await orders.findOne({ _id: oid(id) });
  if (!order) return Response.json({ error: "Order not found" }, { status: 404 });

  if (b.restore) {
    const r = await orders.findOneAndUpdate(
      { _id: order._id },
      { $set: { deleted: false, updatedAt: new Date() }, $unset: { deletedAt: "" } },
      { returnDocument: "after" }
    );
    return Response.json({ order: serialize(r) });
  }

  const now = new Date();
  const set = { updatedAt: now };
  const historyEntries = [];
  let detailsEdited = false;

  if (b.customer && typeof b.customer === "object") {
    const c = b.customer;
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
    if (customer.name.length < 2) return Response.json({ error: "Customer name must be at least 2 characters" }, { status: 400 });
    if (!isPhone(customer.phone)) return Response.json({ error: "Enter a valid 10-digit mobile number" }, { status: 400 });
    if (customer.email && !isEmail(customer.email)) return Response.json({ error: "Enter a valid email address" }, { status: 400 });
    if (customer.address.length < 3) return Response.json({ error: "Address cannot be empty" }, { status: 400 });
    if (!customer.city || !customer.state) return Response.json({ error: "City and state are required" }, { status: 400 });
    if (!isPincode(customer.pincode)) return Response.json({ error: "Enter a valid 6-digit pincode" }, { status: 400 });
    set.customer = customer;
    detailsEdited = true;
  }

  if (b.note !== undefined) {
    set.note = str(b.note, 300);
    detailsEdited = true;
  }

  if (Array.isArray(b.items)) {
    const items = b.items
      .slice(0, 30)
      .map((it) => ({
        ...(it?.productId ? { productId: it.productId } : {}),
        slug: str(it?.slug, 120),
        name: str(it?.name, 160),
        sku: str(it?.sku, 40),
        image: str(it?.image, 300),
        variant: str(it?.variant, 60),
        price: num(it?.price, { min: 0, max: 1_000_000 }),
        mrp: num(it?.mrp ?? it?.price, { min: 0, max: 1_000_000 }),
        includes: cleanLines(it?.includes),
        gifts: cleanLines(it?.gifts),
        codAdvance: !!it?.codAdvance,
        qty: num(it?.qty, { min: 1, max: 99 }),
      }))
      .filter((it) => it.name);
    if (!items.length) return Response.json({ error: "Order must have at least one item" }, { status: 400 });
    set.items = items;
    detailsEdited = true;
  }

  if (b.coupon !== undefined) set.coupon = str(b.coupon, 30).toUpperCase();
  if (b.subtotal !== undefined) set.subtotal = num(b.subtotal);
  if (b.discount !== undefined) set.discount = num(b.discount);
  if (b.prepaidDiscount !== undefined) set.prepaidDiscount = num(b.prepaidDiscount);
  if (b.shipping !== undefined) set.shipping = num(b.shipping);
  if (b.total !== undefined) set.total = num(b.total);
  if (b.amountPaid !== undefined) set.amountPaid = num(b.amountPaid);
  if (b.payNow !== undefined) set.payNow = num(b.payNow);

  if (b.courier !== undefined) set.courier = str(b.courier, 60);
  if (b.trackingNumber !== undefined) set.trackingNumber = str(b.trackingNumber, 80);
  if (b.adminNote !== undefined) set.adminNote = str(b.adminNote, 500);

  if (b.paymentMethod && b.paymentMethod !== order.paymentMethod) {
    if (!PAY_METHODS.includes(b.paymentMethod)) return Response.json({ error: "Invalid payment method" }, { status: 400 });
    set.paymentMethod = b.paymentMethod;
    historyEntries.push({
      status: b.status || order.status,
      at: now,
      note: `Payment method changed (${order.paymentMethod} → ${b.paymentMethod})`,
    });
  }

  if (b.paymentStatus && b.paymentStatus !== order.paymentStatus) {
    if (!PAY_STATUSES.includes(b.paymentStatus)) return Response.json({ error: "Invalid payment status" }, { status: 400 });
    set.paymentStatus = b.paymentStatus;
    historyEntries.push({
      status: b.status || order.status,
      at: now,
      note: `Payment status updated to ${b.paymentStatus}`,
    });
  }

  const finalTotal = set.total ?? order.total;
  const finalMethod = set.paymentMethod ?? order.paymentMethod;

  if (b.status && b.status !== order.status) {
    if (!STATUSES.includes(b.status)) return Response.json({ error: "Invalid status" }, { status: 400 });
    set.status = b.status;
    // Cash collected on delivery completes the payment for COD and COD + booking orders unless explicitly set.
    if (b.status === "delivered" && finalMethod !== "ONLINE" && b.paymentStatus === undefined && b.amountPaid === undefined) {
      set.paymentStatus = "paid";
      set.amountPaid = finalTotal;
    }
    historyEntries.push({ status: b.status, at: now, note: str(b.historyNote, 200) });
  }

  const finalPaid = set.amountPaid ?? order.amountPaid ?? 0;
  set.payLater = Math.max(0, finalTotal - finalPaid);
  if (finalMethod === "ONLINE" && set.payNow === undefined && b.total !== undefined) {
    set.payNow = finalTotal;
  } else if (finalMethod === "COD" && set.payNow === undefined) {
    set.payNow = 0;
  }

  if (detailsEdited && !historyEntries.length) {
    historyEntries.push({ status: set.status || order.status, at: now, note: "Order details updated by admin" });
  }

  // Synchronize product stock when status toggles restock or item quantities change.
  const oldMap = qtyBySlug(order.items, RESTOCK.includes(order.status));
  const newMap = qtyBySlug(set.items || order.items, RESTOCK.includes(set.status || order.status));
  const allSlugs = new Set([...oldMap.keys(), ...newMap.keys()]);
  for (const slug of allSlugs) {
    const delta = (newMap.get(slug) || 0) - (oldMap.get(slug) || 0);
    if (delta !== 0) {
      await db.collection("products").updateOne({ slug }, { $inc: { stock: -delta, sold: delta } });
    }
  }

  const update = { $set: set };
  if (historyEntries.length) update.$push = { history: { $each: historyEntries } };
  const r = await orders.findOneAndUpdate({ _id: order._id }, update, { returnDocument: "after" });
  return Response.json({ order: serialize(r) });
});

export const DELETE = adminOnly(async (req, { params }) => {
  const { id } = await params;
  const permanent = new URL(req.url).searchParams.get("permanent") === "1";
  const db = await getDb();
  if (permanent) {
    await db.collection("orders").deleteOne({ _id: oid(id) });
  } else {
    const now = new Date();
    await db.collection("orders").updateOne({ _id: oid(id) }, { $set: { deleted: true, deletedAt: now, updatedAt: now } });
  }
  return Response.json({ ok: true, permanent });
});
