"use client";

import { useCallback, useEffect, useState } from "react";
import { BadgeCheck, Check, EyeOff, Flag, MessageSquareReply, Pencil, Plus, Star, ThumbsUp, Trash2, Upload, X } from "lucide-react";
import { useStore } from "../store/context";
import { api, compressImage } from "./api";
import { AdminHead, Loading, ErrorBox, Empty, Modal } from "./shared";
import { Spinner, Stars } from "../store/ui";
import { fmtDate } from "@/lib/format";

const TABS = [
  { key: "pending", label: "Waiting", active: "border-amber-500 bg-amber-500 text-white shadow-xs", idle: "border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100" },
  { key: "approved", label: "Live", active: "border-emerald-600 bg-emerald-600 text-white shadow-xs", idle: "border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100" },
  { key: "hidden", label: "Hidden", active: "border-slate-700 bg-slate-700 text-white shadow-xs", idle: "border-slate-200 bg-slate-100 text-slate-700 hover:bg-slate-200/70" },
  { key: "reported", label: "Reported", active: "border-rose-600 bg-rose-600 text-white shadow-xs", idle: "border-rose-200 bg-rose-50 text-rose-800 hover:bg-rose-100" },
  { key: "", label: "All", active: "border-indigo-600 bg-indigo-600 text-white shadow-xs", idle: "border-indigo-200 bg-indigo-50 text-indigo-800 hover:bg-indigo-100" },
];

const STATUS_STYLE = {
  pending: "bg-amber-100 text-amber-800",
  approved: "bg-emerald-100 text-emerald-800",
  hidden: "bg-ink/10 text-ink-2",
};
const STATUS_TEXT = { pending: "Waiting", approved: "Live", hidden: "Hidden" };

const refreshCounts = () => window.dispatchEvent(new Event("rr-admin-counts"));

export default function Reviews() {
  const { notify } = useStore();
  const [tab, setTab] = useState("pending");
  const [product, setProduct] = useState("");
  const [page, setPage] = useState(1);
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [products, setProducts] = useState([]);
  const [editing, setEditing] = useState(null); // {} for new, review for edit
  const [replying, setReplying] = useState(null);

  const load = useCallback(() => {
    setError("");
    const q = new URLSearchParams({ page });
    if (tab) q.set("status", tab);
    if (product) q.set("product", product);
    api(`reviews?${q}`)
      .then(setData)
      .catch((e) => setError(e.message));
  }, [tab, product, page]);
  useEffect(load, [load]);

  useEffect(() => {
    api("products").then((d) => setProducts(d.products)).catch(() => {});
  }, []);

  async function patch(r, body, msg) {
    try {
      const d = await api(`reviews/${r._id}`, { method: "PATCH", body });
      setData((x) => ({
        ...x,
        reviews: x.reviews
          .map((y) => (y._id === r._id ? d.review : y))
          // Leave the tab when the review no longer belongs in it.
          .filter((y) => (tab === "" ? true : tab === "reported" ? y.reports > 0 : y.status === tab)),
      }));
      if (msg) notify(msg);
      refreshCounts();
      return true;
    } catch (e) {
      notify(e.message, "err");
      return false;
    }
  }

  async function remove(r) {
    if (!confirm(`Delete the review by ${r.name}? This cannot be undone.`)) return;
    try {
      await api(`reviews/${r._id}`, { method: "DELETE" });
      setData((x) => ({ ...x, reviews: x.reviews.filter((y) => y._id !== r._id) }));
      notify("Review deleted");
      refreshCounts();
    } catch (e) {
      notify(e.message, "err");
    }
  }

  const c = data?.counts || {};
  const countOf = (k) => (k === "" ? (c.pending || 0) + (c.approved || 0) + (c.hidden || 0) : c[k] || 0);

  return (
    <>
      <AdminHead
        title="Reviews"
        subtitle="Approve customer reviews before they go live, reply to them, or add older reviews by hand."
        actions={
          <button type="button" className="btn-primary py-2" onClick={() => setEditing({})}>
            <Plus className="h-4 w-4" /> Add review
          </button>
        }
      />

      <div className="card mb-4 flex flex-col gap-3 bg-gradient-to-br from-white via-paper to-brand-50/40 p-3.5 sm:p-4 md:flex-row md:items-center md:justify-between">
        <div className="no-scrollbar -mx-1 flex gap-1.5 overflow-x-auto px-1">
          {TABS.map((t) => {
            const on = tab === t.key;
            return (
              <button
                key={t.key || "all"}
                type="button"
                onClick={() => { setTab(t.key); setPage(1); }}
                className={`flex shrink-0 items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-sm font-semibold transition-all ${on ? t.active : t.idle}`}
              >
                {t.label}
                {data && (
                  <span className={`rounded-full px-1.5 py-0.5 text-[11px] leading-none font-bold ${on ? "bg-white/25 text-white" : "bg-white/90 text-ink shadow-2xs"}`}>
                    {countOf(t.key)}
                  </span>
                )}
              </button>
            );
          })}
        </div>
        <select value={product} onChange={(e) => { setProduct(e.target.value); setPage(1); }} className="input w-full border-indigo-200 bg-white font-medium md:w-72" aria-label="Filter by product">
          <option value="">All products</option>
          {products.map((p) => (
            <option key={p._id} value={p.slug}>{p.name}</option>
          ))}
        </select>
      </div>

      {error ? (
        <ErrorBox error={error} onRetry={load} />
      ) : !data ? (
        <Loading />
      ) : data.reviews.length === 0 ? (
        <Empty>{tab === "pending" ? "No reviews waiting. New customer reviews appear here for approval." : "No reviews here."}</Empty>
      ) : (
        <>
          <ul className="space-y-3">
            {data.reviews.map((r) => (
              <li key={r._id} className={`card p-4 ${r.status === "pending" ? "border-l-4 border-l-brand" : ""}`}>
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                      <p className="font-semibold break-words">{r.name}</p>
                      <span className={`rounded px-1.5 py-0.5 text-[11px] font-semibold ${STATUS_STYLE[r.status]}`}>{STATUS_TEXT[r.status]}</span>
                      {r.verified && <span className="inline-flex items-center gap-1 text-xs font-medium text-ok"><BadgeCheck className="h-3.5 w-3.5" /> Verified buyer</span>}
                      {r.reports > 0 && <span className="inline-flex items-center gap-1 rounded bg-rose-50 px-1.5 py-0.5 text-[11px] font-semibold text-err"><Flag className="h-3 w-3" /> Reported {r.reports}×</span>}
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-muted">
                      <Stars value={r.rating} className="h-3.5 w-3.5" />
                      <span>{fmtDate(r.createdAt)}</span>
                      <span>·</span>
                      <span className="min-w-0 break-words">{r.productName}</span>
                      {r.source === "admin" && <span>· added by admin</span>}
                    </div>
                  </div>
                  {r.helpful > 0 && <span className="inline-flex items-center gap-1 text-xs text-muted"><ThumbsUp className="h-3.5 w-3.5" /> {r.helpful}</span>}
                </div>

                <p className="mt-2 text-sm break-words whitespace-pre-line text-ink-2">{r.text}</p>

                {r.photos?.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-2">
                    {r.photos.map((src) => (
                      <a key={src} href={src} target="_blank" rel="noopener" className="h-16 w-16 overflow-hidden rounded-lg border border-line">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={src} alt="" className="h-full w-full object-cover" loading="lazy" />
                      </a>
                    ))}
                  </div>
                )}

                {(r.phone || r.email) && (
                  <p className="mt-2 text-xs break-all text-muted">
                    {r.customerId ? "Logged-in customer" : "Contact"} (private): {[r.phone, r.email].filter(Boolean).join(" · ")}
                  </p>
                )}

                {r.reply?.text && (
                  <div className="mt-2 rounded-lg border-l-4 border-brand bg-paper px-3 py-2 text-sm">
                    <p className="text-xs font-semibold">Your reply</p>
                    <p className="whitespace-pre-line text-ink-2">{r.reply.text}</p>
                  </div>
                )}

                <div className="mt-3 flex flex-wrap gap-1 border-t border-line pt-2">
                  {r.status !== "approved" && (
                    <button type="button" onClick={() => patch(r, { status: "approved" }, "Review is live")} className="btn-ghost px-2 py-1.5 text-xs font-semibold text-ok hover:bg-emerald-50">
                      <Check className="h-3.5 w-3.5" /> Approve
                    </button>
                  )}
                  {r.status !== "hidden" && (
                    <button type="button" onClick={() => patch(r, { status: "hidden" }, "Review hidden")} className="btn-ghost px-2 py-1.5 text-xs">
                      <EyeOff className="h-3.5 w-3.5" /> Hide
                    </button>
                  )}
                  <button type="button" onClick={() => setReplying(r)} className="btn-ghost px-2 py-1.5 text-xs">
                    <MessageSquareReply className="h-3.5 w-3.5" /> {r.reply?.text ? "Edit reply" : "Reply"}
                  </button>
                  <button type="button" onClick={() => setEditing(r)} className="btn-ghost px-2 py-1.5 text-xs">
                    <Pencil className="h-3.5 w-3.5" /> Edit
                  </button>
                  {r.reports > 0 && (
                    <button type="button" onClick={() => patch(r, { clearReports: true }, "Reports cleared")} className="btn-ghost px-2 py-1.5 text-xs">
                      <Flag className="h-3.5 w-3.5" /> Clear reports
                    </button>
                  )}
                  <button type="button" onClick={() => remove(r)} className="btn-ghost ml-auto px-2 py-1.5 text-xs text-err hover:bg-rose-50">
                    <Trash2 className="h-3.5 w-3.5" /> Delete
                  </button>
                </div>
              </li>
            ))}
          </ul>
          {data.pages > 1 && (
            <div className="mt-4 flex items-center justify-between gap-2">
              <button type="button" className="btn-outline py-2" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</button>
              <span className="text-sm text-muted">Page {data.page} of {data.pages}</span>
              <button type="button" className="btn-outline py-2" disabled={page >= data.pages} onClick={() => setPage(page + 1)}>Next</button>
            </div>
          )}
        </>
      )}

      {replying && (
        <ReplyModal
          review={replying}
          onClose={() => setReplying(null)}
          onSave={async (text) => (await patch(replying, { reply: text }, text ? "Reply saved" : "Reply removed")) && setReplying(null)}
        />
      )}
      {editing && (
        <ReviewEditor
          review={editing}
          products={products}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            refreshCounts();
            load();
          }}
        />
      )}
    </>
  );
}

function ReplyModal({ review, onClose, onSave }) {
  const [text, setText] = useState(review.reply?.text || "");
  const [busy, setBusy] = useState(false);
  return (
    <Modal title={`Reply to ${review.name}`} onClose={onClose}>
      <p className="mb-3 line-clamp-3 text-sm text-muted">“{review.text}”</p>
      <textarea rows={4} maxLength={1000} value={text} onChange={(e) => setText(e.target.value)} className="input resize-y" placeholder="Thank you for your feedback…" autoFocus />
      <p className="mt-1 text-xs text-muted">Shown under the review as “Reply from RoadsRide”. Leave empty to remove the reply.</p>
      <div className="mt-4 flex justify-end gap-2">
        <button type="button" className="btn-outline" onClick={onClose}>Cancel</button>
        <button type="button" className="btn-primary" disabled={busy} onClick={async () => { setBusy(true); await onSave(text.trim()); setBusy(false); }}>
          {busy ? <Spinner /> : "Save reply"}
        </button>
      </div>
    </Modal>
  );
}

const today = () => new Date().toISOString().slice(0, 10);

function ReviewEditor({ review, products, onClose, onSaved }) {
  const isNew = !review._id;
  const [f, setF] = useState({
    product: review.product || products[0]?.slug || "",
    name: review.name || "",
    rating: review.rating || 5,
    text: review.text || "",
    date: review.createdAt ? review.createdAt.slice(0, 10) : today(),
    verified: review.verified ?? true,
    photos: review.photos || [],
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const set = (k, v) => setF((x) => ({ ...x, [k]: v }));

  async function addPhotos(e) {
    const files = [...e.target.files].slice(0, 5 - f.photos.length);
    e.target.value = "";
    for (const file of files) {
      try {
        const data = await compressImage(file, 1000, 0.8);
        setF((x) => ({ ...x, photos: [...x.photos, data].slice(0, 5) }));
      } catch {
        setError(`${file.name} could not be read`);
      }
    }
  }

  async function save(e) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      if (isNew) await api("reviews", { method: "POST", body: f });
      else await api(`reviews/${review._id}`, { method: "PATCH", body: { edit: f } });
      onSaved();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal title={isNew ? "Add a review" : "Edit review"} onClose={onClose}>
      <form onSubmit={save} className="space-y-4">
        {isNew && (
          <p className="rounded-lg bg-paper px-3 py-2 text-xs text-muted">
            Use this to bring over genuine reviews from your old website or WhatsApp. Added reviews go live straight away.
          </p>
        )}
        <label className="block">
          <span className="label">Product</span>
          <select value={f.product} onChange={(e) => set("product", e.target.value)} className="input" disabled={!isNew}>
            {products.map((p) => (
              <option key={p._id} value={p.slug}>{p.name}</option>
            ))}
          </select>
        </label>
        <div className="grid gap-4 xs:grid-cols-2">
          <label className="block min-w-0">
            <span className="label">Customer name</span>
            <input required maxLength={60} value={f.name} onChange={(e) => set("name", e.target.value)} className="input" />
          </label>
          <label className="block min-w-0">
            <span className="label">Review date</span>
            <input type="date" max={today()} value={f.date} onChange={(e) => set("date", e.target.value)} className="input" />
          </label>
        </div>
        <div>
          <span className="label">Rating</span>
          <div className="flex">
            {[1, 2, 3, 4, 5].map((n) => (
              <button key={n} type="button" onClick={() => set("rating", n)} className="p-1" aria-label={`${n} stars`} aria-pressed={f.rating === n}>
                <Star className={`h-7 w-7 ${n <= f.rating ? "fill-amber-500 text-amber-500" : "text-line"}`} />
              </button>
            ))}
          </div>
        </div>
        <label className="block">
          <span className="label">Review text</span>
          <textarea required rows={4} maxLength={1500} value={f.text} onChange={(e) => set("text", e.target.value)} className="input resize-y" />
        </label>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={f.verified} onChange={(e) => set("verified", e.target.checked)} className="h-4 w-4 accent-ink" />
          Show “Verified buyer” tag
        </label>
        <div>
          <span className="label">Photos (up to 5)</span>
          <div className="flex flex-wrap gap-2">
            {f.photos.map((src, i) => (
              <div key={i} className="relative h-16 w-16 overflow-hidden rounded-lg border border-line">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={src} alt="" className="h-full w-full object-cover" />
                <button type="button" onClick={() => set("photos", f.photos.filter((_, j) => j !== i))} className="absolute top-0.5 right-0.5 flex h-5 w-5 items-center justify-center rounded-full bg-ink/70 text-white" aria-label="Remove photo">
                  <X className="h-3 w-3" />
                </button>
              </div>
            ))}
            {f.photos.length < 5 && (
              <label className="flex h-16 w-16 cursor-pointer flex-col items-center justify-center rounded-lg border-2 border-dashed border-line text-muted hover:border-ink/40 hover:text-ink">
                <Upload className="h-4 w-4" />
                <span className="text-[11px]">Add</span>
                <input type="file" accept="image/*" multiple className="sr-only" onChange={addPhotos} />
              </label>
            )}
          </div>
        </div>
        {error && <p className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-err">{error}</p>}
        <div className="flex justify-end gap-2">
          <button type="button" className="btn-outline" onClick={onClose}>Cancel</button>
          <button type="submit" className="btn-primary" disabled={busy}>{busy ? <Spinner /> : isNew ? "Add review" : "Save changes"}</button>
        </div>
      </form>
    </Modal>
  );
}
