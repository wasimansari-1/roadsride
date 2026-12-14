import { saveImage } from "./images";
import { str, text, num } from "./validate";

// Validates a review written or edited by the admin. Photos may be existing URLs or new data URLs.
export async function cleanReview(db, b, { requireProduct }) {
  const data = {};
  if (requireProduct || b.product !== undefined) {
    const p = await db.collection("products").findOne({ slug: str(b.product, 120) }, { projection: { slug: 1, name: 1 } });
    if (!p) return { error: "Choose a product" };
    data.product = p.slug;
    data.productName = p.name;
  }
  const name = str(b.name, 60);
  if (name.length < 2) return { error: "Customer name is required" };
  const rating = num(b.rating, { min: 0, max: 5 });
  if (rating < 1) return { error: "Choose a star rating" };
  const body = text(b.text, 1500);
  if (body.length < 3) return { error: "Review text is required" };

  const photos = [];
  for (const ph of (Array.isArray(b.photos) ? b.photos : []).slice(0, 5)) {
    if (typeof ph === "string" && ph.startsWith("/api/img/")) photos.push(str(ph, 120));
    else if (typeof ph === "string" && ph.startsWith("data:")) photos.push(await saveImage(db, ph, { maxBytes: 600_000, kind: "review" }));
  }

  const date = b.date ? new Date(b.date) : null;
  Object.assign(data, {
    name,
    rating,
    text: body,
    photos,
    verified: !!b.verified,
    createdAt: date && !isNaN(date) && date <= new Date() ? date : new Date(),
  });
  return { data };
}
