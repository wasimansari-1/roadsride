import { str, text, num, slugify } from "./validate";

export function cleanProduct(b) {
  const name = str(b.name, 160);
  if (name.length < 3) return { error: "Product name is required" };
  const slug = slugify(b.slug || name);
  if (!slug) return { error: "URL slug is required" };
  const price = num(b.price);
  const mrp = num(b.mrp);
  if (price <= 0) return { error: "Selling price must be more than 0" };

  const images = (Array.isArray(b.images) ? b.images : [])
    .map((u) => str(u, 300))
    .filter((u) => u.startsWith("/products/") || u.startsWith("/api/img/"))
    .slice(0, 10);
  if (!images.length) return { error: "Add at least one product image" };

  const variants = (Array.isArray(b.variants) ? b.variants : [])
    .map((v) => ({ label: str(v.label, 60), price: num(v.price), mrp: num(v.mrp) }))
    .filter((v) => v.label && v.price > 0)
    .slice(0, 10);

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
      active: b.active !== false,
      images,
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
    },
  };
}
