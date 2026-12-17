"use client";

import { useEffect, useMemo, useState } from "react";
import { Plus, X } from "lucide-react";
import { useStore } from "../store/context";
import { addCategoryName, api, saveCategories } from "./api";
import { AdminHead, Loading, Modal } from "./shared";
import { Spinner } from "../store/ui";

/** Shared category creator and list manager used on both /admin/categories and the Products modal. */
export function CategoryEditor({ products = [] }) {
  const { settings, notify, reloadSettings } = useStore();
  const [cats, setCats] = useState(settings?.categories || null);
  const [newCat, setNewCat] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api("settings")
      .then((d) => setCats(d.settings.categories || []))
      .catch(() => setCats((prev) => prev || []));
  }, []);

  const counts = useMemo(() => {
    const map = new Map();
    for (const p of products) {
      if (p.category) map.set(p.category, (map.get(p.category) || 0) + 1);
    }
    return map;
  }, [products]);

  async function persist(nextCats, message) {
    setBusy(true);
    try {
      const saved = await saveCategories(nextCats);
      setCats(saved);
      reloadSettings?.();
      notify(message);
      return true;
    } catch (err) {
      notify(err.message, "err");
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function handleAdd(e) {
    e.preventDefault();
    if (!cats || busy) return;
    const res = addCategoryName(cats, newCat);
    if (res.error) {
      notify(res.error, "err");
      return;
    }
    if (res.existing) {
      notify(`Category "${res.existing}" already exists`, "err");
      return;
    }
    const ok = await persist(res.next, `Category "${res.name}" added`);
    if (ok) setNewCat("");
  }

  async function handleRemove(cat) {
    if (!cats || busy) return;
    const count = counts.get(cat) || 0;
    if (count > 0 && !confirm(`Remove "${cat}"? ${count} product(s) currently use it and will keep their category text until reassigned.`)) {
      return;
    }
    await persist(
      cats.filter((c) => c !== cat),
      `Category "${cat}" removed`
    );
  }

  if (!cats) return <Loading />;

  return (
    <div className="space-y-4">
      <form onSubmit={handleAdd} className="flex gap-2">
        <input
          value={newCat}
          onChange={(e) => setNewCat(e.target.value)}
          maxLength={40}
          placeholder="New category name (e.g. Bike Accessories)"
          className="input min-w-0 flex-1"
          disabled={busy}
        />
        <button type="submit" disabled={busy || !newCat.trim()} className="btn-primary shrink-0 py-2">
          {busy ? <Spinner /> : <><Plus className="h-4 w-4" /> Add category</>}
        </button>
      </form>

      {cats.length === 0 ? (
        <p className="rounded-lg border border-dashed border-line px-4 py-6 text-center text-sm text-muted">
          No categories yet. Add your first category above.
        </p>
      ) : (
        <ul className="divide-y divide-line rounded-lg border border-line bg-white">
          {cats.map((c) => {
            const count = counts.get(c) || 0;
            return (
              <li key={c} className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-sm">
                <div className="min-w-0">
                  <span className="font-medium">{c}</span>
                  {products.length > 0 && (
                    <span className="ml-2 text-xs text-muted">
                      {count} {count === 1 ? "product" : "products"}
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handleRemove(c)}
                  className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-muted hover:bg-rose-50 hover:text-err disabled:opacity-40"
                  aria-label={`Remove ${c}`}
                  title={`Remove ${c}`}
                >
                  <X className="h-4 w-4" />
                </button>
              </li>
            );
          })}
        </ul>
      )}

      <p className="text-xs text-muted">
        Categories appear in the store navigation, shop filters, and product form. Removing a category does not delete its products.
      </p>
    </div>
  );
}

/** Modal wrapper for managing categories directly from the Products page. */
export function CategoriesModal({ products = [], onClose }) {
  return (
    <Modal title="Categories" onClose={onClose}>
      <CategoryEditor products={products} />
    </Modal>
  );
}

/** Dedicated Admin -> Categories page (/admin/categories). */
export default function Categories() {
  const [products, setProducts] = useState([]);

  useEffect(() => {
    api("products")
      .then((d) => setProducts(d.products || []))
      .catch(() => {});
  }, []);

  return (
    <>
      <AdminHead title="Categories" subtitle="Create and organize store categories" />
      <section className="card max-w-2xl p-4 sm:p-5">
        <CategoryEditor products={products} />
      </section>
    </>
  );
}
