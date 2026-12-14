import { str, text, num, slugify } from "./validate";
import { BADGE_TONES } from "./packs";
import { cleanVideos } from "./youtube";

const lines = (v, max, each) =>
  (Array.isArray(v) ? v : String(v || "").split("\n")).map((x) => str(x, each)).filter(Boolean).slice(0, max);

const imageList = (v, max) =>
  (Array.isArray(v) ? v : [])
    .map((u) => str(u, 300))
    .filter((u) => u.startsWith("/products/") || u.startsWith("/api/img/"))
    .slice(0, max);

export function cleanProduct(b) {
  const name = str(b.name, 160);
  if (name.length < 3) return { error: "Product name is required" };
  const slug = slugify(b.slug || name);
  if (!slug) return { error: "URL slug is required" };
  const price = num(b.price);
  const mrp = num(b.mrp);
  if (price <= 0) return { error: "Selling price must be more than 0" };

  const images = imageList(b.images, 10);
  if (!images.length) return { error: "Add at least one product image" };

  const rawPacks = Array.isArray(b.variants) ? b.variants : [];
  const noPrice = rawPacks.find((v) => str(v?.label, 60) && !(num(v?.price) > 0));
  if (noPrice) return { error: `Pack "${str(noPrice.label, 60)}" needs a price` };
  const variants = rawPacks
    .map((v) => ({
      label: str(v.label, 60),
      price: num(v.price),
      mrp: Math.max(num(v.mrp), num(v.price)),
      badge: str(v.badge, 24),
      badgeTone: BADGE_TONES[v.badgeTone] ? v.badgeTone : "yellow",
      image: imageList([v.image], 1)[0] || "",
      items: lines(v.items, 10, 120),
      gifts: lines(v.gifts, 10, 120),
    }))
    .filter((v) => v.label && v.price > 0)
    .slice(0, 8);
  const labels = variants.map((v) => v.label);
  if (new Set(labels).size !== labels.length) return { error: "Two packs have the same title. Each pack needs a different title." };
  const defaultPack = labels.includes(b.defaultPack) ? b.defaultPack : labels[0] || "";

  const highlights = (Array.isArray(b.highlights) ? b.highlights : String(b.highlights || "").split("\n"))
    .map((h) => str(h, 160))
    .filter(Boolean)
    .slice(0, 12);

  const specs = (Array.isArray(b.specs) ? b.specs : [])
    .map((s) => ({ label: str(s.label, 40), value: str(s.value, 120) }))
    .filter((s) => s.label && s.value)
    .slice(0, 15);

  return {
    data: {
      name,
      slug,
      category: str(b.category, 40),
      sku: str(b.sku, 40),
      price,
      mrp: Math.max(mrp, price),
      stock: num(b.stock),
      sort: num(b.sort, { min: 0, max: 9999 }),
      badge: str(b.badge, 20),
      featured: !!b.featured,
      codAdvance: !!b.codAdvance,
      videos: cleanVideos(b.videos),
      // Extra fold-out sections on the product page ("How to use", "What's included", ...).
      sections: (Array.isArray(b.sections) ? b.sections : [])
        .map((x) => ({ title: str(x?.title, 80), text: text(x?.text, 4000), images: imageList(x?.images, 12), videos: cleanVideos(x?.videos) }))
        .filter((x) => x.title && (x.text || x.images.length || x.videos.length))
        .slice(0, 8),
      videosTitle: str(b.videosTitle, 80),
      // Slugs of products shown in "You might also like" for this product, in order.
      related: [...new Set((Array.isArray(b.related) ? b.related : []).map((s) => slugify(str(s, 120))).filter((s) => s && s !== slug))].slice(0, 8),
      active: b.active !== false,
      images,
      descImages: imageList(b.descImages, 12),
      offerHeading: str(b.offerHeading, 80),
      defaultPack,
      variants,
      highlights,
      description: text(b.description, 4000),
      specs,
    },
  };
}

export function cleanCoupon(b) {
  const code = str(b.code, 20).toUpperCase().replace(/[^A-Z0-9]/g, "");
  if (code.length < 3) return { error: "Code must be at least 3 letters or numbers" };
  const type = b.type === "flat" ? "flat" : "percent";
  const value = num(b.value);
  if (value <= 0) return { error: "Discount value must be more than 0" };
  if (type === "percent" && value > 90) return { error: "Percent discount can be at most 90" };
  const expiresAt = b.expiresAt ? new Date(b.expiresAt) : null;
  return {
    data: {
      code,
      type,
      value,
      minOrder: num(b.minOrder),
      maxDiscount: num(b.maxDiscount),
      usageLimit: num(b.usageLimit),
      expiresAt: expiresAt && !isNaN(expiresAt) ? expiresAt : null,
      active: b.active !== false,
      // Empty list = whole cart. Otherwise only these products are discounted.
      products: (Array.isArray(b.products) ? b.products : []).map((s) => str(s, 120)).filter(Boolean).slice(0, 100),
      // Shown in the "Offers" box on product pages so customers can find it.
      showOnProduct: !!b.showOnProduct,
      description: str(b.description, 120),
    },
  };
}
