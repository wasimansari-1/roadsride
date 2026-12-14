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

// Compact list with a picture per pack: used in the bottom sheets on phones.
export function PackList({ product, value, onChange }) {
  const packs = packsOf(product);
  return (
    <ul className="space-y-2" role="radiogroup" aria-label="Packs">
      {packs.map((p) => {
        const on = p.label === value;
        return (
          <li key={p.label}>
            <button
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => onChange(p.label)}
              className={`flex w-full items-start gap-2.5 rounded-xl border-2 p-2.5 text-left transition-colors ${on ? "border-ink bg-brand-50" : "border-line bg-white hover:border-ink/30"}`}
            >
              <span className={`mt-4 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border-2 ${on ? "border-ink bg-ink" : "border-line"}`}>
                {on && <span className="h-1.5 w-1.5 rounded-full bg-brand" />}
              </span>
              <span className="relative h-12 w-12 shrink-0 overflow-hidden rounded-lg border border-line bg-white">
                <Img src={p.image || product.images?.[0]} alt="" sizes="48px" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
                  <span className="text-sm leading-snug font-semibold">{p.label}</span>
                  {p.badge && (
                    <span className={`rounded-full px-1.5 py-px text-[10px] font-bold uppercase ${BADGE_TONES[p.badgeTone] || BADGE_TONES.yellow}`}>{p.badge}</span>
                  )}
                </span>
                {p.items?.[0] && <span className="mt-0.5 block text-xs text-muted">{p.items.join(" · ")}</span>}
                {p.gifts?.length > 0 && (
                  <span className="mt-1 flex flex-wrap gap-1">
                    {p.gifts.map((g) => (
                      <span key={g} className="inline-flex items-center gap-1 rounded bg-rose-50 px-1.5 py-0.5 text-[11px] font-semibold text-rose-700">
                        <Gift className="h-3 w-3 shrink-0" /> FREE: {g}
                      </span>
                    ))}
                  </span>
                )}
              </span>
              <span className="shrink-0 text-right">
                <span className="block text-sm font-bold text-brand-700">{inr(p.price)}</span>
                {p.mrp > p.price && <span className="block text-xs text-muted line-through">{inr(p.mrp)}</span>}
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}

function Sheet({ label, onClose, children }) {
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
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-label={label}>
      <button type="button" className="anim-fade absolute inset-0 bg-ink/50" onClick={onClose} aria-label="Close" />
      <div className="relative flex max-h-[90vh] w-full flex-col rounded-t-2xl bg-paper shadow-2xl sm:max-w-lg sm:rounded-2xl">{children}</div>
    </div>
  );
}

function SheetHead({ title, onClose }) {
  return (
    <div className="flex items-center justify-between gap-3 border-b border-line px-4 py-3">
      <p className="min-w-0 font-semibold">{title}</p>
      <button type="button" onClick={onClose} className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg hover:bg-line/60" aria-label="Close">
        <X className="h-5 w-5" />
      </button>
    </div>
  );
}

// Product page on phones: the sticky bar's pack "dropdown" opens this sheet.
export function PackSheet({ product, value, onChange, onClose }) {
  return (
    <Sheet label="Select your pack" onClose={onClose}>
      <SheetHead title="Select your pack" onClose={onClose} />
      <div className="overflow-y-auto p-3">
        <PackList
          product={product}
          value={value}
          onChange={(l) => {
            onChange(l);
            onClose();
          }}
        />
      </div>
    </Sheet>
  );
}

// Pop-up used from product cards: pick a pack without leaving the page.
export default function PackPicker({ product, onClose }) {
  const { addToCart, go, settings } = useStore();
  const [pack, setPack] = useState(defaultPackLabel(product));
  const sel = findPack(product, pack);

  return (
    <Sheet label={`Choose a pack for ${product.name}`} onClose={onClose}>
        <SheetHead title="Select your pack" onClose={onClose} />
        <div className="overflow-y-auto p-3">
          <p className="mb-2.5 line-clamp-2 px-1 text-sm text-muted">{product.name}</p>
          <PackList product={product} value={pack} onChange={setPack} />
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
    </Sheet>
  );
}
