import { getDb } from "@/lib/db";
import { getSettings, reviewsNeedLogin } from "@/lib/store";
import { getCustomer } from "@/lib/customer";
import { saveImage } from "@/lib/images";
import { str, text, num, cleanPhone, readJson } from "@/lib/validate";
import { rateLimit, tooMany } from "@/lib/ratelimit";

export const dynamic = "force-dynamic";

const PAGE_SIZE = 6;

// Fields that are safe to show publicly (never the phone number).
const PUBLIC = { name: 1, rating: 1, text: 1, photos: 1, verified: 1, helpful: 1, reply: 1, createdAt: 1 };

// GET /api/reviews?product=slug&page=1&rating=5&photos=1&sort=recent|helpful|high|low
export async function GET(req) {
  const url = new URL(req.url);
  const product = str(url.searchParams.get("product"), 120);
  if (!product) return Response.json({ error: "Product is required" }, { status: 400 });
  const page = num(url.searchParams.get("page") || 1, { min: 1, max: 500 });
  const rating = num(url.searchParams.get("rating") || 0, { min: 0, max: 5 });
  const photos = url.searchParams.get("photos") === "1";
  const sortKey = url.searchParams.get("sort") || "recent";
  const sort =
    sortKey === "helpful" ? { helpful: -1, createdAt: -1 }
    : sortKey === "high" ? { rating: -1, createdAt: -1 }
    : sortKey === "low" ? { rating: 1, createdAt: -1 }
    : { createdAt: -1 };

  try {
    const db = await getDb();
    const col = db.collection("reviews");
    const base = { product, status: "approved" };
    const filter = { ...base };
    if (rating) filter.rating = rating;
    if (photos) filter["photos.0"] = { $exists: true };

    const [list, total, dist, withPhotos] = await Promise.all([
      col.find(filter, { projection: PUBLIC }).sort(sort).skip((page - 1) * PAGE_SIZE).limit(PAGE_SIZE).toArray(),
      col.countDocuments(filter),
      col.aggregate([{ $match: base }, { $group: { _id: "$rating", n: { $sum: 1 } } }]).toArray(),
      col.countDocuments({ ...base, "photos.0": { $exists: true } }),
    ]);

    const counts = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
    for (const d of dist) counts[d._id] = d.n;
    const count = Object.values(counts).reduce((s, n) => s + n, 0);
    const avg = count ? Object.entries(counts).reduce((s, [r, n]) => s + r * n, 0) / count : 0;

    return Response.json(
      {
        reviews: list.map(({ _id, ...r }) => ({ id: String(_id), ...r })),
        total,
        page,
        pages: Math.max(1, Math.ceil(total / PAGE_SIZE)),
        summary: { avg: Math.round(avg * 10) / 10, count, counts, withPhotos },
      },
      // Shared CDN cache: a burst of visitors on one product costs one database read a minute.
      { headers: { "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300" } }
    );
  } catch (e) {
    console.error(e);
    return Response.json({ error: "Could not load reviews" }, { status: 500 });
  }
}

// POST: a customer writes a review. It waits for admin approval unless auto-approve is on.
export async function POST(req) {
  if (!rateLimit(req, "review", 3, 10 * 60_000)) return tooMany();
  try {
    const b = await readJson(req, 1_600_000);
    if (b.website) return Response.json({ ok: true, pending: true }); // honeypot

    const db = await getDb();
    const settings = await getSettings(db);
    const customer = await getCustomer(db);
    if (reviewsNeedLogin(settings) && !customer) {
      return Response.json({ error: "Please log in to write a review", needLogin: true }, { status: 401 });
    }

    const product = str(b.product, 120);
    const name = str(b.name, 60) || customer?.name || "";
    const rating = num(b.rating, { min: 0, max: 5 });
    const body = text(b.text, 1500);
    const phone = cleanPhone(b.phone);
    if (!product) return Response.json({ error: "Product is missing" }, { status: 400 });
    if (name.length < 2) return Response.json({ error: "Please enter your name" }, { status: 400 });
    if (rating < 1) return Response.json({ error: "Please choose a star rating" }, { status: 400 });
    if (body.length < 10) return Response.json({ error: "Please write at least a few words (10+ characters)" }, { status: 400 });

    const p = await db.collection("products").findOne({ slug: product, active: true }, { projection: { slug: 1, name: 1 } });
    if (!p) return Response.json({ error: "Product not found" }, { status: 404 });
    if (customer && (await db.collection("reviews").findOne({ customerId: customer._id, product: p.slug }, { projection: { _id: 1 } }))) {
      return Response.json({ error: "You have already reviewed this product. Thank you!" }, { status: 409 });
    }
    if (customer && !customer.name) await db.collection("customers").updateOne({ _id: customer._id }, { $set: { name } });

    const photos = [];
    for (const data of (Array.isArray(b.photos) ? b.photos : []).slice(0, 3)) {
      photos.push(await saveImage(db, data, { maxBytes: 450_000, kind: "review" }));
    }

    // "Verified buyer" when the account's phone/email (or the phone typed in) has a real order of this product.
    const who = [];
    if (customer?.phone) who.push({ "customer.phone": customer.phone });
    if (customer?.email) who.push({ "customer.email": customer.email });
    if (!customer && phone.length === 10) who.push({ "customer.phone": phone });
    let verified = false;
    if (who.length) {
      verified = !!(await db.collection("orders").findOne(
        { $or: who, "items.slug": product, status: { $nin: ["cancelled", "returned", "payment_pending"] } },
        { projection: { _id: 1 } }
      ));
    }

    const status = settings.reviewsAutoApprove ? "approved" : "pending";
    await db.collection("reviews").insertOne({
      product: p.slug,
      productName: p.name,
      name,
      rating,
      text: body,
      photos,
      phone: customer?.phone || phone,
      email: customer?.email || "",
      customerId: customer?._id || null,
      verified,
      status,
      helpful: 0,
      reports: 0,
      source: "customer",
      createdAt: new Date(),
    });
    return Response.json({ ok: true, pending: status === "pending" });
  } catch (e) {
    console.error(e);
    return Response.json({ error: e.publicMessage || "Could not save your review" }, { status: e.status || 500 });
  }
}
