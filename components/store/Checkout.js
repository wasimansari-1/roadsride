"use client";

import { useEffect, useMemo, useState } from "react";
import { Banknote, Lock, Tag, X } from "lucide-react";
import { useStore } from "./context";
import { Img, Spinner, PageHead } from "./ui";
import { inr, INDIAN_STATES } from "@/lib/format";

const ADDR_KEY = "rr_address_v1";
const EMPTY = { name: "", phone: "", email: "", address: "", landmark: "", city: "", state: "", pincode: "" };

function totalsFor(subtotal, settings, coupon) {
  let discount = 0;
  if (coupon && subtotal >= (coupon.minOrder || 0)) {
    discount = coupon.type === "percent" ? Math.round((subtotal * coupon.value) / 100) : coupon.value;
    if (coupon.maxDiscount) discount = Math.min(discount, coupon.maxDiscount);
    discount = Math.min(discount, subtotal);
  }
  const after = subtotal - discount;
  const shipping = subtotal === 0 || (settings.freeShippingAbove > 0 && after >= settings.freeShippingAbove) ? 0 : Number(settings.shippingFee) || 0;
  return { discount, shipping, total: after + shipping };
}

export default function Checkout() {
  const { lines, subtotal, settings, go, clearCart, notify } = useStore();
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [note, setNote] = useState("");
  const [couponInput, setCouponInput] = useState("");
  const [coupon, setCoupon] = useState(null);
  const [couponMsg, setCouponMsg] = useState("");
  const [couponLoading, setCouponLoading] = useState(false);
  const [placing, setPlacing] = useState(false);
  const [serverError, setServerError] = useState("");

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(ADDR_KEY) || "null");
      if (saved) setForm({ ...EMPTY, ...saved });
    } catch {}
  }, []);

  const t = useMemo(() => totalsFor(subtotal, settings, coupon), [subtotal, settings, coupon]);

  // Drop the coupon if the cart changes below its minimum.
  useEffect(() => {
    if (coupon && subtotal < (coupon.minOrder || 0)) {
      setCoupon(null);
      setCouponMsg(`Coupon removed: minimum order is ${inr(coupon.minOrder)}`);
    }
  }, [subtotal, coupon]);

  const set = (k) => (e) => {
    let v = e.target.value;
    if (k === "phone") v = v.replace(/\D/g, "").slice(0, 10);
    if (k === "pincode") v = v.replace(/\D/g, "").slice(0, 6);
    setForm((f) => ({ ...f, [k]: v }));
    if (errors[k]) setErrors((x) => ({ ...x, [k]: "" }));
  };

  function validate() {
    const e = {};
    if (form.name.trim().length < 2) e.name = "Enter your full name";
    if (!/^[6-9]\d{9}$/.test(form.phone)) e.phone = "Enter a valid 10-digit mobile number";
    if (form.email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(form.email)) e.email = "Enter a valid email";
    if (form.address.trim().length < 8) e.address = "Enter house no., street and area";
    if (!form.city.trim()) e.city = "Enter your city";
    if (!form.state) e.state = "Select your state";
    if (!/^[1-9]\d{5}$/.test(form.pincode)) e.pincode = "Enter a valid 6-digit pincode";
    setErrors(e);
    if (Object.keys(e).length) {
      const first = document.getElementById(`co-${Object.keys(e)[0]}`);
      first?.focus();
      first?.scrollIntoView({ block: "center", behavior: "smooth" });
    }
    return !Object.keys(e).length;
  }

  async function applyCoupon() {
    const code = couponInput.trim();
    if (!code) return;
    setCouponLoading(true);
    setCouponMsg("");
    try {
      const r = await fetch("/api/coupon", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ code, subtotal }) });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error);
      setCoupon(d.coupon);
      setCouponInput("");
    } catch (err) {
      setCouponMsg(err.message || "Could not apply coupon");
    } finally {
      setCouponLoading(false);
    }
  }

  async function placeOrder(e) {
    e.preventDefault();
    setServerError("");
    if (!validate()) return;
    setPlacing(true);
    try {
      localStorage.setItem(ADDR_KEY, JSON.stringify(form));
      const r = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customer: form,
          note,
          coupon: coupon?.code || "",
          items: lines.map((l) => ({ slug: l.slug, variant: l.variant, qty: l.qty })),
        }),
      });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || "Could not place the order");
      sessionStorage.setItem(
        `rr_order_${d.orderId}`,
        JSON.stringify({ orderId: d.orderId, total: d.total, name: form.name, phone: form.phone, items: lines.map((l) => ({ name: l.name, qty: l.qty, image: l.image, variant: l.variant, gifts: l.gifts })) })
      );
      clearCart();
      go(`order/${d.orderId}`);
    } catch (err) {
      setServerError(err.message);
      notify(err.message, "err");
    } finally {
      setPlacing(false);
    }
  }

  if (lines.length === 0) {
    return (
      <>
        <PageHead title="Checkout" crumbs={[{ label: "Checkout" }]} />
        <div className="container-x py-16 text-center">
          <p className="text-lg font-semibold">Your cart is empty</p>
          <p className="mt-1 text-muted">Add a product to continue.</p>
          <button type="button" className="btn-primary mt-6" onClick={() => go("shop")}>
            Go to shop
          </button>
        </div>
      </>
    );
  }

  return (
    <>
      <PageHead title="Checkout" crumbs={[{ label: "Checkout" }]} />
      <form onSubmit={placeOrder} noValidate className="container-x grid gap-8 pt-8 lg:grid-cols-12 lg:gap-10">
        <div className="min-w-0 space-y-6 lg:col-span-7">
          <fieldset className="card p-4 sm:p-6">
            <legend className="sr-only">Contact</legend>
            <h2 className="mb-4 text-lg font-semibold">Contact details</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field id="name" label="Full name" error={errors.name}>
                <input id="co-name" autoComplete="name" value={form.name} onChange={set("name")} className="input" />
              </Field>
              <Field id="phone" label="Mobile number" error={errors.phone}>
                <div className="flex">
                  <span className="flex items-center rounded-l-lg border border-r-0 border-line bg-paper px-3 text-sm text-muted">+91</span>
                  <input id="co-phone" inputMode="numeric" autoComplete="tel-national" value={form.phone} onChange={set("phone")} className="input rounded-l-none" />
                </div>
              </Field>
              <Field id="email" label="Email (optional)" error={errors.email} className="sm:col-span-2">
                <input id="co-email" type="email" autoComplete="email" value={form.email} onChange={set("email")} className="input" />
              </Field>
            </div>
          </fieldset>

          <fieldset className="card p-4 sm:p-6">
            <legend className="sr-only">Delivery address</legend>
            <h2 className="mb-4 text-lg font-semibold">Delivery address</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field id="address" label="House no., building, street, area" error={errors.address} className="sm:col-span-2">
                <textarea id="co-address" rows={2} autoComplete="street-address" value={form.address} onChange={set("address")} className="input resize-none" />
              </Field>
              <Field id="landmark" label="Landmark (optional)" className="sm:col-span-2">
                <input id="co-landmark" value={form.landmark} onChange={set("landmark")} className="input" />
              </Field>
              <Field id="city" label="City" error={errors.city}>
                <input id="co-city" autoComplete="address-level2" value={form.city} onChange={set("city")} className="input" />
              </Field>
              <Field id="pincode" label="Pincode" error={errors.pincode}>
                <input id="co-pincode" inputMode="numeric" autoComplete="postal-code" value={form.pincode} onChange={set("pincode")} className="input" />
              </Field>
              <Field id="state" label="State" error={errors.state} className="sm:col-span-2">
                <select id="co-state" value={form.state} onChange={set("state")} className="input">
                  <option value="">Select state</option>
                  {INDIAN_STATES.map((s) => (
                    <option key={s}>{s}</option>
                  ))}
                </select>
              </Field>
              <Field id="note" label="Order note (optional)" className="sm:col-span-2">
                <input id="co-note" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Anything we should know for delivery?" className="input" />
              </Field>
            </div>
          </fieldset>

          <fieldset className="card p-4 sm:p-6">
            <legend className="sr-only">Payment</legend>
            <h2 className="mb-4 text-lg font-semibold">Payment</h2>
            <label className="flex cursor-pointer items-start gap-3 rounded-lg border-2 border-ink bg-brand-50 p-4">
              <input type="radio" checked readOnly className="mt-1 accent-ink" />
              <span className="min-w-0">
                <span className="flex items-center gap-2 font-semibold">
                  <Banknote className="h-4 w-4" /> Cash on Delivery
                </span>
                <span className="mt-0.5 block text-sm text-muted">Pay in cash or UPI when the order reaches you.</span>
              </span>
            </label>
          </fieldset>
        </div>

        {/* Summary */}
        <aside className="min-w-0 lg:col-span-5">
          <div className="card p-4 sm:p-6 lg:sticky lg:top-24">
            <h2 className="mb-4 text-lg font-semibold">Order summary</h2>
            <ul className="divide-y divide-line">
              {lines.map((l) => (
                <li key={l.key} className="flex gap-3 py-3 first:pt-0">
                  <div className="relative h-16 w-16 shrink-0 overflow-hidden rounded-lg border border-line bg-paper">
                    <Img src={l.image} alt="" sizes="64px" />
                    <span className="absolute -top-0 -right-0 flex h-5 min-w-5 items-center justify-center rounded-bl-md bg-ink px-1 text-[11px] font-bold text-white">{l.qty}</span>
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="line-clamp-2 text-sm font-medium">{l.name}</p>
                    {l.variant && <p className="text-xs text-muted">{l.variant}</p>}
                    {l.gifts?.map((g) => (
                      <p key={g} className="text-xs text-rose-700">Free: {g}</p>
                    ))}
                  </div>
                  <p className="shrink-0 text-sm font-semibold">{inr(l.price * l.qty)}</p>
                </li>
              ))}
            </ul>

            <div className="mt-4 border-t border-line pt-4">
              {coupon ? (
                <div className="flex items-center justify-between gap-2 rounded-lg bg-emerald-50 px-3 py-2.5 text-sm">
                  <span className="flex min-w-0 items-center gap-2 font-medium text-ok">
                    <Tag className="h-4 w-4 shrink-0" />
                    <span className="truncate">{coupon.code} applied</span>
                  </span>
                  <button type="button" onClick={() => setCoupon(null)} className="p-1 text-muted hover:text-ink" aria-label="Remove coupon">
                    <X className="h-4 w-4" />
                  </button>
                </div>
              ) : (
                <div className="flex gap-2">
                  <input
                    value={couponInput}
                    onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        applyCoupon();
                      }
                    }}
                    placeholder="Coupon code"
                    className="input py-2 uppercase"
                    aria-label="Coupon code"
                  />
                  <button type="button" onClick={applyCoupon} disabled={couponLoading || !couponInput.trim()} className="btn-outline shrink-0 px-4 py-2">
                    {couponLoading ? <Spinner /> : "Apply"}
                  </button>
                </div>
              )}
              {couponMsg && <p className="mt-2 text-xs text-err">{couponMsg}</p>}
            </div>

            <dl className="mt-4 space-y-2 border-t border-line pt-4 text-sm">
              <Row label="Subtotal" value={inr(subtotal)} />
              {t.discount > 0 && <Row label="Discount" value={`− ${inr(t.discount)}`} className="text-ok" />}
              <Row label="Delivery" value={t.shipping === 0 ? "Free" : inr(t.shipping)} />
              <div className="flex justify-between border-t border-line pt-3 text-base font-bold">
                <dt>Total</dt>
                <dd>{inr(t.total)}</dd>
              </div>
            </dl>

            {serverError && <p className="mt-4 rounded-lg bg-rose-50 px-3 py-2.5 text-sm text-err">{serverError}</p>}

            <button type="submit" disabled={placing} className="btn-primary mt-5 w-full py-4 text-base">
              {placing ? (
                <>
                  <Spinner /> Placing order...
                </>
              ) : (
                <>Place order · {inr(t.total)}</>
              )}
            </button>
            <p className="mt-3 flex items-center justify-center gap-1.5 text-xs text-muted">
              <Lock className="h-3.5 w-3.5" /> Your details are only used to deliver this order
            </p>
          </div>
        </aside>
      </form>
    </>
  );
}

function Field({ id, label, error, className = "", children }) {
  return (
    <div className={`min-w-0 ${className}`}>
      <label htmlFor={`co-${id}`} className="label">
        {label}
      </label>
      {children}
      {error && <p className="mt-1 text-xs text-err">{error}</p>}
    </div>
  );
}

function Row({ label, value, className = "" }) {
  return (
    <div className={`flex justify-between gap-3 ${className}`}>
      <dt className="text-muted">{label}</dt>
      <dd className="font-medium">{value}</dd>
    </div>
  );
}
