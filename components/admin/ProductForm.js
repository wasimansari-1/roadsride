"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowLeft, Upload, X, ChevronLeft, ChevronRight, Plus } from "lucide-react";
import { useStore } from "../store/context";
import { api, compressImage } from "./api";
import { AdminHead, Loading, ErrorBox, Toggle } from "./shared";
import { Img, Spinner } from "../store/ui";
import { off } from "@/lib/format";

const BLANK = {
  name: "", slug: "", category: "", sku: "", price: "", mrp: "", stock: 50, sort: 10, badge: "",
  featured: false, active: true, images: [], variants: [], highlights: [], description: "", specs: [],
};

function slugify(s) {
  return String(s).toLowerCase().replace(/°/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 80);
}

export default function ProductForm({ id }) {
  const { settings, notify, go } = useStore();
  const [p, setP] = useState(id ? null : BLANK);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(0);
  const [slugTouched, setSlugTouched] = useState(!!id);
  const fileRef = useRef(null);
  const [cats, setCats] = useState(settings.categories);

  useEffect(() => {
    api("settings").then((d) => setCats(d.settings.categories)).catch(() => {});
    if (!id) return;
    api("products")
      .then((d) => {
        const found = d.products.find((x) => x._id === id);
        if (!found) throw new Error("Product not found");
        setP({ ...BLANK, ...found });
      })
      .catch((e) => setError(e.message));
  }, [id]);

  if (error && !p) return <ErrorBox error={error} />;
  if (!p) return <Loading />;

  const set = (k, v) => setP((x) => ({ ...x, [k]: v }));

  async function onFiles(files) {
    const list = [...files].slice(0, 10 - p.images.length);
    if (!list.length) return;
    setUploading(list.length);
    for (const f of list) {
      try {
        const data = await compressImage(f);
        const d = await api("upload", { method: "POST", body: { data } });
        setP((x) => ({ ...x, images: [...x.images, d.url] }));
      } catch (e) {
        notify(`${f.name}: ${e.message}`, "err");
      } finally {
        setUploading((n) => n - 1);
      }
    }
    if (fileRef.current) fileRef.current.value = "";
  }

  function moveImage(i, dir) {
    const j = i + dir;
    if (j < 0 || j >= p.images.length) return;
    const arr = [...p.images];
    [arr[i], arr[j]] = [arr[j], arr[i]];
    set("images", arr);
  }

  async function save(e) {
    e.preventDefault();
    setSaving(true);
    setError("");
    try {
      const body = { ...p, price: Number(p.price), mrp: Number(p.mrp || p.price), stock: Number(p.stock), sort: Number(p.sort) };
      if (id) await api(`products/${id}`, { method: "PUT", body });
      else await api("products", { method: "POST", body });
      notify(id ? "Product saved" : "Product added");
      go("admin/products");
    } catch (err) {
      setError(err.message);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } finally {
      setSaving(false);
    }
  }

  const pct = off(Number(p.price), Number(p.mrp));

  return (
    <form onSubmit={save}>
      <a href="/admin/products" className="mb-3 inline-flex items-center gap-1.5 text-sm text-muted hover:text-ink">
        <ArrowLeft className="h-4 w-4" /> All products
      </a>
      <AdminHead
        title={id ? "Edit product" : "Add product"}
        actions={
          <button type="submit" className="btn-primary py-2" disabled={saving || uploading > 0}>
            {saving ? <Spinner /> : "Save product"}
          </button>
        }
      />
      {error && <p className="mb-4 rounded-lg bg-rose-50 px-4 py-3 text-sm text-err">{error}</p>}

      <div className="grid gap-5 lg:grid-cols-3">
        <div className="min-w-0 space-y-5 lg:col-span-2">
          <Section title="Basic details">
            <div className="grid gap-4 sm:grid-cols-2">
              <F label="Product name" className="sm:col-span-2">
                <input
                  required
                  value={p.name}
                  onChange={(e) => {
                    set("name", e.target.value);
                    if (!slugTouched) set("slug", slugify(e.target.value));
                  }}
                  className="input"
                />
              </F>
              <F label="URL slug" hint={`Link: /#/product/${p.slug || "..."}`} className="sm:col-span-2">
                <input
                  value={p.slug}
                  onChange={(e) => {
                    setSlugTouched(true);
                    set("slug", slugify(e.target.value));
                  }}
                  className="input"
                />
              </F>
              <F label="Category">
                <select value={p.category} onChange={(e) => set("category", e.target.value)} className="input">
                  <option value="">No category</option>
                  {[...new Set([...cats, p.category].filter(Boolean))].map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </select>
              </F>
              <F label="SKU">
                <input value={p.sku} onChange={(e) => set("sku", e.target.value)} className="input" />
              </F>
            </div>
          </Section>

          <Section title="Images" subtitle="First image is the main photo. Square images (1:1) look best. Max 10.">
            <div className="grid grid-cols-3 gap-3 xs:grid-cols-4 sm:grid-cols-5">
              {p.images.map((src, i) => (
                <div key={src + i} className="group relative aspect-square overflow-hidden rounded-lg border border-line bg-paper">
                  <Img src={src} alt="" sizes="120px" />
                  {i === 0 && <span className="absolute top-1 left-1 rounded bg-ink px-1.5 py-0.5 text-[10px] font-semibold text-white">Main</span>}
                  <div className="absolute inset-x-0 bottom-0 flex justify-between bg-white/90 p-0.5">
                    <button type="button" onClick={() => moveImage(i, -1)} disabled={i === 0} className="flex h-6 w-6 items-center justify-center rounded hover:bg-ink/10 disabled:opacity-30" aria-label="Move left">
                      <ChevronLeft className="h-4 w-4" />
                    </button>
                    <button type="button" onClick={() => set("images", p.images.filter((_, j) => j !== i))} className="flex h-6 w-6 items-center justify-center rounded text-err hover:bg-rose-100" aria-label="Remove image">
                      <X className="h-4 w-4" />
                    </button>
                    <button type="button" onClick={() => moveImage(i, 1)} disabled={i === p.images.length - 1} className="flex h-6 w-6 items-center justify-center rounded hover:bg-ink/10 disabled:opacity-30" aria-label="Move right">
                      <ChevronRight className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}
              {Array.from({ length: uploading }).map((_, i) => (
                <div key={`u${i}`} className="flex aspect-square items-center justify-center rounded-lg border border-line bg-paper">
                  <Spinner className="h-5 w-5" />
                </div>
              ))}
              {p.images.length + uploading < 10 && (
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  className="flex aspect-square flex-col items-center justify-center gap-1 rounded-lg border-2 border-dashed border-line text-muted hover:border-ink/40 hover:text-ink"
                >
                  <Upload className="h-5 w-5" />
                  <span className="text-xs font-medium">Upload</span>
                </button>
              )}
            </div>
            <input ref={fileRef} type="file" accept="image/*" multiple hidden onChange={(e) => onFiles(e.target.files)} />
          </Section>

          <Section title="Description">
            <F label="Highlights" hint="One point per line. Shown as a checklist on the product page.">
              <textarea
                rows={6}
                value={Array.isArray(p.highlights) ? p.highlights.join("\n") : p.highlights}
                onChange={(e) => set("highlights", e.target.value.split("\n"))}
                className="input resize-y"
              />
            </F>
            <F label="Full description" hint="Leave an empty line between paragraphs." className="mt-4">
              <textarea rows={7} value={p.description} onChange={(e) => set("description", e.target.value)} className="input resize-y" />
            </F>
          </Section>

          <Section title="Specifications" subtitle="For example Material, Size, Weight, In the box.">
            <Rows
              rows={p.specs}
              onChange={(v) => set("specs", v)}
              blank={{ label: "", value: "" }}
              cols={[
                { k: "label", ph: "Label", cls: "sm:w-2/5" },
                { k: "value", ph: "Value", cls: "flex-1" },
              ]}
              addLabel="Add specification"
            />
          </Section>
        </div>

        <div className="min-w-0 space-y-5">
          <Section title="Visibility">
            <div className="space-y-3">
              <label className="flex items-center justify-between gap-3 text-sm">
                <span>
                  <span className="font-medium">Show on store</span>
                  <span className="block text-xs text-muted">Off hides it from customers</span>
                </span>
                <Toggle checked={p.active} onChange={(v) => set("active", v)} label="Show on store" />
              </label>
              <label className="flex items-center justify-between gap-3 text-sm">
                <span>
                  <span className="font-medium">Featured</span>
                  <span className="block text-xs text-muted">Shown on the home page</span>
                </span>
                <Toggle checked={p.featured} onChange={(v) => set("featured", v)} label="Featured" />
              </label>
              <F label="Badge" hint='Short tag like "New" or "Bestseller"'>
                <input value={p.badge} maxLength={20} onChange={(e) => set("badge", e.target.value)} className="input" />
              </F>
              <F label="Sort order" hint="Lower numbers show first">
                <input type="number" min={0} value={p.sort} onChange={(e) => set("sort", e.target.value)} className="input" />
              </F>
            </div>
          </Section>

          <Section title="Price & stock">
            <div className="grid grid-cols-2 gap-3">
              <F label="Selling price (₹)">
                <input required type="number" min={1} value={p.price} onChange={(e) => set("price", e.target.value)} className="input" />
              </F>
              <F label="MRP (₹)">
                <input type="number" min={0} value={p.mrp} onChange={(e) => set("mrp", e.target.value)} className="input" />
              </F>
            </div>
            {pct > 0 && <p className="mt-2 text-xs font-medium text-ok">Customers see {pct}% off</p>}
            <F label="Stock (pieces)" className="mt-3">
              <input type="number" min={0} value={p.stock} onChange={(e) => set("stock", e.target.value)} className="input" />
            </F>
          </Section>

          <Section title="Pack options" subtitle="Optional. For example Pack of 1 / 2 / 3 with their own prices.">
            <Rows
              rows={p.variants}
              onChange={(v) => set("variants", v)}
              blank={{ label: "", price: "", mrp: "" }}
              cols={[
                { k: "label", ph: "Pack of 2", cls: "w-full" },
                { k: "price", ph: "Price", type: "number", cls: "w-full sm:w-24" },
                { k: "mrp", ph: "MRP", type: "number", cls: "w-full sm:w-24" },
              ]}
              stack
              addLabel="Add pack option"
            />
          </Section>
        </div>
      </div>

      <div className="mt-6 flex justify-end gap-2">
        <a href="/admin/products" className="btn-outline">Cancel</a>
        <button type="submit" className="btn-primary" disabled={saving || uploading > 0}>
          {saving ? <Spinner /> : "Save product"}
        </button>
      </div>
    </form>
  );
}

function Section({ title, subtitle, children }) {
  return (
    <section className="card p-4 sm:p-5">
      <h2 className="font-semibold">{title}</h2>
      {subtitle && <p className="mt-0.5 text-xs text-muted">{subtitle}</p>}
      <div className="mt-4">{children}</div>
    </section>
  );
}

function F({ label, hint, className = "", children }) {
  return (
    <label className={`block min-w-0 ${className}`}>
      <span className="label">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-xs break-all text-muted">{hint}</span>}
    </label>
  );
}

function Rows({ rows, onChange, blank, cols, addLabel, stack = false }) {
  const update = (i, k, v) => onChange(rows.map((r, j) => (j === i ? { ...r, [k]: v } : r)));
  return (
    <div className="space-y-2">
      {rows.map((r, i) => (
        <div key={i} className={`flex gap-2 ${stack ? "flex-wrap items-center rounded-lg border border-line p-2 sm:flex-nowrap" : "flex-col sm:flex-row"}`}>
          {cols.map((c) => (
            <input
              key={c.k}
              type={c.type || "text"}
              value={r[c.k]}
              placeholder={c.ph}
              onChange={(e) => update(i, c.k, e.target.value)}
              className={`input min-w-0 py-2 ${stack && c.type ? "flex-1 sm:flex-none" : ""} ${c.cls}`}
            />
          ))}
          <button type="button" onClick={() => onChange(rows.filter((_, j) => j !== i))} className="flex h-10 w-10 shrink-0 items-center justify-center self-end rounded-lg text-muted hover:bg-rose-50 hover:text-err sm:self-auto" aria-label="Remove row">
            <X className="h-4 w-4" />
          </button>
        </div>
      ))}
      <button type="button" onClick={() => onChange([...rows, { ...blank }])} className="btn-ghost px-2 py-2 text-sm">
        <Plus className="h-4 w-4" /> {addLabel}
      </button>
    </div>
  );
}
