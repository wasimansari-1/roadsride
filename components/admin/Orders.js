"use client";

import { useCallback, useEffect, useState } from "react";
import { Search, Download, Phone, MessageCircle, Printer, Trash2, ChevronLeft, ChevronRight, Calendar, RotateCcw } from "lucide-react";
import { useStore } from "../store/context";
import { api, downloadCsv } from "./api";
import { AdminHead, Loading, ErrorBox, StatusBadge, Empty, Modal } from "./shared";
import { Img, Spinner } from "../store/ui";
import { inr, fmtDate, STATUS_LABEL, PAY_METHOD_LABEL, PAY_STATUS_LABEL } from "@/lib/format";

const ORDER_STATUSES = ["pending", "confirmed", "shipped", "delivered", "cancelled", "returned", "payment_pending"];

const STATUS_TABS = [
  { key: "", label: "All", active: "border-ink bg-ink text-white shadow-xs", idle: "border-slate-200 bg-slate-50 text-slate-800 hover:border-slate-400" },
  { key: "pending", label: "Order placed", active: "border-amber-500 bg-amber-500 text-white shadow-xs", idle: "border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100" },
  { key: "confirmed", label: "Confirmed", active: "border-sky-600 bg-sky-600 text-white shadow-xs", idle: "border-sky-200 bg-sky-50 text-sky-800 hover:bg-sky-100" },
  { key: "shipped", label: "Shipped", active: "border-indigo-600 bg-indigo-600 text-white shadow-xs", idle: "border-indigo-200 bg-indigo-50 text-indigo-800 hover:bg-indigo-100" },
  { key: "delivered", label: "Delivered", active: "border-emerald-600 bg-emerald-600 text-white shadow-xs", idle: "border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100" },
  { key: "cancelled", label: "Cancelled", active: "border-rose-600 bg-rose-600 text-white shadow-xs", idle: "border-rose-200 bg-rose-50 text-rose-800 hover:bg-rose-100" },
  { key: "returned", label: "Returned", active: "border-orange-600 bg-orange-600 text-white shadow-xs", idle: "border-orange-200 bg-orange-50 text-orange-800 hover:bg-orange-100" },
  { key: "payment_pending", label: "Awaiting payment", active: "border-violet-600 bg-violet-600 text-white shadow-xs", idle: "border-violet-200 bg-violet-50 text-violet-800 hover:bg-violet-100" },
  { key: "deleted", label: "Deleted", active: "border-red-700 bg-red-700 text-white shadow-xs", idle: "border-red-200 bg-red-50 text-red-800 hover:bg-red-100" },
];

const DATE_PRESETS = [
  { key: "today", label: "Today" },
  { key: "yesterday", label: "Yesterday" },
  { key: "last_7", label: "Last 7 Days" },
  { key: "last_30", label: "Last 30 Days" },
  { key: "this_month", label: "This Month" },
  { key: "last_6_months", label: "Last 6 Months" },
  { key: "this_year", label: "This Year" },
  { key: "last_year", label: "Last Year" },
  { key: "all", label: "All Time" },
];

const PAY_TONE = { paid: "text-ok", advance_paid: "text-sky-700", failed: "text-err", refunded: "text-muted", pending: "text-muted" };

export default function Orders() {
  const { route, notify } = useStore();
  const [status, setStatus] = useState(route.query.status || "");
  const [date, setDate] = useState(route.query.date || "all");
  const [q, setQ] = useState("");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [openId, setOpenId] = useState(route.query.open || "");
  const [exporting, setExporting] = useState(false);

  const load = useCallback(() => {
    setError("");
    const params = new URLSearchParams({ page: String(page), date });
    if (status) params.set("status", status);
    if (query) params.set("q", query);
    api(`orders?${params}`)
      .then(setData)
      .catch((e) => setError(e.message));
  }, [page, status, date, query]);

  useEffect(load, [load]);

  // Debounce search box.
  useEffect(() => {
    const t = setTimeout(() => {
      setPage(1);
      setQuery(q.trim());
    }, 350);
    return () => clearTimeout(t);
  }, [q]);

  const open = data?.orders.find((o) => o._id === openId);

  function onUpdated(order) {
    setData((d) => ({ ...d, orders: d.orders.map((o) => (o._id === order._id ? order : o)) }));
  }

  async function exportCsv() {
    setExporting(true);
    try {
      const rows = [["Order ID", "Date", "Status", "Name", "Phone", "Email", "Address", "City", "State", "Pincode", "Items", "Subtotal", "Discount", "Shipping", "Total", "Payment", "Courier", "Tracking"]];
      let p = 1;
      let pages = 1;
      do {
        const params = new URLSearchParams({ page: String(p), date });
        if (status) params.set("status", status);
        if (query) params.set("q", query);
        const d = await api(`orders?${params}`);
        pages = d.pages;
        for (const o of d.orders) {
          const c = o.customer || {};
          rows.push([
            o.orderId, fmtDate(o.createdAt, true), o.status, c.name, c.phone, c.email, [c.address, c.landmark].filter(Boolean).join(", "), c.city, c.state, c.pincode,
            o.items.map((i) => `${i.name}${i.variant ? ` (${i.variant})` : ""} x${i.qty}`).join("; "),
            o.subtotal, o.discount, o.shipping, o.total, `${o.paymentMethod} / ${o.paymentStatus}`, o.courier, o.trackingNumber,
          ]);
        }
        p++;
      } while (p <= pages && p <= 50);
      downloadCsv(`roadsride-orders-${new Date().toISOString().slice(0, 10)}.csv`, rows);
    } catch (e) {
      notify(e.message, "err");
    } finally {
      setExporting(false);
    }
  }

  const activeDateLabel = DATE_PRESETS.find((d) => d.key === date)?.label || "All Time";
  const activeStatusLabel = status === "deleted" ? "deleted" : status ? STATUS_LABEL[status].toLowerCase() : "";

  return (
    <>
      <AdminHead
        title="Orders"
        subtitle={
          data
            ? `${data.total} ${activeStatusLabel} orders · ${activeDateLabel} · Total ${inr(data.totalAmount || 0)}`
            : " "
        }
        actions={
          <button type="button" className="btn-outline py-2" onClick={exportCsv} disabled={exporting}>
            {exporting ? <Spinner /> : <Download className="h-4 w-4" />} Export CSV
          </button>
        }
      />

      <div className="card mb-4 space-y-3 bg-gradient-to-br from-white via-paper to-brand-50/40 p-3.5 sm:p-4">
        {/* Date filter */}
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="mr-1 inline-flex items-center gap-1.5 text-xs font-semibold tracking-wide text-indigo-700 uppercase">
            <Calendar className="h-3.5 w-3.5" /> Date
          </span>
          {DATE_PRESETS.map((d) => {
            const on = date === d.key;
            return (
              <button
                key={d.key}
                type="button"
                onClick={() => {
                  setDate(d.key);
                  setPage(1);
                }}
                className={`rounded-full border px-3 py-1 text-xs font-semibold transition-all ${
                  on
                    ? "border-indigo-600 bg-gradient-to-r from-indigo-600 to-violet-600 text-white shadow-xs"
                    : "border-indigo-200/80 bg-white text-indigo-900/80 hover:border-indigo-400 hover:bg-indigo-50"
                }`}
              >
                {d.label}
              </button>
            );
          })}
        </div>

        {/* Status tabs */}
        <div className="no-scrollbar -mx-1 flex gap-1.5 overflow-x-auto px-1 pt-1">
          {STATUS_TABS.map((t) => {
            const on = status === t.key;
            const count = t.key ? data?.counts?.[t.key] || 0 : data?.counts?.all ?? null;
            return (
              <button
                key={t.key || "all"}
                type="button"
                onClick={() => {
                  setStatus(t.key);
                  setPage(1);
                }}
                className={`flex shrink-0 items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold whitespace-nowrap transition-all sm:text-sm ${
                  on ? t.active : t.idle
                }`}
              >
                {t.label}
                {count !== null && count !== undefined && (
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[11px] leading-none font-bold ${
                      on ? "bg-white/25 text-white" : "bg-white/90 text-ink shadow-2xs"
                    }`}
                  >
                    {count}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Search */}
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by order ID, name, phone or city" className="input pl-9" />
        </div>
      </div>

      {error ? (
        <ErrorBox error={error} onRetry={load} />
      ) : !data ? (
        <Loading />
      ) : data.orders.length === 0 ? (
        <Empty>No orders found.</Empty>
      ) : (
        <>
          {/* Table on desktop */}
          <div className="card hidden overflow-x-auto md:block">
            <table className="w-full text-sm">
              <thead className="border-b border-line bg-paper text-left text-xs text-muted">
                <tr>
                  <th className="px-4 py-3 font-medium">Order</th>
                  <th className="px-4 py-3 font-medium">Customer</th>
                  <th className="px-4 py-3 font-medium">Items</th>
                  <th className="px-4 py-3 text-right font-medium">Total</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {data.orders.map((o) => (
                  <tr key={o._id} onClick={() => setOpenId(o._id)} className="cursor-pointer hover:bg-paper">
                    <td className="px-4 py-3">
                      <p className="font-mono text-xs font-semibold">{o.orderId}</p>
                      <p className="text-xs text-muted">{fmtDate(o.createdAt, true)}</p>
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-medium">{o.customer?.name}</p>
                      <p className="text-xs text-muted">
                        {o.customer?.phone} · {o.customer?.city}
                      </p>
                    </td>
                    <td className="max-w-[260px] px-4 py-3">
                      <p className="truncate">{o.items.map((i) => `${i.name} ×${i.qty}`).join(", ")}</p>
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums">
                      <p className="font-semibold">{inr(o.total)}</p>
                      <p className={`text-[11px] ${PAY_TONE[o.paymentStatus] || "text-muted"}`}>
                        {o.paymentMethod === "ONLINE" ? "Online" : o.paymentMethod === "COD_ADVANCE" ? "COD Booking" : "COD"} · {PAY_STATUS_LABEL[o.paymentStatus] || o.paymentStatus}
                      </p>
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={o.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Cards on phones */}
          <ul className="space-y-2 md:hidden">
            {data.orders.map((o) => (
              <li key={o._id}>
                <button type="button" onClick={() => setOpenId(o._id)} className="card block w-full p-3.5 text-left">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate font-medium">{o.customer?.name}</p>
                      <p className="truncate font-mono text-xs text-muted">{o.orderId}</p>
                    </div>
                    <StatusBadge status={o.status} />
                  </div>
                  <p className="mt-2 line-clamp-1 text-sm text-ink-2">{o.items.map((i) => `${i.name} ×${i.qty}`).join(", ")}</p>
                  <div className="mt-2 flex items-center justify-between text-sm">
                    <span className="text-xs text-muted">
                      {fmtDate(o.createdAt)} · {o.customer?.city}
                    </span>
                    <span className="font-semibold">{inr(o.total)}</span>
                  </div>
                </button>
              </li>
            ))}
          </ul>

          {data.pages > 1 && (
            <div className="mt-4 flex items-center justify-between gap-2">
              <button type="button" className="btn-outline py-2" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
                <ChevronLeft className="h-4 w-4" /> Prev
              </button>
              <span className="text-sm text-muted">
                Page {data.page} of {data.pages}
              </span>
              <button type="button" className="btn-outline py-2" disabled={page >= data.pages} onClick={() => setPage((p) => p + 1)}>
                Next <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          )}
        </>
      )}

      {open && (
        <OrderDetail
          key={open._id + open.updatedAt}
          order={open}
          onClose={() => setOpenId("")}
          onUpdated={onUpdated}
          onDeleted={() => {
            setOpenId("");
            load();
            window.dispatchEvent(new Event("rr-admin-counts"));
          }}
        />
      )}
    </>
  );
}

function OrderDetail({ order, onClose, onUpdated, onDeleted }) {
  const { notify, settings } = useStore();
  const [status, setStatus] = useState(order.status);
  const [courier, setCourier] = useState(order.courier || "");
  const [tracking, setTracking] = useState(order.trackingNumber || "");
  const [adminNote, setAdminNote] = useState(order.adminNote || "");
  const [saving, setSaving] = useState(false);
  const c = order.customer || {};

  async function save() {
    setSaving(true);
    try {
      const d = await api(`orders/${order._id}`, { method: "PATCH", body: { status, courier, trackingNumber: tracking, adminNote } });
      onUpdated(d.order);
      notify("Order updated");
    } catch (e) {
      notify(e.message, "err");
    } finally {
      setSaving(false);
    }
  }

  async function remove() {
    const permanent = !!order.deleted;
    const msg = permanent
      ? `Permanently delete order ${order.orderId}? This cannot be undone.`
      : `Move order ${order.orderId} to Deleted? You can view or restore it from the Deleted tab.`;
    if (!confirm(msg)) return;
    try {
      await api(`orders/${order._id}${permanent ? "?permanent=1" : ""}`, { method: "DELETE" });
      notify(permanent ? "Order permanently deleted" : "Order moved to Deleted");
      onDeleted();
    } catch (e) {
      notify(e.message, "err");
    }
  }

  async function restore() {
    try {
      await api(`orders/${order._id}`, { method: "PATCH", body: { restore: true } });
      notify("Order restored");
      onDeleted();
    } catch (e) {
      notify(e.message, "err");
    }
  }

  const waMsg = encodeURIComponent(
    `Hi ${c.name}, this is RoadsRide. Your order ${order.orderId} of ${inr(order.total)} is ${STATUS_LABEL[order.status].toLowerCase()}.` +
      (order.trackingNumber ? ` Tracking: ${order.courier} ${order.trackingNumber}.` : "")
  );

  return (
    <Modal title={`Order ${order.orderId}`} onClose={onClose} wide>
      <div className="flex flex-wrap items-center gap-2">
        <StatusBadge status={order.status} />
        {order.deleted && <span className="inline-flex items-center rounded-full bg-red-100 px-2 py-0.5 text-xs font-semibold text-red-800">Deleted</span>}
        <span className="text-sm text-muted">{fmtDate(order.createdAt, true)}</span>
        <span className="text-sm text-muted">
          · {PAY_METHOD_LABEL[order.paymentMethod] || order.paymentMethod} ·{" "}
          <b className={PAY_TONE[order.paymentStatus]}>{PAY_STATUS_LABEL[order.paymentStatus] || order.paymentStatus}</b>
        </span>
      </div>
      {order.payment?.txnid && (
        <div className="mt-3 rounded-lg border border-line bg-paper px-3 py-2 text-xs text-ink-2">
          <p className="font-semibold text-ink">PayU payment</p>
          <p className="mt-0.5 break-all">
            Txn {order.payment.txnid}
            {order.payment.mihpayid && ` · PayU ID ${order.payment.mihpayid}`}
            {order.payment.mode && ` · ${order.payment.mode}`}
            {order.payment.bankRef && ` · Bank ref ${order.payment.bankRef}`}
          </p>
          {order.payment.error && <p className="mt-0.5 text-err">{order.payment.error}</p>}
        </div>
      )}

      <div className="mt-5 grid gap-4 sm:grid-cols-2">
        <div className="min-w-0 rounded-xl border border-line p-4">
          <p className="mb-2 text-xs font-semibold text-muted uppercase">Customer</p>
          <p className="font-semibold">{c.name}</p>
          <p className="text-sm">+91 {c.phone}</p>
          {c.email && <p className="text-sm break-all">{c.email}</p>}
          <div className="mt-3 flex flex-wrap gap-2">
            <a href={`tel:+91${c.phone}`} className="btn-outline px-3 py-1.5 text-xs">
              <Phone className="h-3.5 w-3.5" /> Call
            </a>
            <a href={`https://wa.me/91${c.phone}?text=${waMsg}`} target="_blank" rel="noopener noreferrer" className="btn-outline px-3 py-1.5 text-xs">
              <MessageCircle className="h-3.5 w-3.5" /> WhatsApp
            </a>
          </div>
        </div>
        <div className="min-w-0 rounded-xl border border-line p-4">
          <p className="mb-2 text-xs font-semibold text-muted uppercase">Ship to</p>
          <p className="text-sm leading-relaxed">
            {c.address}
            {c.landmark && (
              <>
                <br />
                Near {c.landmark}
              </>
            )}
            <br />
            {c.city}, {c.state} – {c.pincode}
          </p>
          {order.note && <p className="mt-2 rounded-md bg-brand-50 px-2 py-1.5 text-sm">Note: {order.note}</p>}
        </div>
      </div>

      <ul className="mt-5 divide-y divide-line rounded-xl border border-line">
        {order.items.map((it, i) => (
          <li key={i} className="flex items-center gap-3 p-3">
            <div className="relative h-12 w-12 shrink-0 overflow-hidden rounded-md bg-paper">
              <Img src={it.image} alt="" sizes="48px" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="line-clamp-2 text-sm">{it.name}</p>
              <p className="text-xs text-muted">
                {it.variant && `${it.variant} · `}
                {it.sku}
              </p>
              {(it.includes?.length > 0 || it.gifts?.length > 0) && (
                <ul className="mt-1 space-y-0.5 text-xs">
                  {it.includes?.map((t) => <li key={t} className="text-ink-2">• {t}</li>)}
                  {it.gifts?.map((t) => <li key={t} className="font-medium text-rose-700">🎁 Free: {t}</li>)}
                </ul>
              )}
            </div>
            <p className="shrink-0 text-right text-sm">
              {it.qty} × {inr(it.price)}
              <span className="block font-semibold">{inr(it.qty * it.price)}</span>
            </p>
          </li>
        ))}
        <li className="space-y-1 p-3 text-sm">
          <div className="flex justify-between"><span className="text-muted">Subtotal</span><span>{inr(order.subtotal)}</span></div>
          {order.discount > 0 && <div className="flex justify-between text-ok"><span>Discount ({order.coupon})</span><span>− {inr(order.discount)}</span></div>}
          {order.prepaidDiscount > 0 && <div className="flex justify-between text-ok"><span>Online payment discount</span><span>− {inr(order.prepaidDiscount)}</span></div>}
          <div className="flex justify-between"><span className="text-muted">Delivery</span><span>{order.shipping ? inr(order.shipping) : "Free"}</span></div>
          <div className="flex justify-between pt-1 text-base font-bold"><span>Total</span><span>{inr(order.total)}</span></div>
          {order.amountPaid > 0 && <div className="flex justify-between text-ok"><span>Paid online</span><span>{inr(order.amountPaid)}</span></div>}
          {order.amountPaid > 0 && order.amountPaid < order.total && (
            <div className="flex justify-between font-semibold"><span>Collect on delivery</span><span>{inr(order.total - order.amountPaid)}</span></div>
          )}
        </li>
      </ul>

      <div className="mt-5 grid gap-4 sm:grid-cols-2">
        <div>
          <label className="label" htmlFor="od-status">Status</label>
          <select id="od-status" value={status} onChange={(e) => setStatus(e.target.value)} className="input">
            {ORDER_STATUSES.map((s) => (
              <option key={s} value={s}>{STATUS_LABEL[s]}</option>
            ))}
          </select>
          {(status === "cancelled" || status === "returned") && status !== order.status && <p className="mt-1 text-xs text-muted">Stock will be added back.</p>}
        </div>
        <div>
          <label className="label" htmlFor="od-courier">Courier</label>
          <input id="od-courier" value={courier} onChange={(e) => setCourier(e.target.value)} placeholder="e.g. Delhivery, DTDC" className="input" />
        </div>
        <div className="sm:col-span-2">
          <label className="label" htmlFor="od-track">Tracking number</label>
          <input id="od-track" value={tracking} onChange={(e) => setTracking(e.target.value)} className="input" />
        </div>
        <div className="sm:col-span-2">
          <label className="label" htmlFor="od-note">Internal note (only admins see this)</label>
          <textarea id="od-note" rows={2} value={adminNote} onChange={(e) => setAdminNote(e.target.value)} className="input resize-y" />
        </div>
      </div>

      {order.history?.length > 0 && (
        <div className="mt-5">
          <p className="mb-2 text-xs font-semibold text-muted uppercase">History</p>
          <ol className="space-y-1.5 text-sm">
            {[...order.history].reverse().map((h, i) => (
              <li key={i} className="flex flex-wrap gap-x-2">
                <span className="font-medium">{STATUS_LABEL[h.status]}</span>
                <span className="text-muted">{fmtDate(h.at, true)}</span>
                {h.note && <span className="text-muted">· {h.note}</span>}
              </li>
            ))}
          </ol>
        </div>
      )}

      <div className="mt-6 flex flex-col-reverse gap-2 border-t border-line pt-4 sm:flex-row sm:items-center">
        <button type="button" onClick={remove} className="btn-ghost text-err hover:bg-rose-50">
          <Trash2 className="h-4 w-4" /> {order.deleted ? "Delete forever" : "Delete"}
        </button>
        {order.deleted && (
          <button type="button" onClick={restore} className="btn-outline border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100">
            <RotateCcw className="h-4 w-4" /> Restore order
          </button>
        )}
        <button type="button" onClick={() => printInvoice(order, settings)} className="btn-outline sm:ml-auto">
          <Printer className="h-4 w-4" /> Print invoice
        </button>
        <button type="button" onClick={save} disabled={saving} className="btn-primary">
          {saving ? <Spinner /> : "Save changes"}
        </button>
      </div>
    </Modal>
  );
}

function printInvoice(o, s) {
  const c = o.customer || {};
  const esc = (v) => String(v ?? "").replace(/[&<>"]/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[ch]);
  const rows = o.items
    .map((i) => {
      const pack = [...(i.includes || []), ...(i.gifts || []).map((g) => `Free gift: ${g}`)];
      const list = pack.length ? `<div class="muted" style="font-size:11px;margin-top:3px">${pack.map(esc).join("<br>")}</div>` : "";
      return `<tr><td>${esc(i.name)}${i.variant ? ` <small>(${esc(i.variant)})</small>` : ""}${list}</td><td>${i.qty}</td><td>${inr(i.price)}</td><td>${inr(i.price * i.qty)}</td></tr>`;
    })
    .join("");
  const html = `<!doctype html><html><head><title>Invoice ${esc(o.orderId)}</title><style>
    body{font-family:Arial,sans-serif;color:#15171b;margin:32px;font-size:13px}
    h1{font-size:20px;margin:0}table{width:100%;border-collapse:collapse;margin-top:16px}
    th,td{border-bottom:1px solid #ddd;padding:8px;text-align:left}th:nth-child(n+2),td:nth-child(n+2){text-align:right}
    .row{display:flex;justify-content:space-between;gap:24px;margin-top:16px}.tot td{border:none;padding:4px 8px}
    .muted{color:#666}.bar{height:6px;background:#f5c518;margin-bottom:20px}
  </style></head><body>
  <div class="bar"></div>
  <div class="row"><div><h1>${esc(s.storeName || "RoadsRide")}</h1><div class="muted">${esc(s.address)}<br>${esc(s.phone)} · ${esc(s.email)}</div></div>
  <div style="text-align:right"><h1>INVOICE</h1><div>${esc(o.orderId)}</div><div class="muted">${fmtDate(o.createdAt)}</div></div></div>
  <div class="row"><div><strong>Bill / Ship to</strong><br>${esc(c.name)}<br>${esc(c.address)}${c.landmark ? ", " + esc(c.landmark) : ""}<br>${esc(c.city)}, ${esc(c.state)} - ${esc(c.pincode)}<br>+91 ${esc(c.phone)}</div>
  <div style="text-align:right"><strong>Payment</strong><br>${esc(PAY_METHOD_LABEL[o.paymentMethod] || o.paymentMethod)}<br><span class="muted">${esc(PAY_STATUS_LABEL[o.paymentStatus] || o.paymentStatus)}${o.amountPaid > 0 && o.amountPaid < o.total ? ` · ${inr(o.amountPaid)} paid, ${inr(o.total - o.amountPaid)} due` : ""}</span></div></div>
  <table><thead><tr><th>Item</th><th>Qty</th><th>Price</th><th>Amount</th></tr></thead><tbody>${rows}</tbody></table>
  <table class="tot" style="width:280px;margin-left:auto">
  <tr><td>Subtotal</td><td>${inr(o.subtotal)}</td></tr>
  ${o.discount ? `<tr><td>Discount</td><td>- ${inr(o.discount)}</td></tr>` : ""}
  ${o.prepaidDiscount ? `<tr><td>Online payment discount</td><td>- ${inr(o.prepaidDiscount)}</td></tr>` : ""}
  <tr><td>Delivery</td><td>${o.shipping ? inr(o.shipping) : "Free"}</td></tr>
  <tr><td><strong>Total</strong></td><td><strong>${inr(o.total)}</strong></td></tr></table>
  <p class="muted" style="margin-top:40px">Thank you for shopping with RoadsRide. Drive smart. Stay safe.</p>
  <script>window.onload=()=>window.print()</script></body></html>`;
  const w = window.open("", "_blank");
  if (!w) return;
  w.document.write(html);
  w.document.close();
}
