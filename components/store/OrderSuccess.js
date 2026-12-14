"use client";

import { useEffect, useState } from "react";
import { CheckCircle2, Copy } from "lucide-react";
import { useStore } from "./context";
import { Img } from "./ui";
import { inr } from "@/lib/format";

export default function OrderSuccess({ orderId }) {
  const { settings, notify } = useStore();
  const [info, setInfo] = useState(null);

  useEffect(() => {
    try {
      setInfo(JSON.parse(sessionStorage.getItem(`rr_order_${orderId}`) || "null"));
    } catch {}
  }, [orderId]);

  const wa = settings.whatsapp
    ? `https://wa.me/${settings.whatsapp}?text=${encodeURIComponent(`Hi, I just placed order ${orderId}. Please confirm.`)}`
    : null;

  return (
    <div className="container-x max-w-2xl py-12 sm:py-16">
      <div className="card p-5 text-center sm:p-10">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-emerald-50">
          <CheckCircle2 className="h-9 w-9 text-ok" />
        </div>
        <h1 className="mt-5 text-2xl font-bold sm:text-3xl">Thank you{info?.name ? `, ${info.name.split(" ")[0]}` : ""}!</h1>
        <p className="mt-2 text-muted">Your order is placed. We will call you to confirm it before dispatch.</p>

        <div className="mx-auto mt-6 flex max-w-xs items-center justify-between gap-2 rounded-lg border border-dashed border-ink/30 bg-brand-50 px-4 py-3">
          <div className="min-w-0 text-left">
            <p className="text-xs text-muted">Order ID</p>
            <p className="truncate font-mono text-base font-bold sm:text-lg">{orderId}</p>
          </div>
          <button
            type="button"
            onClick={() => {
              navigator.clipboard?.writeText(orderId);
              notify("Order ID copied");
            }}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md hover:bg-white"
            aria-label="Copy order ID"
          >
            <Copy className="h-4 w-4" />
          </button>
        </div>

        {info?.items?.length > 0 && (
          <ul className="mt-6 divide-y divide-line border-y border-line text-left">
            {info.items.map((it, i) => (
              <li key={i} className="flex items-center gap-3 py-3">
                <div className="relative h-12 w-12 shrink-0 overflow-hidden rounded-md bg-paper">
                  <Img src={it.image} alt="" sizes="48px" />
                </div>
                <p className="min-w-0 flex-1 text-sm">
                  <span className="line-clamp-2 font-medium">{it.name}</span>
                  {it.variant && <span className="block text-xs text-muted">{it.variant}</span>}
                  {it.gifts?.length > 0 && <span className="block text-xs text-rose-700">+ Free: {it.gifts.join(", ")}</span>}
                </p>
                <span className="text-sm text-muted">× {it.qty}</span>
              </li>
            ))}
          </ul>
        )}
        {info?.total !== undefined && (
          <p className="mt-4 text-base">
            Amount to pay on delivery: <strong>{inr(info.total)}</strong>
          </p>
        )}

        <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
          <a href="#/track" className="btn-primary">
            Track order
          </a>
          {wa && (
            <a href={wa} target="_blank" rel="noopener noreferrer" className="btn-outline">
              Confirm on WhatsApp
            </a>
          )}
          <a href="#/shop" className="btn-ghost">
            Continue shopping
          </a>
        </div>
      </div>
    </div>
  );
}
