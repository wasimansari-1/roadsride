"use client";

import { useEffect } from "react";
import { X, Trash2, ShoppingBag, Truck } from "lucide-react";
import { useStore } from "./context";
import { Img, QtyStepper } from "./ui";
import { inr } from "@/lib/format";

export default function CartDrawer() {
  const { cartOpen, setCartOpen, lines, subtotal, setQty, removeItem, settings, go } = useStore();

  useEffect(() => {
    if (!cartOpen) return;
    document.body.style.overflow = "hidden";
    const onKey = (e) => e.key === "Escape" && setCartOpen(false);
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", onKey);
    };
  }, [cartOpen, setCartOpen]);

  if (!cartOpen) return null;

  const free = settings.freeShippingAbove;
  const left = free > 0 ? Math.max(0, free - subtotal) : 0;
  const progress = free > 0 ? Math.min(100, Math.round((subtotal / free) * 100)) : 100;

  return (
    <div className="fixed inset-0 z-50" role="dialog" aria-modal="true" aria-label="Shopping cart">
      <div className="absolute inset-0 bg-ink/40" onClick={() => setCartOpen(false)} />
      <aside className="anim-slide absolute inset-y-0 right-0 flex w-full max-w-md flex-col bg-white shadow-2xl">
        <div className="flex h-16 shrink-0 items-center justify-between border-b border-line px-4 sm:px-5">
          <h2 className="text-lg font-bold">Your cart</h2>
          <button type="button" onClick={() => setCartOpen(false)} className="flex h-10 w-10 items-center justify-center rounded-lg hover:bg-ink/5" aria-label="Close cart">
            <X className="h-5 w-5" />
          </button>
        </div>

        {lines.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-4 px-6 text-center">
            <div className="flex h-16 w-16 items-center justify-center rounded-full bg-brand-50">
              <ShoppingBag className="h-7 w-7 text-brand-700" />
            </div>
            <div>
              <p className="font-semibold">Your cart is empty</p>
              <p className="mt-1 text-sm text-muted">Add a few accessories and they will show up here.</p>
            </div>
            <button type="button" className="btn-primary" onClick={() => go("shop")}>
              Browse products
            </button>
          </div>
        ) : (
          <>
            {free > 0 && (
              <div className="border-b border-line bg-brand-50 px-4 py-3 sm:px-5">
                <p className="flex items-center gap-2 text-sm">
                  <Truck className="h-4 w-4 shrink-0" />
                  {left > 0 ? (
                    <span>
                      Add <strong>{inr(left)}</strong> more for free delivery
                    </span>
                  ) : (
                    <span className="font-medium">You get free delivery on this order</span>
                  )}
                </p>
                <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white">
                  <div className="h-full rounded-full bg-brand transition-all" style={{ width: `${progress}%` }} />
                </div>
              </div>
            )}

            <ul className="flex-1 divide-y divide-line overflow-y-auto px-4 sm:px-5">
              {lines.map((l) => (
                <li key={l.key} className="flex gap-3 py-4">
                  <a href={`#/product/${l.slug}`} className="relative h-20 w-20 shrink-0 overflow-hidden rounded-lg border border-line bg-paper">
                    <Img src={l.image} alt={l.name} sizes="80px" />
                  </a>
                  <div className="flex min-w-0 flex-1 flex-col">
                    <div className="flex items-start justify-between gap-2">
                      <a href={`#/product/${l.slug}`} className="line-clamp-2 text-sm leading-snug font-medium hover:underline">
                        {l.name}
                      </a>
                      <button type="button" onClick={() => removeItem(l.key)} className="-mt-1 -mr-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-muted hover:bg-ink/5 hover:text-err" aria-label={`Remove ${l.name}`}>
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                    {l.variant && <p className="mt-0.5 text-xs text-muted">{l.variant}</p>}
                    {l.gifts?.length > 0 && <p className="mt-0.5 text-xs font-medium text-rose-700">+ {l.gifts.length} free {l.gifts.length === 1 ? "gift" : "gifts"}</p>}
                    <div className="mt-auto flex flex-wrap items-center justify-between gap-2 pt-2">
                      <QtyStepper small value={l.qty} max={Math.min(20, l.stock || 20)} onChange={(q) => setQty(l.key, q)} />
                      <span className="text-sm font-semibold">{inr(l.price * l.qty)}</span>
                    </div>
                  </div>
                </li>
              ))}
            </ul>

            <div className="shrink-0 border-t border-line p-4 sm:p-5">
              <div className="mb-1 flex justify-between text-base font-semibold">
                <span>Subtotal</span>
                <span>{inr(subtotal)}</span>
              </div>
              <p className="mb-4 text-xs text-muted">Delivery and coupons are applied at checkout.</p>
              <button type="button" className="btn-primary w-full py-3.5 text-base" onClick={() => go("checkout")}>
                Checkout
              </button>
              <button type="button" className="mt-2 w-full py-2 text-sm font-medium text-muted hover:text-ink" onClick={() => setCartOpen(false)}>
                Continue shopping
              </button>
            </div>
          </>
        )}
      </aside>
    </div>
  );
}
