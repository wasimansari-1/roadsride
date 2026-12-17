"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Plus, Search, Pencil, Trash2, Star, Check, Tags } from "lucide-react";
import { useStore } from "../store/context";
import { api } from "./api";
import { CategoriesModal } from "./Categories";
import { AdminHead, Loading, ErrorBox, Empty, Toggle } from "./shared";
import { Img } from "../store/ui";
import { inr } from "@/lib/format";

export default function Products() {
  const { notify } = useStore();
  const [list, setList] = useState(null);
  const [error, setError] = useState("");
  const [q, setQ] = useState("");
  const [catOpen, setCatOpen] = useState(false);

  const load = useCallback(() => {
    setError("");
    api("products")
      .then((d) => setList(d.products))
      .catch((e) => setError(e.message));
  }, []);
  useEffect(load, [load]);

  const filtered = useMemo(() => {
    if (!list) return [];
    const t = q.trim().toLowerCase();
    return t ? list.filter((p) => `${p.name} ${p.sku} ${p.category}`.toLowerCase().includes(t)) : list;
  }, [list, q]);

  async function quick(p, patch) {
    const prev = list;
    setList((l) => l.map((x) => (x._id === p._id ? { ...x, ...patch } : x)));
    try {
      await api(`products/${p._id}`, { method: "PUT", body: { _quick: true, ...patch } });
    } catch (e) {
      setList(prev);
      notify(e.message, "err");
    }
  }

  async function remove(p) {
    if (!confirm(`Delete "${p.name}"? This cannot be undone. Tip: switch it off instead to hide it from the store.`)) return;
    try {
      await api(`products/${p._id}`, { method: "DELETE" });
      setList((l) => l.filter((x) => x._id !== p._id));
      notify("Product deleted");
    } catch (e) {
      notify(e.message, "err");
    }
  }

  return (
    <>
      <AdminHead
        title="Products"
        subtitle={list ? `${list.length} products · ${list.filter((p) => p.active).length} live on the store` : " "}
        actions={
          <>
            <button type="button" onClick={() => setCatOpen(true)} className="btn-outline py-2">
              <Tags className="h-4 w-4" /> Categories
            </button>
            <a href="/admin/products/new" className="btn-primary py-2">
              <Plus className="h-4 w-4" /> Add product
            </a>
          </>
        }
      />
      <div className="relative mb-4">
        <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted" />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by name, SKU or category" className="input pl-9" />
      </div>

      {error ? (
        <ErrorBox error={error} onRetry={load} />
      ) : !list ? (
        <Loading />
      ) : filtered.length === 0 ? (
        <Empty>No products found.</Empty>
      ) : (
        <ul className="space-y-2">
          {filtered.map((p) => (
            <li key={p._id} className={`card flex flex-wrap items-center gap-3 p-3 sm:flex-nowrap sm:gap-4 ${p.active ? "" : "opacity-70"}`}>
              <a href={`/admin/products/${p._id}`} className="relative h-16 w-16 shrink-0 overflow-hidden rounded-lg border border-line bg-paper">
                <Img src={p.images?.[0]} alt="" sizes="64px" />
              </a>
              <div className="min-w-0 flex-1 basis-[calc(100%-5rem)] sm:basis-auto">
                <a href={`/admin/products/${p._id}`} className="line-clamp-2 text-sm font-semibold hover:underline">
                  {p.name}
                </a>
                <p className="mt-0.5 text-xs text-muted">
                  {p.category} {p.sku && `· ${p.sku}`} · {p.sold || 0} sold
                </p>
                <p className="mt-1 text-sm">
                  <span className="font-semibold">{inr(p.price)}</span>
                  {p.mrp > p.price && <span className="ml-1.5 text-xs text-muted line-through">{inr(p.mrp)}</span>}
                  {p.variants?.length > 0 && <span className="ml-1.5 text-xs text-muted">+{p.variants.length} packs</span>}
                </p>
                <button
                  type="button"
                  onClick={() => quick(p, { codAdvance: !p.codAdvance })}
                  aria-pressed={!!p.codAdvance}
                  title="Cash on Delivery for this product needs a booking amount paid online first"
                  className={`mt-1.5 inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-semibold transition-colors ${
                    p.codAdvance ? "border-ok bg-emerald-50 text-emerald-800" : "border-dashed border-line text-muted hover:border-ink/30 hover:text-ink"
                  }`}
                >
                  {p.codAdvance ? <Check className="h-3 w-3" /> : <Plus className="h-3 w-3" />} COD Booking Amount
                </button>
              </div>
              <div className="flex w-full items-center gap-3 border-t border-line pt-3 sm:w-auto sm:border-0 sm:pt-0">
                <label className="flex items-center gap-1.5 text-xs text-muted">
                  Stock
                  <input
                    type="number"
                    min={0}
                    defaultValue={p.stock}
                    onBlur={(e) => {
                      const v = Math.max(0, parseInt(e.target.value || "0", 10));
                      if (v !== p.stock) quick(p, { stock: v });
                    }}
                    className={`input w-20 px-2 py-1.5 text-sm ${p.stock <= 0 ? "border-err text-err" : p.stock <= 10 ? "border-warn" : ""}`}
                  />
                </label>
                <button
                  type="button"
                  onClick={() => quick(p, { featured: !p.featured })}
                  className={`flex h-9 w-9 items-center justify-center rounded-lg hover:bg-ink/5 ${p.featured ? "text-brand-700" : "text-muted"}`}
                  aria-label={p.featured ? "Remove from featured" : "Mark as featured"}
                  title="Featured on home page"
                >
                  <Star className="h-4 w-4" fill={p.featured ? "currentColor" : "none"} />
                </button>
                <span className="flex items-center gap-2" title="Show on store">
                  <Toggle checked={p.active} onChange={(v) => quick(p, { active: v })} label="Show on store" />
                </span>
                <div className="ml-auto flex sm:ml-0">
                  <a href={`/admin/products/${p._id}`} className="flex h-9 w-9 items-center justify-center rounded-lg text-muted hover:bg-ink/5 hover:text-ink" aria-label="Edit">
                    <Pencil className="h-4 w-4" />
                  </a>
                  <button type="button" onClick={() => remove(p)} className="flex h-9 w-9 items-center justify-center rounded-lg text-muted hover:bg-rose-50 hover:text-err" aria-label="Delete">
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
      <p className="mt-4 text-xs text-muted">Changes appear on the live store within a few seconds.</p>
      {catOpen && <CategoriesModal products={list || []} onClose={() => setCatOpen(false)} />}
    </>
  );
}
