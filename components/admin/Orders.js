"use client";

import { useCallback, useEffect, useState } from "react";
import { Search, Download, Phone, MessageCircle, Printer, Trash2, ChevronLeft, ChevronRight, Calendar, RotateCcw, Pencil, Plus, X } from "lucide-react";
import { useStore } from "../store/context";
import { api, downloadCsv } from "./api";
import { AdminHead, Loading, ErrorBox, StatusBadge, Empty, Modal } from "./shared";
import { Img, Spinner } from "../store/ui";
import { inr, fmtDate, STATUS_LABEL, PAY_METHOD_LABEL, PAY_STATUS_LABEL, INDIAN_STATES } from "@/lib/format";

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

function StringListEditor({ label, items, onChange, placeholder }) {
  const list = Array.isArray(items) ? items : [];
  return (
    <div>
      <div className="mb-1 flex items-center justify-between">
        <span className="text-xs font-medium text-ink-2">{label}</span>
        <button
          type="button"
          onClick={() => onChange([...list, ""])}
          className="inline-flex items-center gap-0.5 text-xs font-semibold text-indigo-700 hover:underline"
        >
          <Plus className="h-3 w-3" /> Add
        </button>
      </div>
      {list.length === 0 ? (
        <p className="text-xs text-muted">None</p>
      ) : (
        <div className="space-y-1.5">
          {list.map((val, idx) => (
            <div key={idx} className="flex items-center gap-1.5">
              <input
                value={val}
                maxLength={120}
                placeholder={placeholder}
                onChange={(e) => onChange(list.map((x, j) => (j === idx ? e.target.value : x)))}
                className="input py-1 text-xs"
              />
              <button
                type="button"
                onClick={() => onChange(list.filter((_, j) => j !== idx))}
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded text-muted hover:bg-rose-50 hover:text-err"
                aria-label={`Remove ${label}`}
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function OrderDetail({ order, onClose, onUpdated, onDeleted }) {
  const { notify, settings } = useStore();
  const c = order.customer || {};
  const [editing, setEditing] = useState(false);
  const [dirtyDetails, setDirtyDetails] = useState(false);
  const [catalog, setCatalog] = useState([]);

  const [status, setStatus] = useState(order.status);
  const [paymentMethod, setPaymentMethod] = useState(order.paymentMethod || "COD");
  const [paymentStatus, setPaymentStatus] = useState(order.paymentStatus || "pending");
  const [courier, setCourier] = useState(order.courier || "");
  const [tracking, setTracking] = useState(order.trackingNumber || "");
  const [adminNote, setAdminNote] = useState(order.adminNote || "");

  const [cust, setCust] = useState({
    name: c.name || "",
    phone: c.phone || "",
    email: c.email || "",
    address: c.address || "",
    landmark: c.landmark || "",
    city: c.city || "",
    state: c.state || "",
    pincode: c.pincode || "",
  });
  const [note, setNote] = useState(order.note || "");
  const [items, setItems] = useState(() =>
    (order.items || []).map((it) => ({
      ...it,
      includes: [...(it.includes || [])],
      gifts: [...(it.gifts || [])],
    }))
  );
  const [pricing, setPricing] = useState({
    coupon: order.coupon || "",
    subtotal: order.subtotal ?? 0,
    discount: order.discount ?? 0,
    prepaidDiscount: order.prepaidDiscount ?? 0,
    shipping: order.shipping ?? 0,
    total: order.total ?? 0,
    amountPaid: order.amountPaid ?? 0,
  });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!editing || catalog.length) return;
    api("products")
      .then((d) => setCatalog(d.products || []))
      .catch(() => {});
  }, [editing, catalog.length]);

  function updateCust(k, v) {
    setDirtyDetails(true);
    setCust((x) => ({ ...x, [k]: k === "phone" ? v.replace(/\D/g, "").slice(0, 10) : k === "pincode" ? v.replace(/\D/g, "").slice(0, 6) : v }));
  }

  function updateItems(nextItems) {
    setDirtyDetails(true);
    setItems(nextItems);
    const sub = nextItems.reduce((s, it) => s + (Number(it.price) || 0) * Math.max(1, Number(it.qty) || 1), 0);
    setPricing((p) => {
      const tot = Math.max(0, sub - (Number(p.discount) || 0) - (Number(p.prepaidDiscount) || 0) + (Number(p.shipping) || 0));
      return { ...p, subtotal: sub, total: tot };
    });
  }

  function updatePricing(k, v) {
    setDirtyDetails(true);
    setPricing((p) => {
      const next = { ...p, [k]: k === "coupon" ? v.toUpperCase() : v };
      if (k === "subtotal" || k === "discount" || k === "prepaidDiscount" || k === "shipping") {
        next.total = Math.max(0, (Number(next.subtotal) || 0) - (Number(next.discount) || 0) - (Number(next.prepaidDiscount) || 0) + (Number(next.shipping) || 0));
      }
      return next;
    });
  }

  function handlePaymentMethodChange(nextMethod) {
    setPaymentMethod(nextMethod);
    if (nextMethod === "COD" && paymentStatus === "pending") {
      setPricing((p) => ({ ...p, amountPaid: 0 }));
    }
  }

  function handlePaymentStatusChange(nextPayStatus) {
    setPaymentStatus(nextPayStatus);
    if (nextPayStatus === "paid") {
      setPricing((p) => ({ ...p, amountPaid: Number(p.total) || 0 }));
    } else if (nextPayStatus === "pending" || nextPayStatus === "failed") {
      setPricing((p) => ({ ...p, amountPaid: 0 }));
    }
  }

  function addCatalogProduct(slug) {
    const prod = catalog.find((x) => x.slug === slug);
    if (!prod) return;
    const defPack = prod.variants?.[0];
    updateItems([
      ...items,
      {
        productId: prod._id,
        slug: prod.slug,
        name: prod.name,
        sku: prod.sku || "",
        image: prod.images?.[0] || "",
        variant: defPack?.label || "",
        price: defPack ? defPack.price : prod.price,
        mrp: defPack ? defPack.mrp : prod.mrp,
        includes: [...(defPack?.items || [])],
        gifts: [...(defPack?.gifts || [])],
        codAdvance: !!prod.codAdvance,
        qty: 1,
      },
    ]);
  }

  async function save() {
    setSaving(true);
    try {
      const body = {
        status,
        paymentMethod,
        paymentStatus,
        amountPaid: Number(pricing.amountPaid) || 0,
        courier,
        trackingNumber: tracking,
        adminNote,
      };
      if (dirtyDetails || editing) {
        body.customer = cust;
        body.note = note;
        body.items = items.map((it) => ({
          ...it,
          qty: Math.max(1, Number(it.qty) || 1),
          price: Math.max(0, Number(it.price) || 0),
          includes: (it.includes || []).map((x) => x.trim()).filter(Boolean),
          gifts: (it.gifts || []).map((x) => x.trim()).filter(Boolean),
        }));
        body.coupon = pricing.coupon;
        body.subtotal = Number(pricing.subtotal) || 0;
        body.discount = Number(pricing.discount) || 0;
        body.prepaidDiscount = Number(pricing.prepaidDiscount) || 0;
        body.shipping = Number(pricing.shipping) || 0;
        body.total = Number(pricing.total) || 0;
      }
      const d = await api(`orders/${order._id}`, { method: "PATCH", body });
      onUpdated(d.order);
      setEditing(false);
      setDirtyDetails(false);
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
          · {PAY_METHOD_LABEL[paymentMethod] || paymentMethod} ·{" "}
          <b className={PAY_TONE[paymentStatus]}>{PAY_STATUS_LABEL[paymentStatus] || paymentStatus}</b>
        </span>
        <button
          type="button"
          onClick={() => setEditing((v) => !v)}
          className={`ml-auto inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
            editing ? "border-indigo-600 bg-indigo-600 text-white" : "border-indigo-200 bg-indigo-50 text-indigo-800 hover:bg-indigo-100"
          }`}
        >
          <Pencil className="h-3.5 w-3.5" /> {editing ? "Close edit mode" : "Edit customer, items & gifts"}
        </button>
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

      {editing ? (
        <div className="mt-5 space-y-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-3 rounded-xl border border-indigo-200 bg-paper/50 p-4">
              <p className="text-xs font-semibold text-indigo-700 uppercase">Customer details</p>
              <div>
                <label className="label">Full name</label>
                <input value={cust.name} maxLength={80} onChange={(e) => updateCust("name", e.target.value)} className="input py-1.5 text-sm" />
              </div>
              <div>
                <label className="label">Mobile number (10 digits)</label>
                <input inputMode="numeric" value={cust.phone} onChange={(e) => updateCust("phone", e.target.value)} className="input py-1.5 text-sm" />
              </div>
              <div>
                <label className="label">Email</label>
                <input type="email" value={cust.email} maxLength={120} onChange={(e) => updateCust("email", e.target.value)} className="input py-1.5 text-sm" />
              </div>
              <div>
                <label className="label">Customer note</label>
                <input value={note} maxLength={300} onChange={(e) => { setDirtyDetails(true); setNote(e.target.value); }} className="input py-1.5 text-sm" />
              </div>
            </div>

            <div className="space-y-3 rounded-xl border border-indigo-200 bg-paper/50 p-4">
              <p className="text-xs font-semibold text-indigo-700 uppercase">Shipping address</p>
              <div>
                <label className="label">Address</label>
                <textarea rows={2} value={cust.address} maxLength={300} onChange={(e) => updateCust("address", e.target.value)} className="input resize-y py-1.5 text-sm" />
              </div>
              <div>
                <label className="label">Landmark</label>
                <input value={cust.landmark} maxLength={120} onChange={(e) => updateCust("landmark", e.target.value)} className="input py-1.5 text-sm" />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="label">City</label>
                  <input value={cust.city} maxLength={60} onChange={(e) => updateCust("city", e.target.value)} className="input py-1.5 text-sm" />
                </div>
                <div>
                  <label className="label">Pincode</label>
                  <input inputMode="numeric" value={cust.pincode} onChange={(e) => updateCust("pincode", e.target.value)} className="input py-1.5 text-sm" />
                </div>
              </div>
              <div>
                <label className="label">State</label>
                <select value={cust.state} onChange={(e) => updateCust("state", e.target.value)} className="input py-1.5 text-sm">
                  <option value="">Select state</option>
                  {INDIAN_STATES.map((st) => (
                    <option key={st}>{st}</option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          <div className="space-y-3 rounded-xl border border-indigo-200 bg-paper/50 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-semibold text-indigo-700 uppercase">Order items, units &amp; free gifts</p>
              <div className="flex flex-wrap gap-2">
                {catalog.length > 0 && (
                  <select
                    value=""
                    onChange={(e) => e.target.value && addCatalogProduct(e.target.value)}
                    className="input w-auto py-1 text-xs"
                    aria-label="Add product from catalog"
                  >
                    <option value="">+ Add from catalog...</option>
                    {catalog.map((p) => (
                      <option key={p._id} value={p.slug}>{p.name} ({inr(p.price)})</option>
                    ))}
                  </select>
                )}
                <button
                  type="button"
                  onClick={() => updateItems([...items, { name: "", variant: "", sku: "", qty: 1, price: 0, includes: [], gifts: [] }])}
                  className="btn-outline px-2.5 py-1 text-xs"
                >
                  <Plus className="h-3.5 w-3.5" /> Add item
                </button>
              </div>
            </div>

            {items.map((it, idx) => {
              const setIt = (patch) => updateItems(items.map((x, j) => (j === idx ? { ...x, ...patch } : x)));
              return (
                <div key={idx} className="space-y-3 rounded-lg border border-line bg-white p-3">
                  <div className="flex items-start gap-2">
                    <div className="grid flex-1 gap-2 sm:grid-cols-6">
                      <div className="sm:col-span-3">
                        <label className="mb-1 block text-[11px] font-medium text-muted">Item name</label>
                        <input value={it.name} maxLength={160} onChange={(e) => setIt({ name: e.target.value })} className="input py-1.5 text-sm" />
                      </div>
                      <div className="sm:col-span-2">
                        <label className="mb-1 block text-[11px] font-medium text-muted">Pack / Variant</label>
                        <input value={it.variant || ""} maxLength={60} onChange={(e) => setIt({ variant: e.target.value })} className="input py-1.5 text-sm" />
                      </div>
                      <div>
                        <label className="mb-1 block text-[11px] font-medium text-muted">SKU</label>
                        <input value={it.sku || ""} maxLength={40} onChange={(e) => setIt({ sku: e.target.value })} className="input py-1.5 text-sm" />
                      </div>
                      <div>
                        <label className="mb-1 block text-[11px] font-medium text-muted">Qty</label>
                        <input type="number" min={1} max={99} value={it.qty} onChange={(e) => setIt({ qty: Math.max(1, parseInt(e.target.value || "1", 10)) })} className="input py-1.5 text-sm" />
                      </div>
                      <div className="sm:col-span-2">
                        <label className="mb-1 block text-[11px] font-medium text-muted">Unit price (₹)</label>
                        <input type="number" min={0} value={it.price} onChange={(e) => setIt({ price: Math.max(0, Number(e.target.value || 0)) })} className="input py-1.5 text-sm" />
                      </div>
                      <div className="flex items-end sm:col-span-3">
                        <p className="text-xs font-semibold text-ink-2">Line total: {inr((Number(it.qty) || 1) * (Number(it.price) || 0))}</p>
                      </div>
                    </div>
                    {items.length > 1 && (
                      <button
                        type="button"
                        onClick={() => updateItems(items.filter((_, j) => j !== idx))}
                        className="mt-5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-muted hover:bg-rose-50 hover:text-err"
                        aria-label="Remove item"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                  <div className="grid gap-3 border-t border-line pt-2.5 sm:grid-cols-2">
                    <StringListEditor label="Units included" items={it.includes} onChange={(v) => setIt({ includes: v })} placeholder="e.g. 2 Pieces Microfiber Cloth" />
                    <StringListEditor label="Free gifts" items={it.gifts} onChange={(v) => setIt({ gifts: v })} placeholder="e.g. 1 Car Wash Mitt" />
                  </div>
                </div>
              );
            })}

            <div className="grid gap-3 border-t border-line pt-3 sm:grid-cols-3">
              <div>
                <label className="label">Coupon code</label>
                <input value={pricing.coupon} maxLength={30} onChange={(e) => updatePricing("coupon", e.target.value)} className="input py-1.5 font-mono text-sm uppercase" />
              </div>
              <div>
                <label className="label">Subtotal (₹)</label>
                <input type="number" min={0} value={pricing.subtotal} onChange={(e) => updatePricing("subtotal", e.target.value)} className="input py-1.5 text-sm" />
              </div>
              <div>
                <label className="label">Coupon discount (₹)</label>
                <input type="number" min={0} value={pricing.discount} onChange={(e) => updatePricing("discount", e.target.value)} className="input py-1.5 text-sm" />
              </div>
              <div>
                <label className="label">Online payment discount (₹)</label>
                <input type="number" min={0} value={pricing.prepaidDiscount} onChange={(e) => updatePricing("prepaidDiscount", e.target.value)} className="input py-1.5 text-sm" />
              </div>
              <div>
                <label className="label">Delivery charge (₹)</label>
                <input type="number" min={0} value={pricing.shipping} onChange={(e) => updatePricing("shipping", e.target.value)} className="input py-1.5 text-sm" />
              </div>
              <div>
                <label className="label">Final Total (₹)</label>
                <input type="number" min={0} value={pricing.total} onChange={(e) => updatePricing("total", e.target.value)} className="input py-1.5 text-sm font-bold" />
              </div>
            </div>
          </div>
        </div>
      ) : (
        <>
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
        </>
      )}

      <div className="mt-5 grid gap-4 sm:grid-cols-2">
        <div>
          <label className="label" htmlFor="od-status">Order Status</label>
          <select id="od-status" value={status} onChange={(e) => setStatus(e.target.value)} className="input">
            {ORDER_STATUSES.map((s) => (
              <option key={s} value={s}>{STATUS_LABEL[s]}</option>
            ))}
          </select>
          {(status === "cancelled" || status === "returned") && status !== order.status && <p className="mt-1 text-xs text-muted">Stock will be added back.</p>}
        </div>
        <div>
          <label className="label" htmlFor="od-pay-method">Payment Method</label>
          <select id="od-pay-method" value={paymentMethod} onChange={(e) => handlePaymentMethodChange(e.target.value)} className="input">
            <option value="COD">Cash on Delivery (COD)</option>
            <option value="ONLINE">Paid online (Prepaid)</option>
            <option value="COD_ADVANCE">COD Booking Amount</option>
          </select>
        </div>
        <div>
          <label className="label" htmlFor="od-pay-status">Payment Status</label>
          <select id="od-pay-status" value={paymentStatus} onChange={(e) => handlePaymentStatusChange(e.target.value)} className="input">
            {Object.entries(PAY_STATUS_LABEL).map(([k, lbl]) => (
              <option key={k} value={k}>{lbl}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="od-paid">Amount paid (₹)</label>
          <input
            id="od-paid"
            type="number"
            min={0}
            value={pricing.amountPaid}
            onChange={(e) => setPricing((p) => ({ ...p, amountPaid: e.target.value }))}
            className="input"
          />
          <p className="mt-1 text-xs text-muted">
            Due on delivery: {inr(Math.max(0, (Number(pricing.total) || 0) - (Number(pricing.amountPaid) || 0)))}
          </p>
        </div>
        <div>
          <label className="label" htmlFor="od-courier">Courier</label>
          <input id="od-courier" value={courier} onChange={(e) => setCourier(e.target.value)} placeholder="e.g. Delhivery, DTDC" className="input" />
        </div>
        <div>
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
