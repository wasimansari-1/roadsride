"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowLeft, Upload, X, ChevronLeft, ChevronRight, ChevronUp, ChevronDown, Plus, Gift, Check, Search } from "lucide-react";
import { useStore } from "../store/context";
import { addCategoryName, api, compressImage, saveCategories } from "./api";
import { AdminHead, Loading, ErrorBox, Toggle } from "./shared";
import { Img, Spinner } from "../store/ui";
import { inr, off } from "@/lib/format";
import { BADGE_TONES } from "@/lib/packs";
import { parseYouTube, ytThumb } from "@/lib/youtube";

const BLANK = {
  name: "", slug: "", category: "", sku: "", price: "", mrp: "", stock: 50, sort: 10, badge: "",
  featured: false, codAdvance: false, active: true, images: [], variants: [], highlights: [], description: "", specs: [],
  descImages: [], offerHeading: "", defaultPack: "", related: [], videos: [], videosTitle: "", sections: [],
};

const BLANK_PACK = { label: "", price: "", mrp: "", badge: "", badgeTone: "yellow", items: [], gifts: [] };

function slugify(s) {
  return String(s).toLowerCase().replace(/°/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 80);
}

export default function ProductForm({ id }) {
  const { settings, notify, go, reloadSettings } = useStore();
  const [p, setP] = useState(id ? null : BLANK);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(0);
  const [slugTouched, setSlugTouched] = useState(!!id);
  const [cats, setCats] = useState(settings.categories);
  const [showNewCat, setShowNewCat] = useState(false);
  const [newCat, setNewCat] = useState("");
  const [catSaving, setCatSaving] = useState(false);
  const [all, setAll] = useState([]);

  useEffect(() => {
    api("settings").then((d) => setCats(d.settings.categories)).catch(() => {});
    api("products")
      .then((d) => {
        setAll(d.products);
        if (!id) return;
        const found = d.products.find((x) => x._id === id);
        if (!found) throw new Error("Product not found");
        setP({ ...BLANK, ...found });
      })
      .catch((e) => setError(e.message));
  }, [id]);

  if (error && !p) return <ErrorBox error={error} />;
  if (!p) return <Loading />;

  const set = (k, v) => setP((x) => ({ ...x, [k]: v }));

  const packs = p.variants || [];
  const setPacks = (v) => set("variants", v);
  const named = packs.map((x) => x.label.trim()).filter(Boolean);

  async function save(e) {
    e.preventDefault();
    setSaving(true);
    setError("");
    try {
      const body = {
        ...p,
        price: Number(p.price),
        mrp: Number(p.mrp || p.price),
        stock: Number(p.stock),
        sort: Number(p.sort),
        variants: packs.map((x) => ({ ...x, label: x.label.trim(), price: Number(x.price), mrp: Number(x.mrp || x.price) })),
      };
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

  async function createCategory() {
    if (catSaving) return;
    const res = addCategoryName(cats, newCat);
    if (res.error) {
      notify(res.error, "err");
      return;
    }
    if (res.existing) {
      set("category", res.existing);
      setNewCat("");
      setShowNewCat(false);
      notify(`Selected existing category "${res.existing}"`);
      return;
    }
    setCatSaving(true);
    try {
      const saved = await saveCategories(res.next);
      setCats(saved);
      set("category", res.name);
      reloadSettings?.();
      setNewCat("");
      setShowNewCat(false);
      notify(`Category "${res.name}" created`);
    } catch (err) {
      notify(err.message, "err");
    } finally {
      setCatSaving(false);
    }
  }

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
                <div className="flex gap-2">
                  <select value={p.category} onChange={(e) => set("category", e.target.value)} className="input min-w-0 flex-1">
                    <option value="">No category</option>
                    {[...new Set([...cats, p.category].filter(Boolean))].map((c) => (
                      <option key={c}>{c}</option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => setShowNewCat((v) => !v)}
                    className="btn-outline shrink-0 px-3 py-2 text-xs whitespace-nowrap"
                    title="Create a new category"
                  >
                    <Plus className="h-3.5 w-3.5" /> New
                  </button>
                </div>
                {showNewCat && (
                  <div className="mt-2 flex gap-2">
                    <input
                      value={newCat}
                      maxLength={40}
                      onChange={(e) => setNewCat(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          createCategory();
                        }
                      }}
                      placeholder="New category name"
                      className="input min-w-0 flex-1 py-1.5 text-sm"
                      disabled={catSaving}
                      autoFocus
                    />
                    <button type="button" onClick={createCategory} disabled={catSaving || !newCat.trim()} className="btn-primary shrink-0 px-3 py-1.5 text-xs">
                      {catSaving ? <Spinner /> : "Add"}
                    </button>
                  </div>
                )}
              </F>
              <F label="SKU">
                <input value={p.sku} onChange={(e) => set("sku", e.target.value)} className="input" />
              </F>
            </div>
          </Section>

          <Section title="Images" subtitle="First image is the main photo. Square images (1:1) look best. Max 10.">
            <ImageUploader images={p.images} onChange={(v) => set("images", v)} max={10} mainBadge onBusy={setUploading} />
          </Section>

          <Section
            title="Offer builder – packs"
            subtitle="Optional. Each pack has its own price, what is inside, free gifts and a badge. Customers pick one on the product page and in the quick-buy pop-up."
          >
            <F label="Heading above the packs" hint='For example "Choose your pack & save more"'>
              <input value={p.offerHeading} maxLength={80} placeholder="Choose your pack" onChange={(e) => set("offerHeading", e.target.value)} className="input" />
            </F>

            <div className="mt-4 space-y-3">
              {packs.map((pk, i) => (
                <PackEditor
                  key={i}
                  index={i}
                  pack={pk}
                  total={packs.length}
                  onChange={(update) => setP((x) => ({ ...x, variants: x.variants.map((y, j) => (j === i ? update(y) : y)) }))}
                  onBusy={setUploading}
                  onRemove={() => setPacks(packs.filter((_, j) => j !== i))}
                  onMove={(dir) => {
                    const j = i + dir;
                    if (j < 0 || j >= packs.length) return;
                    const arr = [...packs];
                    [arr[i], arr[j]] = [arr[j], arr[i]];
                    setPacks(arr);
                  }}
                />
              ))}
            </div>
            {packs.length < 8 && (
              <button type="button" onClick={() => setPacks([...packs, { ...BLANK_PACK }])} className="btn-outline mt-3 w-full border-dashed py-2.5 text-sm">
                <Plus className="h-4 w-4" /> Add offer / pack
              </button>
            )}

            {named.length > 0 && (
              <F label="Pre-selected pack" hint="Selected automatically when a customer opens the product or the quick-buy pop-up." className="mt-4">
                <select value={named.includes(p.defaultPack) ? p.defaultPack : named[0]} onChange={(e) => set("defaultPack", e.target.value)} className="input">
                  {named.map((l) => (
                    <option key={l}>{l}</option>
                  ))}
                </select>
              </F>
            )}
            {packs.length > 0 && (
              <p className="mt-3 rounded-lg bg-paper px-3 py-2 text-xs text-muted">
                When packs are added, their prices are used at checkout. Keep the selling price above equal to the cheapest pack – it is shown on product cards as “from” price.
              </p>
            )}
          </Section>

          <Section title="Product Details" subtitle="First fold-out section on the product page. Highlights stay visible above all sections.">
            <F label="Highlights" hint="One point per line. Shown as a checklist on the product page.">
              <textarea
                rows={6}
                value={Array.isArray(p.highlights) ? p.highlights.join("\n") : p.highlights}
                onChange={(e) => set("highlights", e.target.value.split("\n"))}
                className="input resize-y"
              />
            </F>
            <F label="Full description" hint="Leave an empty line between paragraphs. Start lines with - to make a list." className="mt-4">
              <textarea rows={7} value={p.description} onChange={(e) => set("description", e.target.value)} className="input resize-y" />
            </F>
            <div className="mt-4">
              <span className="label">Description banners</span>
              <p className="mb-2 text-xs text-muted">Long images (A+ style) shown full-width under the description. Any shape, max 12.</p>
              <ImageUploader images={p.descImages || []} onChange={(v) => set("descImages", v)} max={12} wide onBusy={setUploading} />
            </div>
          </Section>

          <Section title="YouTube videos" subtitle="Paste YouTube or Shorts links. Shown inside Product Details, after the description. Up to 8. Tall = Shorts, Wide = normal videos.">
            <F label="Heading above the videos">
              <input value={p.videosTitle || ""} maxLength={80} placeholder="Watch it in action" onChange={(e) => set("videosTitle", e.target.value)} className="input" />
            </F>
            <div className="mt-4">
              <VideoEditor videos={p.videos || []} onChange={(v) => set("videos", v)} />
            </div>
          </Section>

          <Section title="More sections" subtitle="Extra fold-out sections like “How To Use” or “What's Included”. Each can have text, images and YouTube videos. Up to 8.">
            <SectionsEditor sections={p.sections || []} onChange={(v) => set("sections", v)} onBusy={setUploading} />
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

          <Section title="You might also like" subtitle="Shown on this product's page and at checkout when it is in the cart. Up to 8. None picked = similar products are shown.">
            <RelatedPicker value={p.related || []} onChange={(v) => set("related", v)} products={all} self={p.slug} />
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
              <label className="flex items-center justify-between gap-3 text-sm">
                <span>
                  <span className="font-medium">COD Booking Amount</span>
                  <span className="block text-xs text-muted">Cash on Delivery needs a booking amount paid online first. Amounts are set in Settings.</span>
                </span>
                <Toggle checked={!!p.codAdvance} onChange={(v) => set("codAdvance", v)} label="COD Booking Amount" />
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

const TONE_NAMES = { yellow: "Yellow", red: "Red", pink: "Pink", blue: "Blue", green: "Green", black: "Black" };

function PackEditor({ index, pack, total, onChange, onRemove, onMove, onBusy }) {
  // Functional update: an image upload finishing later must not undo typing done meanwhile.
  const set = (k, v) => onChange((cur) => ({ ...cur, [k]: v }));
  const listText = (v) => (Array.isArray(v) ? v.join("\n") : v || "");
  const pct = off(Number(pack.price), Number(pack.mrp));
  const countLines = (v) => listText(v).split("\n").filter((x) => x.trim()).length;
  const itemCount = countLines(pack.items);
  const giftCount = countLines(pack.gifts);
  return (
    <div className="rounded-xl border border-line bg-paper/60 p-3 sm:p-4">
      <div className="mb-3 flex items-center gap-2">
        <span className="shrink-0 rounded bg-ink px-2 py-0.5 text-xs font-bold whitespace-nowrap text-white">Pack {index + 1}</span>
        {pack.badge && <span className={`min-w-0 truncate rounded-full px-2 py-0.5 text-[11px] font-bold uppercase ${BADGE_TONES[pack.badgeTone] || BADGE_TONES.yellow}`}>{pack.badge}</span>}
        <span className="ml-auto flex shrink-0 gap-1">
          <button type="button" onClick={() => onMove(-1)} disabled={index === 0} className="flex h-8 w-8 items-center justify-center rounded-lg hover:bg-ink/10 disabled:opacity-30" aria-label="Move pack up">
            <ChevronUp className="h-4 w-4" />
          </button>
          <button type="button" onClick={() => onMove(1)} disabled={index === total - 1} className="flex h-8 w-8 items-center justify-center rounded-lg hover:bg-ink/10 disabled:opacity-30" aria-label="Move pack down">
            <ChevronDown className="h-4 w-4" />
          </button>
          <button type="button" onClick={onRemove} className="flex h-8 w-8 items-center justify-center rounded-lg text-err hover:bg-rose-100" aria-label="Remove pack">
            <X className="h-4 w-4" />
          </button>
        </span>
      </div>
      <div className="grid gap-3 sm:grid-cols-4">
        <F label="Pack title" className="sm:col-span-2">
          <input value={pack.label} maxLength={60} placeholder="Pack of 2 (Value Bundle)" onChange={(e) => set("label", e.target.value)} className="input" />
        </F>
        <F label="Bundle price (₹)">
          <input type="number" min={1} value={pack.price} onChange={(e) => set("price", e.target.value)} className="input" />
        </F>
        <F label="MRP (₹)">
          <input type="number" min={0} value={pack.mrp} onChange={(e) => set("mrp", e.target.value)} className="input" />
        </F>
        <F label="Badge (optional)" className="sm:col-span-2">
          <input value={pack.badge} maxLength={24} placeholder="Best Seller" onChange={(e) => set("badge", e.target.value)} className="input" />
        </F>
        <F label="Badge colour" className="sm:col-span-2">
          <select value={pack.badgeTone || "yellow"} onChange={(e) => set("badgeTone", e.target.value)} className="input">
            {Object.keys(BADGE_TONES).map((t) => (
              <option key={t} value={t}>{TONE_NAMES[t] || t}</option>
            ))}
          </select>
        </F>
        <F label="Included items" hint="One per line, e.g. 2 Piece Microfiber (1200 GSM)" className="sm:col-span-2">
          <textarea rows={3} value={listText(pack.items)} onChange={(e) => set("items", e.target.value.split("\n"))} className="input resize-y" />
        </F>
        <F label="Free gifts" hint="One per line, e.g. 1 Car Wash Mitt" className="sm:col-span-2">
          <textarea rows={3} value={listText(pack.gifts)} onChange={(e) => set("gifts", e.target.value.split("\n"))} className="input resize-y" />
        </F>
        <div className="sm:col-span-4">
          <span className="label">Pack image (optional)</span>
          <p className="mb-2 text-xs text-muted">Small picture shown next to this pack in the phone pack list. Empty = main product photo.</p>
          <div className="w-24">
            <ImageUploader images={pack.image ? [pack.image] : []} onChange={(v) => set("image", v[v.length - 1] || "")} max={1} onBusy={onBusy} single />
          </div>
        </div>
      </div>
      {Number(pack.price) > 0 && (
        <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted">
          <span>Customer pays <b className="text-ink">{inr(pack.price)}</b></span>
          {pct > 0 && <span className="font-medium text-ok">saves {inr(pack.mrp - pack.price)} ({pct}% off)</span>}
          {itemCount > 0 && <span className="inline-flex items-center gap-1"><Check className="h-3 w-3" /> {itemCount} {itemCount === 1 ? "item" : "items"}</span>}
          {giftCount > 0 && <span className="inline-flex items-center gap-1 text-rose-700"><Gift className="h-3 w-3" /> {giftCount} free {giftCount === 1 ? "gift" : "gifts"}</span>}
        </p>
      )}
    </div>
  );
}

// Upload, reorder and remove images. `wide` shows banners in their own shape instead of squares.
function ImageUploader({ images, onChange, max, mainBadge = false, wide = false, single = false, onBusy }) {
  const { notify } = useStore();
  const [busy, setBusy] = useState(0);
  const fileRef = useRef(null);
  const latest = useRef(images);
  latest.current = images;

  async function onFiles(files) {
    const list = [...files].slice(0, max - images.length);
    if (!list.length) return;
    setBusy(list.length);
    onBusy?.((n) => n + list.length);
    for (const f of list) {
      try {
        const data = await compressImage(f, wide ? 1600 : 1200);
        const d = await api("upload", { method: "POST", body: { data } });
        latest.current = [...latest.current, d.url];
        onChange(latest.current);
      } catch (e) {
        notify(`${f.name}: ${e.message}`, "err");
      } finally {
        setBusy((n) => n - 1);
        onBusy?.((n) => n - 1);
      }
    }
    if (fileRef.current) fileRef.current.value = "";
  }

  function move(i, dir) {
    const j = i + dir;
    if (j < 0 || j >= images.length) return;
    const arr = [...images];
    [arr[i], arr[j]] = [arr[j], arr[i]];
    onChange(arr);
  }

  const tile = wide ? "relative overflow-hidden rounded-lg border border-line bg-paper" : "group relative aspect-square overflow-hidden rounded-lg border border-line bg-paper";
  return (
    <>
      <div className={wide ? "grid gap-3 sm:grid-cols-2" : single ? "grid grid-cols-1" : "grid grid-cols-3 gap-3 xs:grid-cols-4 sm:grid-cols-5"}>
        {images.map((src, i) => (
          <div key={src + i} className={tile}>
            {wide ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={src} alt="" className="block h-auto max-h-56 w-full object-contain" />
            ) : (
              <Img src={src} alt="" sizes="120px" />
            )}
            {mainBadge && i === 0 && <span className="absolute top-1 left-1 rounded bg-ink px-1.5 py-0.5 text-[10px] font-semibold text-white">Main</span>}
            <div className="absolute inset-x-0 bottom-0 flex justify-between bg-white/90 p-0.5">
              <button type="button" onClick={() => move(i, -1)} disabled={i === 0} className="flex h-6 w-6 items-center justify-center rounded hover:bg-ink/10 disabled:opacity-30" aria-label="Move earlier">
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button type="button" onClick={() => onChange(images.filter((_, j) => j !== i))} className="flex h-6 w-6 items-center justify-center rounded text-err hover:bg-rose-100" aria-label="Remove image">
                <X className="h-4 w-4" />
              </button>
              <button type="button" onClick={() => move(i, 1)} disabled={i === images.length - 1} className="flex h-6 w-6 items-center justify-center rounded hover:bg-ink/10 disabled:opacity-30" aria-label="Move later">
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        ))}
        {Array.from({ length: busy }).map((_, i) => (
          <div key={`u${i}`} className={`flex items-center justify-center rounded-lg border border-line bg-paper ${wide ? "h-28" : "aspect-square"}`}>
            <Spinner className="h-5 w-5" />
          </div>
        ))}
        {images.length + busy < max && (
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className={`flex flex-col items-center justify-center gap-1 rounded-lg border-2 border-dashed border-line text-muted hover:border-ink/40 hover:text-ink ${wide ? "h-28" : "aspect-square"}`}
          >
            <Upload className="h-5 w-5" />
            <span className="text-xs font-medium">Upload</span>
          </button>
        )}
      </div>
      <input ref={fileRef} type="file" accept="image/*" multiple hidden onChange={(e) => onFiles(e.target.files)} />
    </>
  );
}

// Pick and order the products shown in "You might also like".
function RelatedPicker({ value, onChange, products, self }) {
  const [q, setQ] = useState("");
  const bySlug = new Map(products.map((x) => [x.slug, x]));
  const chosen = value.filter((s) => bySlug.has(s));
  const term = q.trim().toLowerCase();
  const options = products.filter(
    (x) => x.slug !== self && !chosen.includes(x.slug) && (!term || `${x.name} ${x.sku || ""} ${x.category || ""}`.toLowerCase().includes(term))
  );
  const move = (i, d) => {
    const next = [...chosen];
    [next[i], next[i + d]] = [next[i + d], next[i]];
    onChange(next);
  };
  const full = chosen.length >= 8;

  return (
    <div className="space-y-3">
      {chosen.length > 0 && (
        <ol className="divide-y divide-line rounded-lg border border-line">
          {chosen.map((s, i) => {
            const x = bySlug.get(s);
            return (
              <li key={s} className="flex items-center gap-2 p-2">
                <span className="relative h-10 w-10 shrink-0 overflow-hidden rounded-md border border-line bg-paper">
                  <Img src={x.images?.[0]} alt="" sizes="40px" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="line-clamp-1 text-sm font-medium">{x.name}</span>
                  <span className="block text-xs text-muted">{inr(x.price)}{x.active === false ? " · hidden" : x.stock <= 0 ? " · out of stock" : ""}</span>
                </span>
                <span className="flex shrink-0">
                  <button type="button" disabled={i === 0} onClick={() => move(i, -1)} className="flex h-8 w-7 items-center justify-center rounded text-muted hover:bg-ink/5 disabled:opacity-30" aria-label="Move up">
                    <ChevronUp className="h-4 w-4" />
                  </button>
                  <button type="button" disabled={i === chosen.length - 1} onClick={() => move(i, 1)} className="flex h-8 w-7 items-center justify-center rounded text-muted hover:bg-ink/5 disabled:opacity-30" aria-label="Move down">
                    <ChevronDown className="h-4 w-4" />
                  </button>
                  <button type="button" onClick={() => onChange(chosen.filter((y) => y !== s))} className="flex h-8 w-8 items-center justify-center rounded text-muted hover:bg-rose-50 hover:text-err" aria-label={`Remove ${x.name}`}>
                    <X className="h-4 w-4" />
                  </button>
                </span>
              </li>
            );
          })}
        </ol>
      )}
      {full ? (
        <p className="text-xs text-muted">8 products picked. Remove one to add another.</p>
      ) : (
        <div>
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search products to add" className="input pl-9" aria-label="Search products to add" />
          </div>
          <ul className="mt-2 max-h-56 overflow-y-auto rounded-lg border border-line">
            {options.length === 0 ? (
              <li className="p-3 text-sm text-muted">No products found.</li>
            ) : (
              options.map((x) => (
                <li key={x.slug} className="border-b border-line last:border-0">
                  <button type="button" onClick={() => onChange([...chosen, x.slug])} className="flex w-full items-center gap-2 p-2 text-left hover:bg-brand-50">
                    <span className="relative h-9 w-9 shrink-0 overflow-hidden rounded-md border border-line bg-paper">
                      <Img src={x.images?.[0]} alt="" sizes="36px" />
                    </span>
                    <span className="min-w-0 flex-1 line-clamp-1 text-sm">{x.name}</span>
                    <Plus className="h-4 w-4 shrink-0 text-muted" />
                  </button>
                </li>
              ))
            )}
          </ul>
        </div>
      )}
    </div>
  );
}

// YouTube links for the product page; each can be shown tall (Shorts) or wide.
function VideoEditor({ videos, onChange }) {
  const [link, setLink] = useState("");
  const [msg, setMsg] = useState("");
  const full = videos.length >= 8;

  function add() {
    const v = parseYouTube(link);
    if (!v) return setMsg("This is not a YouTube video link");
    if (videos.some((x) => x.id === v.id)) return setMsg("This video is already added");
    onChange([...videos, v]);
    setLink("");
    setMsg("");
  }
  const move = (i, d) => {
    const next = [...videos];
    [next[i], next[i + d]] = [next[i + d], next[i]];
    onChange(next);
  };
  const edit = (i, patch) => onChange(videos.map((x, j) => (j === i ? { ...x, ...patch } : x)));

  return (
    <div className="space-y-3">
      {videos.length > 0 && (
        <ol className="divide-y divide-line rounded-lg border border-line">
          {videos.map((v, i) => (
            <li key={v.id} className="flex items-center gap-2 p-2">
              <a href={`https://www.youtube.com/watch?v=${v.id}`} target="_blank" rel="noreferrer" className="relative h-12 w-20 shrink-0 overflow-hidden rounded-md bg-ink" aria-label="Open on YouTube">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={ytThumb(v.id)} alt="" loading="lazy" className="h-full w-full object-cover" />
              </a>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-xs text-muted">youtu.be/{v.id}</span>
                <span className="mt-1 inline-flex overflow-hidden rounded-md border border-line text-[11px] font-semibold">
                  {[
                    [true, "Tall"],
                    [false, "Wide"],
                  ].map(([val, label]) => (
                    <button key={label} type="button" onClick={() => edit(i, { short: val })} aria-pressed={v.short === val} title={val ? "For YouTube Shorts" : "For normal videos"} className={`whitespace-nowrap px-2 py-1 ${v.short === val ? "bg-ink text-white" : "bg-white text-muted hover:text-ink"}`}>
                      {label}
                    </button>
                  ))}
                </span>
              </span>
              <span className="flex shrink-0">
                <button type="button" disabled={i === 0} onClick={() => move(i, -1)} className="flex h-8 w-7 items-center justify-center rounded text-muted hover:bg-ink/5 disabled:opacity-30" aria-label="Move up">
                  <ChevronUp className="h-4 w-4" />
                </button>
                <button type="button" disabled={i === videos.length - 1} onClick={() => move(i, 1)} className="flex h-8 w-7 items-center justify-center rounded text-muted hover:bg-ink/5 disabled:opacity-30" aria-label="Move down">
                  <ChevronDown className="h-4 w-4" />
                </button>
                <button type="button" onClick={() => onChange(videos.filter((_, j) => j !== i))} className="flex h-8 w-8 items-center justify-center rounded text-muted hover:bg-rose-50 hover:text-err" aria-label="Remove video">
                  <X className="h-4 w-4" />
                </button>
              </span>
            </li>
          ))}
        </ol>
      )}
      {full ? (
        <p className="text-xs text-muted">8 videos added. Remove one to add another.</p>
      ) : (
        <div>
          <div className="flex gap-2">
            <input
              value={link}
              onChange={(e) => {
                setLink(e.target.value);
                setMsg("");
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  add();
                }
              }}
              onPaste={(e) => {
                // A pasted link is added straight away, so it is not lost if "Add" is skipped.
                const v = parseYouTube(e.clipboardData.getData("text"));
                if (v && !videos.some((x) => x.id === v.id)) {
                  e.preventDefault();
                  onChange([...videos, v]);
                  setMsg("");
                }
              }}
              placeholder="https://youtube.com/shorts/..."
              className="input min-w-0"
              aria-label="YouTube link"
            />
            <button type="button" onClick={add} disabled={!link.trim()} className="btn-outline shrink-0 px-4 py-2">
              Add
            </button>
          </div>
          {msg && <p className="mt-1.5 text-xs text-err">{msg}</p>}
        </div>
      )}
    </div>
  );
}

// Extra fold-out sections for the product page.
function SectionsEditor({ sections, onChange, onBusy }) {
  const edit = (i, patch) => onChange(sections.map((x, j) => (j === i ? { ...x, ...patch } : x)));
  const move = (i, d) => {
    const next = [...sections];
    [next[i], next[i + d]] = [next[i + d], next[i]];
    onChange(next);
  };
  const suggestions = ["How To Use", "What's Included", "Why Choose This", "Care Instructions", "FAQs"].filter((t) => !sections.some((x) => x.title === t));

  return (
    <div className="space-y-4">
      {sections.map((sec, i) => (
        <div key={i} className="rounded-lg border border-line p-3">
          <div className="flex items-end gap-2">
            <F label={`Section ${i + 1} title`} className="flex-1">
              <input value={sec.title} maxLength={80} onChange={(e) => edit(i, { title: e.target.value })} placeholder="How To Use" className="input" />
            </F>
            <span className="mb-1 flex shrink-0">
              <button type="button" disabled={i === 0} onClick={() => move(i, -1)} className="flex h-9 w-7 items-center justify-center rounded text-muted hover:bg-ink/5 disabled:opacity-30" aria-label="Move section up">
                <ChevronUp className="h-4 w-4" />
              </button>
              <button type="button" disabled={i === sections.length - 1} onClick={() => move(i, 1)} className="flex h-9 w-7 items-center justify-center rounded text-muted hover:bg-ink/5 disabled:opacity-30" aria-label="Move section down">
                <ChevronDown className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => (!sec.text && !sec.images?.length && !sec.videos?.length) || confirm(`Delete the section “${sec.title || "Untitled"}”?`) ? onChange(sections.filter((_, j) => j !== i)) : null}
                className="flex h-9 w-9 items-center justify-center rounded text-muted hover:bg-rose-50 hover:text-err"
                aria-label="Delete section"
              >
                <X className="h-4 w-4" />
              </button>
            </span>
          </div>
          <F label="Text" hint="Empty line = new paragraph. Start lines with - to make a list." className="mt-3">
            <textarea rows={5} value={sec.text} onChange={(e) => edit(i, { text: e.target.value })} className="input resize-y" />
          </F>
          <div className="mt-3">
            <span className="label">Images</span>
            <ImageUploader images={sec.images || []} onChange={(v) => edit(i, { images: v })} max={12} wide onBusy={onBusy} />
          </div>
          <div className="mt-3">
            <span className="label">YouTube videos</span>
            <VideoEditor videos={sec.videos || []} onChange={(v) => edit(i, { videos: v })} />
          </div>
        </div>
      ))}
      {sections.length < 8 && (
        <div className="flex flex-wrap gap-2">
          {suggestions.slice(0, 3).map((t) => (
            <button key={t} type="button" onClick={() => onChange([...sections, { title: t, text: "", images: [], videos: [] }])} className="inline-flex items-center gap-1 rounded-full border border-line px-3 py-1.5 text-sm hover:border-ink/40">
              <Plus className="h-3.5 w-3.5" /> {t}
            </button>
          ))}
          <button type="button" onClick={() => onChange([...sections, { title: "", text: "", images: [], videos: [] }])} className="inline-flex items-center gap-1 rounded-full border border-dashed border-line px-3 py-1.5 text-sm font-semibold hover:border-ink/40">
            <Plus className="h-3.5 w-3.5" /> New section
          </button>
        </div>
      )}
      {sections.some((x) => !x.title.trim()) && <p className="text-xs text-err">Give every section a title, or it will not be saved.</p>}
    </div>
  );
}
