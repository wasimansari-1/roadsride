"use client";

import { useEffect, useState } from "react";
import { LogOut, Package, X } from "lucide-react";
import { useStore } from "./context";
import { Spinner } from "./ui";

// Small account panel: name, login id, my orders, log out.
export default function AccountSheet({ onClose }) {
  const { customer, setCustomer, logout, go, notify } = useStore();
  const [name, setName] = useState(customer.name);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  async function saveName(e) {
    e.preventDefault();
    setBusy(true);
    try {
      const r = await fetch("/api/account/me", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name }) });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error);
      setCustomer(d.customer);
      notify("Name saved");
    } catch (err) {
      notify(err.message || "Could not save", "err");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-labelledby="acc-title">
      <button type="button" className="anim-fade absolute inset-0 bg-ink/50" onClick={onClose} aria-label="Close" />
      <div className="relative w-full rounded-t-2xl bg-white shadow-2xl sm:max-w-sm sm:rounded-2xl">
        <div className="flex items-center justify-between gap-3 border-b border-line px-4 py-3">
          <h2 id="acc-title" className="font-semibold">My account</h2>
          <button type="button" onClick={onClose} className="flex h-9 w-9 items-center justify-center rounded-lg hover:bg-line/60" aria-label="Close">
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="space-y-4 p-4 sm:p-5">
          <p className="text-sm text-muted">
            Logged in with <b className="break-all text-ink">{customer.phone ? `+91 ${customer.phone}` : customer.email}</b>
          </p>
          <form onSubmit={saveName}>
            <label htmlFor="acc-name" className="label">Your name (shown on your reviews)</label>
            <div className="flex gap-2">
              <input id="acc-name" maxLength={60} value={name} onChange={(e) => setName(e.target.value)} className="input" />
              <button type="submit" disabled={busy || name.trim().length < 2 || name === customer.name} className="btn-outline shrink-0 px-4">
                {busy ? <Spinner /> : "Save"}
              </button>
            </div>
          </form>
          <div className="grid gap-2 border-t border-line pt-4">
            <button type="button" className="btn-outline justify-start" onClick={() => { onClose(); go("track"); }}>
              <Package className="h-4 w-4" /> My orders
            </button>
            <button type="button" className="btn-ghost justify-start text-err hover:bg-rose-50" onClick={async () => { await logout(); onClose(); notify("Logged out"); }}>
              <LogOut className="h-4 w-4" /> Log out
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
