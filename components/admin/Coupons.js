"use client";

import { useCallback, useEffect, useState } from "react";
import { Plus, Pencil, Trash2 } from "lucide-react";
import { useStore } from "../store/context";
import { api } from "./api";
import { AdminHead, Loading, ErrorBox, Empty, Modal, Toggle } from "./shared";
import { Spinner } from "../store/ui";
import { inr, fmtDate } from "@/lib/format";

const BLANK = { code: "", type: "percent", value: 10, minOrder: 0, maxDiscount: 0, usageLimit: 0, expiresAt: "", active: true };

export default function Coupons() {
  const { notify } = useStore();
  const [list, setList] = useState(null);
  const [error, setError] = useState("");
  const [edit, setEdit] = useState(null);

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
        subtitle="Discount codes customers can enter at checkout"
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
        <Empty>No coupons yet. Create one like WELCOME10 for 10% off.</Empty>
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
                <p className="mt-2 text-xs text-muted">
                  {c.minOrder > 0 ? `Min. order ${inr(c.minOrder)}` : "No minimum"} · Used {c.used || 0}
                  {c.usageLimit > 0 && ` / ${c.usageLimit}`} times
                  {c.expiresAt && ` · ${expired ? "Expired" : "Expires"} ${fmtDate(c.expiresAt)}`}
                </p>
                <div className="mt-3 flex gap-1 border-t border-line pt-2">
                  <button type="button" className="btn-ghost px-2 py-1.5 text-xs" onClick={() => setEdit({ ...c, expiresAt: c.expiresAt ? c.expiresAt.slice(0, 10) : "" })}>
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

function CouponForm({ initial, onClose, onSaved }) {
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
