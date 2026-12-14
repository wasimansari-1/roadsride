"use client";

import { useState } from "react";
import { BadgePercent, Check, Copy } from "lucide-react";
import { useStore } from "./context";
import { couponText } from "@/lib/pricing";

export const COUPON_KEY = "rr_coupon";

// Offers that can apply to at least one of these product slugs.
export function offersFor(offers, slugs) {
  return (offers || []).filter((o) => !o.products?.length || o.products.some((s) => slugs.includes(s)));
}

export function rememberCoupon(code) {
  try {
    localStorage.setItem(COUPON_KEY, code);
  } catch {}
}

// "Offers" box on the product page. "Apply" saves the code so checkout applies it automatically.
export function OffersBox({ product }) {
  const { offers, notify } = useStore();
  const [picked, setPicked] = useState("");
  const list = offersFor(offers, [product.slug]);
  if (!list.length) return null;

  function apply(code) {
    rememberCoupon(code);
    setPicked(code);
    navigator.clipboard?.writeText(code).catch(() => {});
    notify(`${code} will be applied at checkout`);
  }

  return (
    <div className="mt-6 rounded-xl border border-dashed border-brand-700/40 bg-brand-50 p-3.5 sm:p-4">
      <p className="flex items-center gap-2 text-sm font-semibold">
        <BadgePercent className="h-4 w-4 text-brand-700" /> Offers for you
      </p>
      <ul className="mt-2.5 space-y-2">
        {list.map((o) => (
          <li key={o.code} className="flex items-center gap-3 rounded-lg bg-white px-3 py-2.5">
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold break-words">{o.description || couponText(o)}</p>
              <p className="mt-0.5 text-xs text-muted">
                Use code <span className="font-mono font-bold text-ink">{o.code}</span>
                {o.description ? ` · ${couponText(o)}` : ""}
              </p>
            </div>
            <button type="button" onClick={() => apply(o.code)} className={`btn shrink-0 px-3 py-2 text-xs ${picked === o.code ? "bg-ok text-white" : "btn-outline"}`}>
              {picked === o.code ? <><Check className="h-3.5 w-3.5" /> Saved</> : <><Copy className="h-3.5 w-3.5" /> Apply</>}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
