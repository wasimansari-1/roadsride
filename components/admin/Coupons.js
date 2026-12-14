"use client";

import { useCallback, useEffect, useState } from "react";
import { Plus, Pencil, Trash2 } from "lucide-react";
import { useStore } from "../store/context";
import { api } from "./api";
import { AdminHead, Loading, ErrorBox, Empty, Modal, Toggle } from "./shared";
import { Spinner } from "../store/ui";
import { inr, fmtDate } from "@/lib/format";

const BLANK = {
  code: "", type: "percent", value: 10, minOrder: 0, maxDiscount: 0, usageLimit: 0, expiresAt: "", active: true,
  products: [], showOnProduct: false, description: "",
};

export default function Coupons() {
  const { notify } = useStore();
  const [list, setList] = useState(null);
  const [error, setError] = useState("");
  const [edit, setEdit] = useState(null);
  const [products, setProducts] = useState([]);
  useEffect(() => {
    api("products").then((d) => setProducts(d.products)).catch(() => {});
  }, []);
  const nameOf = (slug) => products.find((p) => p.slug === slug)?.name || slug;

  const load = useCallback(() => {
    setError("");
    api("coupons")
      .then((d) => setList(d.coupons))
      .catch((e) => setError(e.message));
  }, []);
  useEffect(load, [load]);

  async function toggle(c, active) {
    try {
      const d = await api(`coupons/${c._id}`, { method: "PUT", body: { ...c, active } });
      setList((l) => l.map((x) => (x._id === c._id ? d.coupon : x)));
    } catch (e) {
      notify(e.message, "err");
    }
  }

  async function remove(c) {
    if (!confirm(`Delete coupon ${c.code}?`)) return;
    try {
      await api(`coupons/${c._id}`, { method: "DELETE" });
      setList((l) => l.filter((x) => x._id !== c._id));
    } catch (e) {
      notify(e.message, "err");
    }
  }

  return (
    <>
      <AdminHead
        title="Coupons"
        subtitle="Discount codes for the whole store or for chosen products. Turn on “Show on product page” to advertise a code."
        actions={
          <button type="button" className="btn-primary py-2" onClick={() => setEdit(BLANK)}>
            <Plus className="h-4 w-4" /> New coupon
          </button>
        }
      />
      {error ? (
        <ErrorBox error={error} onRetry={load} />
      ) : !list ? (
        <Loading />
      ) : list.length === 0 ? (
        <Empty>No coupons yet. Create one like WELCOME10 for 10% off, or ROADSRIDE80 for ₹80 off one product.</Empty>
      ) : (
        <ul className="grid gap-3 md:grid-cols-2">
          {list.map((c) => {
            const expired = c.expiresAt && new Date(c.expiresAt) < new Date();
            return (
              <li key={c._id} className="card p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-mono text-lg font-bold break-all">{c.code}</p>
                    <p className="text-sm">
                      {c.type === "percent" ? `${c.value}% off` : `${inr(c.value)} off`}
                      {c.maxDiscount > 0 && c.type === "percent" && ` (up to ${inr(c.maxDiscount)})`}
                    </p>
                  </div>
                  <Toggle checked={c.active} onChange={(v) => toggle(c, v)} label="Active" />
                </div>
                {c.description && <p className="mt-1 text-sm text-ink-2">{c.description}</p>}
                <div className="mt-2 flex flex-wrap gap-1.5 text-[11px] font-semibold">
                  <span className="rounded bg-paper px-1.5 py-0.5 text-ink-2">
                    {c.products?.length ? `Only: ${c.products.map(nameOf).join(", ")}`.slice(0, 90) : "All products"}
                  </span>
                  {c.showOnProduct && <span className="rounded bg-brand-100 px-1.5 py-0.5">Shown on product page</span>}
                </div>
                <p className="mt-2 text-xs text-muted">
                  {c.minOrder > 0 ? `Min. order ${inr(c.minOrder)}` : "No minimum"} · Used {c.used || 0}
                  {c.usageLimit > 0 && ` / ${c.usageLimit}`} times
                  {c.expiresAt && ` · ${expired ? "Expired" : "Expires"} ${fmtDate(c.expiresAt)}`}
                </p>
                <div className="mt-3 flex gap-1 border-t border-line pt-2">
                  <button type="button" className="btn-ghost px-2 py-1.5 text-xs" onClick={() => setEdit({ ...BLANK, ...c, expiresAt: c.expiresAt ? c.expiresAt.slice(0, 10) : "" })}>
                    <Pencil className="h-3.5 w-3.5" /> Edit
                  </button>
                  <button type="button" className="btn-ghost px-2 py-1.5 text-xs text-err hover:bg-rose-50" onClick={() => remove(c)}>
                    <Trash2 className="h-3.5 w-3.5" /> Delete
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
      {edit && (
        <CouponForm
          initial={edit}
          products={products}
          onClose={() => setEdit(null)}
          onSaved={(c) => {
            setList((l) => (edit._id ? l.map((x) => (x._id === c._id ? c : x)) : [c, ...l]));
            setEdit(null);
            notify("Coupon saved");
          }}
        />
      )}
    </>
  );
}

function CouponForm({ initial, products, onClose, onSaved }) {
  const [c, setC] = useState(initial);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const set = (k) => (e) => setC((x) => ({ ...x, [k]: e.target.value }));

  async function save(e) {
    e.preventDefault();
    setSaving(true);
    setError("");
    try {
      const d = await api(initial._id ? `coupons/${initial._id}` : "coupons", { method: initial._id ? "PUT" : "POST", body: c });
      onSaved(d.coupon);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal title={initial._id ? "Edit coupon" : "New coupon"} onClose={onClose}>
      <form onSubmit={save} className="grid gap-4 sm:grid-cols-2">
        <label className="block sm:col-span-2">
          <span className="label">Code</span>
          <input required value={c.code} onChange={(e) => setC((x) => ({ ...x, code: e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "") }))} className="input font-mono uppercase" placeholder="WELCOME10" />
        </label>
        <label className="block">
          <span className="label">Type</span>
          <select value={c.type} onChange={set("type")} className="input">
            <option value="percent">Percent (%)</option>
            <option value="flat">Flat amount (₹)</option>
          </select>
        </label>
        <label className="block">
          <span className="label">{c.type === "percent" ? "Percent off" : "Amount off (₹)"}</span>
          <input type="number" min={1} required value={c.value} onChange={set("value")} className="input" />
        </label>
        <label className="block">
          <span className="label">Minimum order (₹)</span>
          <input type="number" min={0} value={c.minOrder} onChange={set("minOrder")} className="input" />
        </label>
        {c.type === "percent" && (
          <label className="block">
            <span className="label">Max discount (₹, 0 = no limit)</span>
            <input type="number" min={0} value={c.maxDiscount} onChange={set("maxDiscount")} className="input" />
          </label>
        )}
        <label className="block">
          <span className="label">Usage limit (0 = unlimited)</span>
          <input type="number" min={0} value={c.usageLimit} onChange={set("usageLimit")} className="input" />
        </label>
        <label className="block">
          <span className="label">Expires on (optional)</span>
          <input type="date" value={c.expiresAt || ""} onChange={set("expiresAt")} className="input" />
        </label>

        <fieldset className="sm:col-span-2">
          <legend className="label">Works on</legend>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => setC((x) => ({ ...x, products: [] }))} className={`rounded-lg border px-3 py-1.5 text-sm ${!c.products.length ? "border-ink bg-ink text-white" : "border-line bg-white"}`}>
              All products
            </button>
            <button type="button" onClick={() => setC((x) => ({ ...x, products: x.products.length ? x.products : products.slice(0, 1).map((p) => p.slug) }))} className={`rounded-lg border px-3 py-1.5 text-sm ${c.products.length ? "border-ink bg-ink text-white" : "border-line bg-white"}`}>
              Chosen products only
            </button>
          </div>
          {c.products.length > 0 && (
            <div className="mt-2 max-h-48 space-y-1 overflow-y-auto rounded-lg border border-line p-2">
              {products.map((p) => (
                <label key={p._id} className="flex items-start gap-2 rounded px-1 py-1 text-sm hover:bg-paper">
                  <input
                    type="checkbox"
                    className="mt-0.5 h-4 w-4 shrink-0 accent-ink"
                    checked={c.products.includes(p.slug)}
                    onChange={(e) =>
                      setC((x) => ({ ...x, products: e.target.checked ? [...x.products, p.slug] : x.products.filter((s) => s !== p.slug) }))
                    }
                  />
                  <span className="min-w-0">{p.name}</span>
                </label>
              ))}
            </div>
          )}
          <p className="mt-1 text-xs text-muted">With chosen products, the discount and minimum order count only those products in the cart.</p>
        </fieldset>

        <label className="flex items-center justify-between gap-3 rounded-lg border border-line p-3 text-sm sm:col-span-2">
          <span>
            <span className="font-medium">Show on product page</span>
            <span className="block text-xs text-muted">Customers see this code in an “Offers” box and can apply it in one tap</span>
          </span>
          <Toggle checked={!!c.showOnProduct} onChange={(v) => setC((x) => ({ ...x, showOnProduct: v }))} label="Show on product page" />
        </label>
        {c.showOnProduct && (
          <label className="block sm:col-span-2">
            <span className="label">Offer text (optional)</span>
            <input maxLength={120} value={c.description} onChange={set("description")} className="input" placeholder="Extra ₹80 off on this product" />
          </label>
        )}
        {error && <p className="text-sm text-err sm:col-span-2">{error}</p>}
        <div className="flex justify-end gap-2 sm:col-span-2">
          <button type="button" className="btn-outline" onClick={onClose}>Cancel</button>
          <button type="submit" className="btn-primary" disabled={saving}>
            {saving ? <Spinner /> : "Save coupon"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
