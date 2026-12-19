"use client";

import { useEffect, useState } from "react";
import { useStore } from "./context";
import { Check, Package, Truck, Home as HomeIcon, ClipboardCheck, XCircle } from "lucide-react";
import { PageHead, Spinner, Img } from "./ui";
import { inr, fmtDate, STATUS_LABEL, STATUS_STYLE, PAY_METHOD_LABEL } from "@/lib/format";

const STEPS = [
  { key: "pending", label: "Placed", icon: ClipboardCheck },
  { key: "confirmed", label: "Confirmed", icon: Package },
  { key: "shipped", label: "Shipped", icon: Truck },
  { key: "delivered", label: "Delivered", icon: HomeIcon },
];

export default function Track() {
  const [orderId, setOrderId] = useState("");
  const [phone, setPhone] = useState("");
  const { customer } = useStore();
  // A logged-in customer's number is filled in for them.
  useEffect(() => {
    if (customer?.phone) setPhone((p) => p || customer.phone);
  }, [customer?.phone]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [orders, setOrders] = useState(null);

  async function submit(e) {
    e.preventDefault();
    setError("");
    setOrders(null);
    if (!/^\d{10}$/.test(phone)) {
      setError("Enter the 10-digit mobile number used for the order");
      return;
    }
    setLoading(true);
    try {
      const r = await fetch("/api/orders/track", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderId: orderId.trim(), phone }),
      });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error);
      setOrders(d.orders);
    } catch (err) {
      setError(err.message || "Could not find the order");
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      <PageHead title="Track your order" subtitle="Enter your mobile number. Add the order ID to see one order, or leave it empty to see all recent orders." crumbs={[{ label: "Track order" }]} />
      <div className="container-x max-w-3xl pt-8">
        <form onSubmit={submit} className="card grid gap-4 p-4 sm:grid-cols-[1fr_1fr_auto] sm:items-end sm:p-6">
          <div className="min-w-0">
            <label htmlFor="t-phone" className="label">Mobile number</label>
            <input id="t-phone" inputMode="numeric" value={phone} onChange={(e) => setPhone(e.target.value.replace(/\D/g, "").slice(0, 10))} className="input" placeholder="10-digit number" />
          </div>
          <div className="min-w-0">
            <label htmlFor="t-id" className="label">Order ID (optional)</label>
            <input id="t-id" value={orderId} onChange={(e) => setOrderId(e.target.value.toUpperCase())} className="input uppercase" placeholder="e.g. RR2612141234AB" />
          </div>
          <button type="submit" className="btn-primary" disabled={loading}>
            {loading ? <Spinner /> : "Track"}
          </button>
        </form>

        {error && <p className="mt-4 rounded-lg bg-rose-50 px-4 py-3 text-sm text-err">{error}</p>}

        <div className="mt-6 space-y-5">
          {orders?.map((o) => (
            <OrderCard key={o.orderId} order={o} />
          ))}
        </div>
      </div>
    </>
  );
}

function OrderCard({ order }) {
  const stopped = order.status === "cancelled" || order.status === "returned";
  const idx = STEPS.findIndex((s) => s.key === order.status);

  return (
    <article className="card overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line bg-paper px-4 py-3 sm:px-6">
        <div className="min-w-0">
          <p className="font-mono text-sm font-bold break-all">{order.orderId}</p>
          <p className="text-xs text-muted">Placed {fmtDate(order.createdAt, true)}</p>
        </div>
        <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ${STATUS_STYLE[order.status]}`}>{STATUS_LABEL[order.status]}</span>
      </div>

      <div className="p-4 sm:p-6">
        {stopped ? (
          <p className="flex items-center gap-2 text-sm text-err">
            <XCircle className="h-4 w-4" /> This order was {order.status}.
          </p>
        ) : (
          <ol className="grid grid-cols-4 gap-1">
            {STEPS.map((s, i) => {
              const done = i <= idx;
              const Icon = done ? Check : s.icon;
              return (
                <li key={s.key} className="relative flex flex-col items-center text-center">
                  {i > 0 && <span className={`absolute top-4 right-1/2 h-0.5 w-full ${i <= idx ? "bg-ink" : "bg-line"}`} aria-hidden="true" />}
                  <span className={`relative z-10 flex h-8 w-8 items-center justify-center rounded-full ${done ? "bg-ink text-white" : "border-2 border-line bg-white text-muted"}`}>
                    <Icon className="h-4 w-4" />
                  </span>
                  <span className={`mt-2 text-[11px] font-medium xs:text-xs ${done ? "text-ink" : "text-muted"}`}>{s.label}</span>
                </li>
              );
            })}
          </ol>
        )}

        {(order.courier || order.trackingNumber) && (
          <p className="mt-5 rounded-lg bg-brand-50 px-3 py-2.5 text-sm">
            Shipped with <strong>{order.courier || "courier"}</strong>
            {order.trackingNumber && (
              <>
                {" "}· Tracking no. <strong className="break-all">{order.trackingNumber}</strong>
              </>
            )}
          </p>
        )}

        <ul className="mt-5 divide-y divide-line border-t border-line">
          {order.items.map((it, i) => (
            <li key={i} className="flex items-center gap-3 py-3">
              <div className="relative h-12 w-12 shrink-0 overflow-hidden rounded-md bg-paper">
                <Img src={it.image} alt="" sizes="48px" />
              </div>
              <p className="min-w-0 flex-1 text-sm">
                <span className="line-clamp-2">{it.name}</span>
                {it.variant && <span className="text-xs text-muted">{it.variant}</span>}
              </p>
              <span className="shrink-0 text-sm text-muted">
                {it.qty} × {inr(it.price)}
              </span>
            </li>
          ))}
        </ul>
        <dl className="space-y-1.5 border-t border-line pt-3 text-sm">
          {order.subtotal !== undefined && <div className="flex justify-between"><dt className="text-muted">Subtotal</dt><dd>{inr(order.subtotal)}</dd></div>}
          {order.discount > 0 && <div className="flex justify-between text-ok"><dt>Coupon discount</dt><dd>− {inr(order.discount)}</dd></div>}
          {order.prepaidDiscount > 0 && <div className="flex justify-between font-medium text-ok"><dt>Online payment discount</dt><dd>− {inr(order.prepaidDiscount)}</dd></div>}
          {order.shipping !== undefined && <div className="flex justify-between"><dt className="text-muted">Delivery</dt><dd>{order.shipping > 0 ? inr(order.shipping) : "Free"}</dd></div>}
          <div className="flex justify-between border-t border-line pt-2 text-base font-bold">
            <dt>Final Total ({PAY_METHOD_LABEL[order.paymentMethod] || order.paymentMethod})</dt>
            <dd>{inr(order.total)}</dd>
          </div>
          {(order.discount || 0) + (order.prepaidDiscount || 0) > 0 && (
            <p className="text-right text-xs font-semibold text-ok">
              Saved {inr((order.discount || 0) + (order.prepaidDiscount || 0))}
            </p>
          )}
        </dl>
        {order.amountPaid > 0 && (
          <p className="mt-1 text-right text-xs text-muted">
            Paid online {inr(order.amountPaid)}
            {order.amountPaid < order.total && ` · Pay ${inr(order.total - order.amountPaid)} on delivery`}
          </p>
        )}
      </div>
    </article>
  );
}
