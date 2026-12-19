"use client";

import { useMemo, useState } from "react";
import { Search, X } from "lucide-react";
import { useStore } from "./context";
import ProductCard from "./ProductCard";
import { PageHead } from "./ui";

const SORTS = [
  { v: "featured", label: "Featured" },
  { v: "low", label: "Price: low to high" },
  { v: "high", label: "Price: high to low" },
  { v: "discount", label: "Biggest discount" },
];

export default function Shop() {
  const { products, settings, route } = useStore();
  const [cat, setCat] = useState(route.query.cat || "");
  const [q, setQ] = useState(route.query.q || "");
  const [sort, setSort] = useState("featured");

  const cats = settings.categories.filter((c) => products.some((p) => p.category === c));

  const list = useMemo(() => {
    const words = q.trim().toLowerCase().split(/\s+/).filter(Boolean);
    let out = products.filter((p) => {
      if (cat && p.category !== cat) return false;
      if (!words.length) return true;
      const hay = `${p.name} ${p.category} ${(p.highlights || []).join(" ")}`.toLowerCase();
      return words.every((w) => hay.includes(w));
    });
    const disc = (p) => (p.mrp > p.price ? (p.mrp - p.price) / p.mrp : 0);
    if (sort === "low") out = [...out].sort((a, b) => a.price - b.price);
    if (sort === "high") out = [...out].sort((a, b) => b.price - a.price);
    if (sort === "discount") out = [...out].sort((a, b) => disc(b) - disc(a));
    // Keep in-stock items first.
    return [...out].sort((a, b) => (b.stock > 0) - (a.stock > 0));
  }, [products, cat, q, sort]);

  function selectCat(nextCat) {
    setCat(nextCat);
    const params = new URLSearchParams();
    if (nextCat) params.set("cat", nextCat);
    if (q.trim()) params.set("q", q.trim());
    const qs = params.toString();
    window.history.replaceState(null, "", qs ? `/shop?${qs}` : "/shop");
  }

  return (
    <>
      <PageHead title={cat || "All products"} subtitle="Accessories for cleaning, safety and comfort. Cash on Delivery available." crumbs={[{ label: "Shop" }]} />
      <div className="container-x pt-6 sm:pt-8">
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:flex-wrap sm:px-0">
            <Chip active={!cat} onClick={() => selectCat("")}>All</Chip>
            {cats.map((c) => (
              <Chip key={c} active={cat === c} onClick={() => selectCat(c)}>
                {c}
              </Chip>
            ))}
          </div>
          <div className="flex flex-col gap-2 xs:flex-row">
            <div className="relative min-w-0 flex-1 md:w-60 md:flex-none">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted" />
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search" className="input py-2 pr-8 pl-9" aria-label="Search products" />
              {q && (
                <button type="button" onClick={() => setQ("")} className="absolute top-1/2 right-2 -translate-y-1/2 p-1 text-muted hover:text-ink" aria-label="Clear search">
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>
            <select value={sort} onChange={(e) => setSort(e.target.value)} className="input py-2 pr-8 xs:w-auto xs:shrink-0" aria-label="Sort products">
              {SORTS.map((s) => (
                <option key={s.v} value={s.v}>
                  {s.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <p className="mt-5 mb-4 text-sm text-muted">
          {list.length} {list.length === 1 ? "product" : "products"}
        </p>

        {list.length === 0 ? (
          <div className="card flex flex-col items-center px-6 py-16 text-center">
            <p className="font-semibold">No products found</p>
            <p className="mt-1 text-sm text-muted">Try another search or category.</p>
            <button type="button" className="btn-outline mt-5" onClick={() => { setQ(""); setCat(""); }}>
              Show all products
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:gap-5 md:grid-cols-3 lg:grid-cols-4">
            {list.map((p, i) => (
              <ProductCard key={p.slug} product={p} priority={i < 4} />
            ))}
          </div>
        )}
      </div>
    </>
  );
}

function Chip({ active, onClick, children }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`shrink-0 rounded-full border px-4 py-2 text-sm font-medium whitespace-nowrap transition-colors ${
        active ? "border-ink bg-ink text-white" : "border-line bg-white text-ink-2 hover:border-ink/40"
      }`}
    >
      {children}
    </button>
  );
}
