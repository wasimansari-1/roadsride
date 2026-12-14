"use client";

import { useEffect, useState } from "react";
import { Gift, X } from "lucide-react";
import { Spinner } from "./ui";

const SEEN_KEY = "rr_offer_seen";

// Checkout offer: shown once per browser a few seconds after checkout opens.
// The customer leaves a mobile number (and email) and gets the coupon code.
export default function OfferPopup({ settings, onApply }) {
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ phone: "", email: "" });
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let seen = false;
    try {
      seen = !!localStorage.getItem(SEEN_KEY);
    } catch {}
    if (seen) return;
    const t = setTimeout(() => {
      setOpen(true);
      try {
        localStorage.setItem(SEEN_KEY, "1");
      } catch {}
    }, 4000);
    return () => clearTimeout(t);
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKey = (e) => e.key === "Escape" && setOpen(false);
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  if (!open) return null;

  async function submit(e) {
    e.preventDefault();
    setError("");
    if (!/^[6-9]\d{9}$/.test(form.phone)) return setError("Please enter a valid 10-digit mobile number");
    setBusy(true);
    try {
      const r = await fetch("/api/offer-claim", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(form) });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(d.error || "Could not get the offer");
      setCode(d.code);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-labelledby="offer-title">
      <button type="button" className="anim-fade absolute inset-0 bg-ink/55" onClick={() => setOpen(false)} aria-label="Close" />
      <div className="anim-fade relative w-full max-w-sm overflow-hidden rounded-2xl bg-white shadow-2xl">
        <div className="bg-brand px-5 pt-5 pb-4 text-center">
          <button type="button" onClick={() => setOpen(false)} className="absolute top-2.5 right-2.5 flex h-8 w-8 items-center justify-center rounded-full bg-white/70 hover:bg-white" aria-label="Close">
            <X className="h-4 w-4" />
          </button>
          <p className="flex items-center justify-center gap-2 text-sm font-semibold">
            <Gift className="h-4 w-4" /> Exclusive RoadsRide offer
          </p>
          <p id="offer-title" className="mt-1 text-2xl font-bold">{settings.offerPopupTitle || "Special offer"}</p>
        </div>
        <div className="p-5">
          {code ? (
            <div className="text-center">
              <p className="text-sm font-medium">Your coupon is ready 🎉</p>
              <p className="mt-3 rounded-lg border-2 border-dashed border-ink/30 bg-paper py-3 font-mono text-xl font-bold tracking-widest">{code}</p>
              <button
                type="button"
                className="btn-primary mt-4 w-full py-3"
                onClick={() => {
                  onApply(code);
                  setOpen(false);
                }}
              >
                Apply coupon
              </button>
            </div>
          ) : (
            <form onSubmit={submit} noValidate>
              <p className="text-center text-sm text-muted">{settings.offerPopupText || "Enter your details to unlock your coupon code"}</p>
              <label className="sr-only" htmlFor="op-phone">Mobile number</label>
              <input
                id="op-phone"
                inputMode="numeric"
                autoComplete="tel-national"
                placeholder="10-digit mobile number"
                value={form.phone}
                onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value.replace(/\D/g, "").slice(0, 10) }))}
                className="input mt-4"
              />
              <label className="sr-only" htmlFor="op-email">Email (optional)</label>
              <input id="op-email" type="email" autoComplete="email" placeholder="Email (optional)" value={form.email} onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))} className="input mt-2.5" />
              {error && <p className="mt-2 text-xs text-err" role="alert">{error}</p>}
              <button type="submit" disabled={busy} className="btn-brand mt-4 w-full py-3">
                {busy ? <Spinner /> : "Get my coupon"}
              </button>
              <p className="mt-2 text-center text-[11px] text-muted">We only use your number for order updates and offers.</p>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
