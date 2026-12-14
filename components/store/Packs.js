"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Gift, X } from "lucide-react";
import { useStore } from "./context";
import { Img } from "./ui";
import { inr, off } from "@/lib/format";
import { BADGE_TONES, packsOf, defaultPackLabel, findPack } from "@/lib/packs";

// One boxed "bundle selector": a header, then slim rows. Only the chosen pack opens up to
// show everything inside it, so the whole list stays short on every screen size.
export function PackSelector({ product, value, onChange }) {
  const packs = packsOf(product);
  const box = useAttention(packs.length > 0);
  if (!packs.length) return null;
  const best = Math.max(...packs.map((p) => off(p.price, p.mrp)));
  return (
    <fieldset
      ref={box.ref}
      className={`min-w-0 overflow-hidden rounded-2xl border-2 border-brand bg-white shadow-[0_14px_36px_-14px_rgba(179,138,0,0.55)] ${box.on ? "rr-attn" : ""}`}
    >
      <legend className="sr-only">{product.offerHeading || "Choose your pack"}</legend>
      <div className="flex items-start justify-between gap-3 bg-brand px-3.5 py-2.5 text-ink sm:px-4" aria-hidden="true">
        <div className="min-w-0">
          <p className="flex items-center gap-2 text-[15px] leading-snug font-bold sm:text-base">
            <Gift className="h-4 w-4 shrink-0" />
            {product.offerHeading || "Choose your pack"}
          </p>
          <p className="mt-0.5 text-xs leading-snug text-ink/75">Pick the pack that fits your budget – bigger packs save more</p>
        </div>
        {best > 0 && <span className="shrink-0 rounded-full bg-ink px-2 py-0.5 text-[11px] leading-5 font-bold whitespace-nowrap text-brand">Save up to {best}%</span>}
      </div>
      <div role="radiogroup" className="divide-y divide-line">
        {packs.map((p) => {
          const on = p.label === value;
          const pct = off(p.price, p.mrp);
          const gifts = p.gifts?.length || 0;
          return (
            <label
              key={p.label}
              className={`relative block cursor-pointer px-3.5 py-3 transition-colors sm:px-4 ${on ? "bg-brand-50/70" : "hover:bg-paper"}`}
            >
              {on && <span className="absolute inset-y-0 left-0 w-1 bg-ink" aria-hidden="true" />}
              <input type="radio" name={`pack-${product.slug}`} className="sr-only" checked={on} onChange={() => onChange(p.label)} />
              <span className="flex items-start gap-3">
                <span className={`mt-0.5 flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-full border-2 ${on ? "border-ink bg-ink" : "border-ink/25 bg-white"}`}>
                  {on && <span className="h-1.5 w-1.5 rounded-full bg-brand" />}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-start justify-between gap-3">
                    <span className="min-w-0">
                      <span className="text-sm leading-snug font-semibold sm:text-[15px]">{p.label}</span>
                      {p.badge && (
                        <span className={`ml-1.5 inline-block translate-y-[-1px] rounded-full px-1.5 py-px align-middle text-[10px] leading-4 font-bold tracking-wide uppercase ${BADGE_TONES[p.badgeTone] || BADGE_TONES.yellow}`}>
                          {p.badge}
                        </span>
                      )}
                    </span>
                    <span className="flex shrink-0 flex-col items-end leading-tight sm:flex-row-reverse sm:items-baseline sm:gap-2">
                      <span className="text-base font-bold sm:text-lg">{inr(p.price)}</span>
                      {p.mrp > p.price && <span className="text-xs text-muted line-through">{inr(p.mrp)}</span>}
                    </span>
                  </span>
                  <span className="-mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs sm:mt-0.5">
                    {pct > 0 && <span className="font-semibold text-ok">Save {inr(p.mrp - p.price)} ({pct}% off)</span>}
                    {!on && gifts > 0 && (
                      <span className="inline-flex items-center gap-1 font-medium text-rose-700">
                        <Gift className="h-3 w-3" /> +{gifts} free {gifts === 1 ? "gift" : "gifts"}
                      </span>
                    )}
                  </span>
                  {on && (p.items?.length > 0 || gifts > 0) && (
                    <span className="mt-2 grid gap-1 text-[13px]">
                      {p.items?.map((t) => (
                        <span key={t} className="flex gap-1.5 text-ink-2">
                          <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-ok" strokeWidth={3} />
                          <span className="min-w-0 break-words">{t}</span>
                        </span>
                      ))}
                      {p.gifts?.map((t) => (
                        <span key={t} className="flex gap-1.5 text-ink-2">
                          <Gift className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-600" />
                          <span className="min-w-0 break-words">
                            <b className="font-semibold text-rose-700">Free:</b> {t}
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

// True once the element is mostly on screen for the first time (drives the one-off glow).
function useAttention(active) {
  const ref = useRef(null);
  const [on, setOn] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!active || !el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) {
          setOn(true);
          io.disconnect();
        }
      },
      { threshold: 0.4 }
    );
    io.observe(el);
    return () => io.disconnect();
  }, [active]);
  return { ref, on };
}
