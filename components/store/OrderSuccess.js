"use client";

import { useCallback, useEffect, useState } from "react";
import { AlertCircle, CheckCircle2, Clock, Copy } from "lucide-react";
import { useStore } from "./context";
import { Img, Spinner } from "./ui";
import { inr } from "@/lib/format";
import { goToPayU } from "@/lib/pay-redirect";
import { needsBooking } from "@/lib/pricing";

export default function OrderSuccess({ orderId }) {
  const { settings, notify } = useStore();
  const [info, setInfo] = useState(null);
  const [live, setLive] = useState(null); // current status from the server
  const [busy, setBusy] = useState("");

  useEffect(() => {
    try {
      setInfo(JSON.parse(sessionStorage.getItem(`rr_order_${orderId}`) || "null"));
    } catch {}
  }, [orderId]);

  const refresh = useCallback(async () => {
    if (!info?.phone) return;
    try {
      const r = await fetch("/api/orders/track", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ orderId, phone: info.phone }) });
      const d = await r.json();
      if (r.ok) setLive(d.orders[0]);
    } catch {}
  }, [info?.phone, orderId]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  // PayU's server confirmation can arrive a few seconds after the customer returns.
  useEffect(() => {
    if (live?.status !== "payment_pending" || live?.paymentStatus === "failed") return;
    const t = setTimeout(refresh, 4000);
    return () => clearTimeout(t);
  }, [live, refresh]);

  async function payAction(action) {
    setBusy(action);
    try {
      const r = await fetch("/api/orders/pay", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ orderId, phone: info.phone, action }) });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error);
      if (d.pay) return goToPayU(d.pay);
      notify("Changed to Cash on Delivery");
      await refresh();
    } catch (e) {
      notify(e.message || "Something went wrong", "err");
    } finally {
      setBusy("");
    }
  }

  const waitingPay = live?.status === "payment_pending";
  const expired = live?.status === "cancelled" && live?.paymentStatus === "failed";
  const canSwitchCod = settings.codEnabled && live?.paymentMethod === "ONLINE" && !needsBooking(live?.items || [], settings);

  const wa = settings.whatsapp
    ? `https://wa.me/${settings.whatsapp}?text=${encodeURIComponent(`Hi, I just placed order ${orderId}. Please confirm.`)}`
    : null;

  return (
    <div className="container-x max-w-2xl py-12 sm:py-16">
      <div className="card p-5 text-center sm:p-10">
        {waitingPay || expired ? (
          <>
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-amber-50">
              {live.paymentStatus === "failed" || expired ? <AlertCircle className="h-9 w-9 text-warn" /> : <Clock className="h-9 w-9 text-warn" />}
            </div>
            <h1 className="mt-5 text-2xl font-bold sm:text-3xl">
              {expired ? "Order expired" : live.paymentStatus === "failed" ? "Payment not completed" : "Checking your payment…"}
            </h1>
            <p className="mt-2 text-muted">
              {expired
                ? "The payment was not completed in time, so this order was cancelled. You can place it again from the shop."
                : live.paymentStatus === "failed"
                  ? "No money was taken for this order yet. You can try again, or choose another option."
                  : "This takes a few seconds. If money was deducted, it will show here automatically."}
            </p>
            {waitingPay && (
              <div className="mx-auto mt-5 flex max-w-sm flex-col gap-2">
                <button type="button" className="btn-primary py-3" disabled={!!busy} onClick={() => payAction("retry")}>
                  {busy === "retry" ? <Spinner /> : `Pay ${inr(live.payNow)} now`}
                </button>
                {canSwitchCod && (
                  <button type="button" className="btn-outline py-3" disabled={!!busy} onClick={() => payAction("cod")}>
                    {busy === "cod" ? <Spinner /> : "Pay on delivery instead"}
                  </button>
                )}
              </div>
            )}
          </>
        ) : (
          <>
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-emerald-50">
              <CheckCircle2 className="h-9 w-9 text-ok" />
            </div>
            <h1 className="mt-5 text-2xl font-bold sm:text-3xl">Thank you{info?.name ? `, ${info.name.split(" ")[0]}` : ""}!</h1>
            <p className="mt-2 text-muted">
              {live?.paymentStatus === "paid"
                ? "Payment received and your order is placed. We will share tracking details once it ships."
                : "Your order is placed. We will call you to confirm it before dispatch."}
            </p>
          </>
        )}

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
        {(live || info) && !waitingPay && !expired && (
          <div className="mx-auto mt-5 max-w-md rounded-xl border border-line bg-paper p-4 text-left text-sm">
            {(() => {
              const o = live || info;
              const sub = o.subtotal ?? o.total;
              const disc = o.discount || 0;
              const prep = o.prepaidDiscount || 0;
              const ship = o.shipping || 0;
              const saved = disc + prep;
              return (
                <dl className="space-y-1.5">
                  <div className="flex justify-between"><dt className="text-muted">Subtotal</dt><dd>{inr(sub)}</dd></div>
                  {disc > 0 && <div className="flex justify-between text-ok"><dt>Coupon discount</dt><dd>− {inr(disc)}</dd></div>}
                  {prep > 0 && <div className="flex justify-between font-medium text-ok"><dt>Online payment discount</dt><dd>− {inr(prep)}</dd></div>}
                  <div className="flex justify-between"><dt className="text-muted">Delivery</dt><dd>{ship > 0 ? inr(ship) : "Free"}</dd></div>
                  <div className="flex justify-between border-t border-line pt-2 text-base font-bold"><dt>Final Total</dt><dd>{inr(o.total)}</dd></div>
                  {saved > 0 && <p className="pt-1 text-xs font-semibold text-ok">Total saved: {inr(saved)}</p>}
                  {live && (
                    <p className="pt-1 text-xs text-muted">
                      {live.paymentStatus === "paid" ? (
                        <>Paid online: <strong className="text-ink">{inr(live.amountPaid)}</strong></>
                      ) : live.paymentStatus === "advance_paid" ? (
                        <>Booking paid {inr(live.amountPaid)} · Pay on delivery: <strong className="text-ink">{inr(live.total - live.amountPaid)}</strong></>
                      ) : (
                        <>Amount to pay on delivery: <strong className="text-ink">{inr(live.total)}</strong></>
                      )}
                    </p>
                  )}
                </dl>
              );
            })()}
          </div>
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
