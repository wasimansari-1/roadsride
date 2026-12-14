import { getDb } from "./db";
import { DEFAULT_SETTINGS, SEED_PRODUCTS } from "./seed-data";

export function serialize(doc) {
  if (!doc) return doc;
  const { _id, ...rest } = doc;
  const out = { _id: String(_id), ...rest };
  for (const k of ["createdAt", "updatedAt"]) {
    if (out[k] instanceof Date) out[k] = out[k].toISOString();
  }
  return out;
}

export async function seedIfEmpty(db) {
  const count = await db.collection("products").estimatedDocumentCount();
  if (count > 0) return false;
  const now = new Date();
  await db
    .collection("products")
    .insertMany(SEED_PRODUCTS.map((p) => ({ ...p, active: true, sold: 0, createdAt: now, updatedAt: now })))
    .catch((e) => {
      if (e.code !== 11000) throw e; // another instance already seeded
    });
  return true;
}

export async function getSettings(db) {
  const doc = await db.collection("settings").findOne({ _id: "store" });
  const { _id, ...saved } = doc || {};
  return { ...DEFAULT_SETTINGS, ...saved };
}

// Public settings only (nothing internal) for the storefront.
export function publicSettings(s) {
  const keys = Object.keys(DEFAULT_SETTINGS);
  return Object.fromEntries(keys.map((k) => [k, s[k]]));
}

// Fields the storefront needs; descriptions are small so we send them all once
// and the SPA never has to call the server again to open a product.
const PUBLIC_FIELDS = {
  slug: 1, name: 1, category: 1, price: 1, mrp: 1, stock: 1, featured: 1, badge: 1,
  images: 1, variants: 1, highlights: 1, description: 1, specs: 1, sort: 1, sku: 1,
  descImages: 1, offerHeading: 1, defaultPack: 1,
};

export async function getStoreData() {
  try {
    const db = await getDb();
    await seedIfEmpty(db);
    const [products, settings, ratings] = await Promise.all([
      db.collection("products").find({ active: true }, { projection: PUBLIC_FIELDS }).sort({ sort: 1, createdAt: -1 }).toArray(),
      getSettings(db),
      getRatings(db),
    ]);
    return {
      products: products.map((p) => ({ ...serialize(p), rating: ratings.get(p.slug) || null })),
      settings: publicSettings(settings),
      offline: false,
    };
  } catch (err) {
    // At runtime, throwing makes Next.js keep serving the last good cached page.
    // Only during a build (e.g. DB unreachable from the build machine) fall back to the seed catalogue.
    if (process.env.NEXT_PHASE !== "phase-production-build") throw err;
    console.error("Store data load failed during build, using built-in catalogue:", err.message);
    return {
      products: SEED_PRODUCTS.map((p, i) => ({ ...p, _id: `seed-${i}` })),
      settings: DEFAULT_SETTINGS,
      offline: true,
    };
  }
}

// Average rating and count per product, from approved reviews only.
export async function getRatings(db) {
  const rows = await db
    .collection("reviews")
    .aggregate([
      { $match: { status: "approved" } },
      { $group: { _id: "$product", avg: { $avg: "$rating" }, count: { $sum: 1 } } },
    ])
    .toArray();
  return new Map(rows.map((r) => [r._id, { avg: Math.round(r.avg * 10) / 10, count: r.count }]));
}

// Shared by checkout preview and order creation so the server is the source of truth.
export function computeTotals(lines, settings, coupon) {
  const subtotal = lines.reduce((s, l) => s + l.price * l.qty, 0);
  let discount = 0;
  if (coupon && coupon.active && subtotal >= (coupon.minOrder || 0)) {
    discount = coupon.type === "percent" ? Math.round((subtotal * coupon.value) / 100) : coupon.value;
    if (coupon.maxDiscount) discount = Math.min(discount, coupon.maxDiscount);
    discount = Math.min(discount, subtotal);
  }
  const afterDiscount = subtotal - discount;
  const shipping =
    subtotal === 0 || (settings.freeShippingAbove > 0 && afterDiscount >= settings.freeShippingAbove)
      ? 0
      : Number(settings.shippingFee) || 0;
  return { subtotal, discount, shipping, total: afterDiscount + shipping };
}

export async function findCoupon(db, code) {
  if (!code) return null;
  const c = await db.collection("coupons").findOne({ code: String(code).trim().toUpperCase() });
  if (!c || !c.active) return null;
  if (c.expiresAt && new Date(c.expiresAt) < new Date()) return null;
  if (c.usageLimit && (c.used || 0) >= c.usageLimit) return null;
  return c;
}
