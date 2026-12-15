"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { BadgeCheck, Camera, ChevronLeft, ChevronRight, Flag, Star, ThumbsUp, X } from "lucide-react";
import { useStore } from "./context";
import { Spinner, Stars } from "./ui";
import { fmtDate } from "@/lib/format";
import { compressImage } from "@/lib/compress-image";

const VOTES_KEY = "rr_review_votes";

function readVotes() {
  try {
    return JSON.parse(localStorage.getItem(VOTES_KEY) || "{}");
  } catch {
    return {};
  }
}

export default function Reviews({ product }) {
  const { settings, customer, openLogin } = useStore();
  const [filters, setFilters] = useState({ rating: 0, photos: false, sort: "recent", page: 1 });
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [writing, setWriting] = useState(false);
  const [lightbox, setLightbox] = useState(null);
  const top = useRef(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    const q = new URLSearchParams({ product: product.slug, page: filters.page, sort: filters.sort });
    if (filters.rating) q.set("rating", filters.rating);
    if (filters.photos) q.set("photos", "1");
    try {
      const r = await fetch(`/api/reviews?${q}`);
      const d = await r.json();
      if (!r.ok) throw new Error(d.error);
      setData(d);
    } catch {
      setError("Reviews could not be loaded. Please try again.");
    } finally {
      setLoading(false);
    }
  }, [product.slug, filters]);

  useEffect(() => {
    load();
  }, [load]);

  const set = (patch) => setFilters((f) => ({ ...f, page: 1, ...patch }));
  const toPage = (page) => {
    setFilters((f) => ({ ...f, page }));
    top.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const s = data?.summary;
  const filtered = filters.rating || filters.photos;

  return (
    <section id="reviews" ref={top} className="container-x scroll-mt-24 pt-16 sm:pt-20" aria-labelledby="reviews-title">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h2 id="reviews-title" className="text-2xl font-bold sm:text-3xl">Customer reviews</h2>
        <button
          type="button"
          className="btn-outline"
          onClick={() =>
            settings.reviewsRequireLogin && !customer
              ? openLogin({ reason: "Log in or create a free account to write a review. It only takes a few seconds.", onDone: () => setWriting(true) })
              : setWriting(true)
          }
        >
          Write a review
        </button>
      </div>

      <div className="mt-6 grid gap-8 lg:grid-cols-[320px_minmax(0,1fr)] lg:gap-12">
        {/* Summary */}
        <div className="min-w-0 lg:sticky lg:top-24 lg:self-start">
          {s && s.count > 0 ? (
            <div className="rounded-xl border border-line bg-white p-5">
              <div className="flex items-center gap-4">
                <p className="text-5xl leading-none font-bold">{s.avg.toFixed(1)}</p>
                <div className="min-w-0">
                  <Stars value={s.avg} className="h-5 w-5" />
                  <p className="mt-1 text-sm text-muted">
                    Based on {s.count} {s.count === 1 ? "review" : "reviews"}
                  </p>
                </div>
              </div>
              <ul className="mt-5 space-y-1.5">
                {[5, 4, 3, 2, 1].map((n) => {
                  const c = s.counts[n] || 0;
                  const active = filters.rating === n;
                  return (
                    <li key={n}>
                      <button
                        type="button"
                        disabled={!c}
                        onClick={() => set({ rating: active ? 0 : n })}
                        className={`grid w-full grid-cols-[2.5rem_minmax(0,1fr)_2rem] items-center gap-2 rounded-md px-1.5 py-1 text-sm transition-colors enabled:hover:bg-brand-50 disabled:cursor-default ${active ? "bg-brand-50 font-semibold" : ""}`}
                        aria-pressed={active}
                        aria-label={`${n} star: ${c} reviews`}
                      >
                        <span className="flex items-center gap-1">
                          {n} <Star className="h-3.5 w-3.5 fill-amber-500 text-amber-500" />
                        </span>
                        <span className="h-2 overflow-hidden rounded-full bg-line">
                          <span className="block h-full rounded-full bg-amber-500" style={{ width: `${s.count ? (c / s.count) * 100 : 0}%` }} />
                        </span>
                        <span className="text-right text-muted">{c}</span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          ) : (
            !loading && (
              <div className="rounded-xl border border-dashed border-line bg-white p-5 text-sm text-muted">
                No reviews yet. Bought this product? Be the first to share your experience.
              </div>
            )
          )}
        </div>

        {/* List */}
        <div className="min-w-0">
          {s?.count > 0 && (
            <div className="mb-4 flex flex-wrap items-center gap-2">
              <select value={filters.rating} onChange={(e) => set({ rating: Number(e.target.value) })} className="input w-auto py-2 text-sm" aria-label="Filter by rating">
                <option value={0}>All ratings</option>
                {[5, 4, 3, 2, 1].map((n) => (
                  <option key={n} value={n}>{n} star{n > 1 ? "s" : ""}</option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => set({ photos: !filters.photos })}
                aria-pressed={filters.photos}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-sm font-medium transition-colors ${filters.photos ? "border-ink bg-ink text-white" : "border-line bg-white hover:border-ink/30"}`}
              >
                <Camera className="h-4 w-4" /> With photos ({s.withPhotos})
              </button>
              <select value={filters.sort} onChange={(e) => set({ sort: e.target.value })} className="input w-auto py-2 text-sm" aria-label="Sort reviews">
                <option value="recent">Most recent</option>
                <option value="helpful">Most helpful</option>
                <option value="high">Highest rating</option>
                <option value="low">Lowest rating</option>
              </select>
              {filtered && (
                <button type="button" onClick={() => set({ rating: 0, photos: false })} className="px-2 py-2 text-sm font-medium text-muted underline-offset-2 hover:text-ink hover:underline">
                  Clear filters
                </button>
              )}
            </div>
          )}

          {error ? (
            <div className="rounded-xl border border-line bg-white p-5 text-sm">
              {error}{" "}
              <button type="button" onClick={load} className="font-semibold underline">Retry</button>
            </div>
          ) : loading && !data ? (
            <div className="flex justify-center py-10"><Spinner className="h-6 w-6" /></div>
          ) : data?.reviews.length ? (
            <div className={loading ? "opacity-60 transition-opacity" : ""}>
              <ul className="space-y-3">
                {data.reviews.map((r) => (
                  <ReviewCard key={r.id} review={r} onPhoto={(photos, i) => setLightbox({ photos, i })} />
                ))}
              </ul>
              {data.pages > 1 && (
                <nav className="mt-6 flex items-center justify-between gap-2" aria-label="Review pages">
                  <button type="button" className="btn-outline px-3" disabled={filters.page <= 1} onClick={() => toPage(filters.page - 1)}>
                    <ChevronLeft className="h-4 w-4" /> <span className="hidden xs:inline">Previous</span>
                  </button>
                  <span className="text-sm text-muted">Page {data.page} of {data.pages}</span>
                  <button type="button" className="btn-outline px-3" disabled={filters.page >= data.pages} onClick={() => toPage(filters.page + 1)}>
                    <span className="hidden xs:inline">Next</span> <ChevronRight className="h-4 w-4" />
                  </button>
                </nav>
              )}
            </div>
          ) : (
            s?.count > 0 && <p className="rounded-xl border border-line bg-white p-5 text-sm text-muted">No reviews match these filters.</p>
          )}
        </div>
      </div>

      {writing && <ReviewForm product={product} onClose={() => setWriting(false)} onPosted={load} />}
      {lightbox && <Lightbox {...lightbox} onClose={() => setLightbox(null)} />}
    </section>
  );
}

function ReviewCard({ review: r, onPhoto }) {
  const { notify } = useStore();
  const [votes, setVotes] = useState({});
  const [helpful, setHelpful] = useState(r.helpful || 0);
  const [expanded, setExpanded] = useState(false);
  useEffect(() => setVotes(readVotes()), []);
  const long = r.text.length > 320;

  async function vote(type) {
    const key = `${r.id}:${type}`;
    if (votes[key]) return;
    const next = { ...readVotes(), [key]: 1 };
    localStorage.setItem(VOTES_KEY, JSON.stringify(next));
    setVotes(next);
    if (type === "helpful") setHelpful((n) => n + 1);
    else notify("Thanks, our team will check this review");
    fetch(`/api/reviews/${r.id}/vote`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ type }) }).catch(() => {});
  }

  return (
    <li className="rounded-xl border border-line bg-white p-4 sm:p-5">
      <div className="flex items-start gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-100 font-bold text-ink uppercase" aria-hidden="true">
          {r.name.trim()[0]}
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
            <p className="min-w-0 font-semibold break-words">{r.name}</p>
            {r.verified && (
              <span className="inline-flex items-center gap-1 text-xs font-medium text-ok">
                <BadgeCheck className="h-3.5 w-3.5" /> Verified buyer
              </span>
            )}
          </div>
          <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5">
            <Stars value={r.rating} className="h-3.5 w-3.5" />
            <span className="sr-only">{r.rating} out of 5 stars</span>
            <span className="text-xs text-muted">{fmtDate(r.createdAt)}</span>
          </div>
        </div>
      </div>

      <p className={`mt-3 text-[15px] leading-relaxed break-words whitespace-pre-line text-ink-2 ${long && !expanded ? "line-clamp-5" : ""}`}>{r.text}</p>
      {long && (
        <button type="button" onClick={() => setExpanded((x) => !x)} className="mt-1 text-sm font-semibold underline-offset-2 hover:underline">
          {expanded ? "Show less" : "Read more"}
        </button>
      )}

      {r.photos?.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-2">
          {r.photos.map((src, i) => (
            <button key={src} type="button" onClick={() => onPhoto(r.photos, i)} className="h-20 w-20 overflow-hidden rounded-lg border border-line bg-paper" aria-label={`View photo ${i + 1} from ${r.name}`}>
              {/* Review photos are already compressed on upload and cached for a year. */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={src} alt="" loading="lazy" className="h-full w-full object-cover" />
            </button>
          ))}
        </div>
      )}

      {r.reply?.text && (
        <div className="mt-3 rounded-lg border-l-4 border-brand bg-paper px-3 py-2.5 text-sm">
          <p className="font-semibold">Reply from RoadsRide</p>
          <p className="mt-0.5 break-words whitespace-pre-line text-ink-2">{r.reply.text}</p>
        </div>
      )}

      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted">
        <button type="button" onClick={() => vote("helpful")} disabled={!!votes[`${r.id}:helpful`]} className="inline-flex items-center gap-1.5 rounded-md py-1 hover:text-ink disabled:text-ink">
          <ThumbsUp className={`h-4 w-4 ${votes[`${r.id}:helpful`] ? "fill-brand" : ""}`} /> Helpful{helpful > 0 ? ` (${helpful})` : ""}
        </button>
        <button type="button" onClick={() => vote("report")} disabled={!!votes[`${r.id}:report`]} className="inline-flex items-center gap-1.5 rounded-md py-1 hover:text-ink disabled:opacity-60">
          <Flag className="h-4 w-4" /> {votes[`${r.id}:report`] ? "Reported" : "Report"}
        </button>
      </div>
    </li>
  );
}

function ReviewForm({ product, onClose, onPosted }) {
  const { customer, openLogin } = useStore();
  const [form, setForm] = useState({ name: customer?.name || "", phone: "", text: "", rating: 0, website: "" });
  const [hover, setHover] = useState(0);
  const [photos, setPhotos] = useState([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(null);

  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [onClose]);

  async function addPhotos(e) {
    const files = [...e.target.files].slice(0, 3 - photos.length);
    e.target.value = "";
    try {
      const out = [];
      for (const f of files) out.push(await compressImage(f, 1000, 0.78));
      setPhotos((p) => [...p, ...out].slice(0, 3));
    } catch {
      setError("That photo could not be read. Please try a JPG or PNG.");
    }
  }

  async function submit(e) {
    e.preventDefault();
    setError("");
    if (form.name.trim().length < 2) return setError("Please enter your name");
    if (!form.rating) return setError("Please choose a star rating");
    if (form.text.trim().length < 10) return setError("Please write at least a few words (10+ characters)");
    setBusy(true);
    try {
      const r = await fetch("/api/reviews", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...form, product: product.slug, photos }),
      });
      const d = await r.json().catch(() => ({}));
      if (d.needLogin) {
        // Session ended while writing: log in again, then the form stays filled in.
        openLogin({ reason: "Please log in or sign up to post your review. What you wrote is kept." });
        throw new Error("Please log in, then press Submit again.");
      }
      if (!r.ok) throw new Error(d.error || "Could not send your review");
      setDone(d.pending ? "pending" : "live");
      if (!d.pending) onPosted();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  const shown = hover || form.rating;
  const labels = ["", "Poor", "Fair", "Good", "Very good", "Excellent"];

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-labelledby="rf-title">
      <button type="button" className="absolute inset-0 bg-ink/50" onClick={onClose} aria-label="Close" />
      <div className="relative flex max-h-[94vh] w-full flex-col rounded-t-2xl bg-white shadow-2xl sm:max-w-lg sm:rounded-2xl">
        <div className="flex items-center justify-between gap-3 border-b border-line px-4 py-3">
          <h3 id="rf-title" className="min-w-0 font-semibold">Write a review</h3>
          <button type="button" onClick={onClose} className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg hover:bg-line/60" aria-label="Close">
            <X className="h-5 w-5" />
          </button>
        </div>

        {done ? (
          <div className="px-5 py-10 text-center">
            <BadgeCheck className="mx-auto h-12 w-12 text-ok" />
            <p className="mt-3 text-lg font-semibold">Thank you for your review!</p>
            <p className="mt-1 text-sm text-muted">
              {done === "pending" ? "It will appear on the website after a quick check by our team." : "Your review is now live."}
            </p>
            <button type="button" className="btn-primary mt-6" onClick={onClose}>Done</button>
          </div>
        ) : (
          <form onSubmit={submit} className="overflow-y-auto px-4 py-4 sm:px-5" noValidate>
            <p className="line-clamp-2 text-sm text-muted">{product.name}</p>

            <fieldset className="mt-4">
              <legend className="mb-1.5 text-sm font-medium">Your rating</legend>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1" onMouseLeave={() => setHover(0)}>
                <div className="flex">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => setForm((f) => ({ ...f, rating: n }))}
                      onMouseEnter={() => setHover(n)}
                      className="p-1"
                      aria-label={`${n} star${n > 1 ? "s" : ""}`}
                      aria-pressed={form.rating === n}
                    >
                      <Star className={`h-8 w-8 ${n <= shown ? "fill-amber-500 text-amber-500" : "text-line"}`} />
                    </button>
                  ))}
                </div>
                {shown > 0 && <span className="text-sm font-medium">{labels[shown]}</span>}
              </div>
            </fieldset>

            <label className="mt-4 block text-sm font-medium" htmlFor="rf-name">Your name</label>
            <input id="rf-name" className="input mt-1.5" maxLength={60} autoComplete="name" value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} />

            <label className="mt-4 block text-sm font-medium" htmlFor="rf-text">Your review</label>
            <textarea id="rf-text" rows={4} className="input mt-1.5 resize-y" maxLength={1500} placeholder="How was the quality? Would you recommend it?" value={form.text} onChange={(e) => setForm((f) => ({ ...f, text: e.target.value }))} />

            {customer ? (
              <p className="mt-3 text-xs text-muted">
                Posting as {customer.phone ? `+91 ${customer.phone}` : customer.email}. If you ordered with this {customer.phone ? "number" : "email"}, your review gets a “Verified buyer” tag.
              </p>
            ) : (
              <>
                <label className="mt-4 block text-sm font-medium" htmlFor="rf-phone">
                  Mobile number <span className="font-normal text-muted">(optional)</span>
                </label>
                <input id="rf-phone" className="input mt-1.5" inputMode="numeric" autoComplete="tel" maxLength={14} value={form.phone} onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))} />
                <p className="mt-1 text-xs text-muted">Use the number from your order to get a “Verified buyer” tag. It is never shown publicly.</p>
              </>
            )}

            {/* Honeypot: hidden from people, bots fill it in. */}
            <input type="text" name="website" tabIndex={-1} autoComplete="off" className="hidden" value={form.website} onChange={(e) => setForm((f) => ({ ...f, website: e.target.value }))} />

            <p className="mt-4 text-sm font-medium">Photos <span className="font-normal text-muted">(optional, up to 3)</span></p>
            <div className="mt-1.5 flex flex-wrap gap-2">
              {photos.map((src, i) => (
                <div key={i} className="relative h-20 w-20 overflow-hidden rounded-lg border border-line">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={src} alt="" className="h-full w-full object-cover" />
                  <button type="button" onClick={() => setPhotos((p) => p.filter((_, j) => j !== i))} className="absolute top-1 right-1 flex h-6 w-6 items-center justify-center rounded-full bg-ink/70 text-white" aria-label="Remove photo">
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
              {photos.length < 3 && (
                <label className="flex h-20 w-20 cursor-pointer flex-col items-center justify-center gap-1 rounded-lg border-2 border-dashed border-line text-xs text-muted hover:border-ink/40 hover:text-ink">
                  <Camera className="h-5 w-5" /> Add
                  <input type="file" accept="image/*" multiple className="sr-only" onChange={addPhotos} />
                </label>
              )}
            </div>

            {error && <p className="mt-4 rounded-lg bg-rose-50 px-3 py-2 text-sm text-err" role="alert">{error}</p>}

            <button type="submit" disabled={busy} className="btn-primary mt-5 w-full py-3">
              {busy ? <Spinner /> : "Submit review"}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}

function Lightbox({ photos, i: start, onClose }) {
  const [i, setI] = useState(start);
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowRight") setI((n) => (n + 1) % photos.length);
      if (e.key === "ArrowLeft") setI((n) => (n - 1 + photos.length) % photos.length);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [photos.length, onClose]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/90 p-4" role="dialog" aria-modal="true" aria-label="Review photo">
      <button type="button" className="absolute inset-0" onClick={onClose} aria-label="Close" />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={photos[i]} alt="" className="relative max-h-[85vh] max-w-full rounded-lg object-contain" />
      <button type="button" onClick={onClose} className="absolute top-3 right-3 flex h-10 w-10 items-center justify-center rounded-full bg-white/15 text-white hover:bg-white/25" aria-label="Close">
        <X className="h-5 w-5" />
      </button>
      {photos.length > 1 && (
        <>
          <button type="button" onClick={() => setI((n) => (n - 1 + photos.length) % photos.length)} className="absolute left-3 flex h-10 w-10 items-center justify-center rounded-full bg-white/15 text-white hover:bg-white/25" aria-label="Previous photo">
            <ChevronLeft className="h-5 w-5" />
          </button>
          <button type="button" onClick={() => setI((n) => (n + 1) % photos.length)} className="absolute right-3 flex h-10 w-10 items-center justify-center rounded-full bg-white/15 text-white hover:bg-white/25" aria-label="Next photo">
            <ChevronRight className="h-5 w-5" />
          </button>
        </>
      )}
    </div>
  );
}
