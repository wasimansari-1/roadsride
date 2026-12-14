"use client";

import { useEffect, useState } from "react";
import { Check, Gift, X } from "lucide-react";
import { useStore } from "./context";
import { Img } from "./ui";
import { inr, off } from "@/lib/format";
import { BADGE_TONES, packsOf, defaultPackLabel, findPack } from "@/lib/packs";

// Radio-card list of packs: price, MRP, saving, what is inside and the free gifts.
export function PackSelector({ product, value, onChange, compact = false }) {
  const packs = packsOf(product);
  if (!packs.length) return null;
  return (
    <fieldset className="min-w-0">
      <legend className="mb-3 text-base font-semibold">{product.offerHeading || "Choose your pack"}</legend>
      <div className="space-y-2.5" role="radiogroup">
        {packs.map((p) => {
          const on = p.label === value;
          const pct = off(p.price, p.mrp);
          return (
            <label
              key={p.label}
              className={`relative block cursor-pointer rounded-xl border-2 bg-white p-3 transition-colors sm:p-4 ${
                on ? "border-ink bg-brand-50" : "border-line hover:border-ink/30"
              } ${p.badge ? "mt-3" : ""}`}
            >
              <input type="radio" name={`pack-${product.slug}`} className="sr-only" checked={on} onChange={() => onChange(p.label)} />
              {p.badge && (
                <span className={`absolute -top-2.5 right-3 max-w-[60%] truncate rounded-full px-2.5 py-0.5 text-[11px] font-bold tracking-wide uppercase ${BADGE_TONES[p.badgeTone] || BADGE_TONES.yellow}`}>
                  {p.badge}
                </span>
              )}
              <span className="flex items-start gap-3">
                <span className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 ${on ? "border-ink bg-ink" : "border-line bg-white"}`}>
                  {on && <span className="h-2 w-2 rounded-full bg-brand" />}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
                    <span className="min-w-0 font-semibold break-words">{p.label}</span>
                    <span className="flex items-baseline gap-2">
                      {p.mrp > p.price && <span className="text-sm text-muted line-through">{inr(p.mrp)}</span>}
                      <span className="text-lg leading-none font-bold">{inr(p.price)}</span>
                    </span>
                  </span>
                  {pct > 0 && (
                    <span className="mt-1 block text-xs font-semibold text-ok">
                      You save {inr(p.mrp - p.price)} ({pct}% off)
                    </span>
                  )}
                  {!compact && (p.items?.length > 0 || p.gifts?.length > 0) && (
                    <span className="mt-2.5 block space-y-1.5 text-[13px] sm:text-sm">
                      {p.items?.map((t) => (
                        <span key={t} className="flex gap-2 text-ink-2">
                          <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-ok" strokeWidth={3} />
                          <span className="min-w-0 break-words">{t}</span>
                        </span>
                      ))}
                      {p.gifts?.map((t) => (
                        <span key={t} className="flex gap-2 text-ink-2">
                          <Gift className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-600" />
                          <span className="min-w-0 break-words">
                            <b className="font-semibold text-rose-700">Free gift:</b> {t}
                          </span>
                        </span>
                      ))}
                    </span>
                  )}
                </span>
              </span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}

// Pop-up used from product cards: pick a pack without leaving the page.
export default function PackPicker({ product, onClose }) {
  const { addToCart, go, settings } = useStore();
  const [pack, setPack] = useState(defaultPackLabel(product));
  const sel = findPack(product, pack);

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

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-label={`Choose a pack for ${product.name}`}>
      <button type="button" className="absolute inset-0 bg-ink/50" onClick={onClose} aria-label="Close" />
      <div className="relative flex max-h-[92vh] w-full flex-col rounded-t-2xl bg-paper shadow-2xl sm:max-w-lg sm:rounded-2xl">
        <div className="flex items-center gap-3 border-b border-line px-4 py-3">
          <div className="relative h-12 w-12 shrink-0 overflow-hidden rounded-lg border border-line bg-white">
            <Img src={product.images?.[0]} alt="" sizes="48px" />
          </div>
          <p className="line-clamp-2 min-w-0 flex-1 text-sm leading-snug font-semibold">{product.name}</p>
          <button type="button" onClick={onClose} className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg hover:bg-line/60" aria-label="Close">
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="overflow-y-auto px-4 py-4">
          <PackSelector product={product} value={pack} onChange={setPack} />
        </div>
        <div className="grid gap-2 border-t border-line bg-white p-3 xs:grid-cols-2 sm:rounded-b-2xl">
          <button type="button" className="btn-outline py-3" onClick={() => { addToCart(product, { variant: pack, open: false }); onClose(); }}>
            Add to cart
          </button>
          <button
            type="button"
            className="btn-primary py-3"
            onClick={() => {
              addToCart(product, { variant: pack, open: false });
              onClose();
              go("checkout");
            }}
          >
            Buy now{sel ? ` · ${inr(sel.price)}` : ""}
          </button>
          {settings.codEnabled !== false && <p className="text-center text-xs text-muted xs:col-span-2">Cash on Delivery available</p>}
        </div>
      </div>
    </div>
  );
}
