// Packs (also called offers / bundles) are stored on a product as `variants`.
// Each pack: { label, price, mrp, badge, badgeTone, items: [text], gifts: [text] }

export const BADGE_TONES = {
  yellow: "bg-brand text-ink",
  red: "bg-rose-600 text-white",
  pink: "bg-pink-100 text-pink-800",
  blue: "bg-sky-100 text-sky-800",
  green: "bg-emerald-100 text-emerald-800",
  black: "bg-ink text-white",
};

export function packsOf(product) {
  return Array.isArray(product?.variants) ? product.variants.filter((v) => v && v.label) : [];
}

// The pack that should be pre-selected: the admin's choice if it still exists, else the first.
export function defaultPackLabel(product) {
  const packs = packsOf(product);
  if (!packs.length) return "";
  return packs.some((p) => p.label === product.defaultPack) ? product.defaultPack : packs[0].label;
}

export function findPack(product, label) {
  return packsOf(product).find((p) => p.label === label) || null;
}
