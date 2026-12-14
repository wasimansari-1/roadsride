// "You might also like": the products the admin picked for a product,
// or, when none are picked, other products with the same category first.

const inStock = (p) => p && p.stock > 0;

export function relatedFor(product, products, limit = 4) {
  const bySlug = new Map(products.map((p) => [p.slug, p]));
  const picked = (product.related || []).map((s) => bySlug.get(s)).filter((p) => p && p.slug !== product.slug);
  if (picked.length) return picked.slice(0, limit);
  return products
    .filter((p) => p.slug !== product.slug)
    .sort((a, b) => (b.category === product.category) - (a.category === product.category))
    .slice(0, limit);
}

// Checkout: the picks of every product in the cart (in cart order), skipping what is
// already in the cart and anything sold out; falls back to other in-stock products.
export function checkoutSuggestions(cartSlugs, products, limit = 3) {
  const bySlug = new Map(products.map((p) => [p.slug, p]));
  const inCart = new Set(cartSlugs);
  const out = [];
  const add = (p) => {
    if (inStock(p) && !inCart.has(p.slug) && !out.includes(p)) out.push(p);
  };
  const picks = cartSlugs.flatMap((s) => bySlug.get(s)?.related || []);
  picks.forEach((s) => add(bySlug.get(s)));
  if (!picks.length) products.forEach(add);
  return out.slice(0, limit);
}
