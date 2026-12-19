"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { Banknote, CircleCheck, CreditCard, Lock, Minus, Plus, ShieldCheck, Tag, X } from "lucide-react";
import { goToPayU } from "@/lib/pay-redirect";
import { useStore } from "./context";
import { Img, Spinner, PageHead } from "./ui";
import { DeliveryTimeline } from "./Delivery";
import { checkoutSuggestions } from "@/lib/related";
import { COUPON_KEY, offersFor } from "./Offers";
import { inr, INDIAN_STATES } from "@/lib/format";
import { computeTotals, couponProblem, couponText, codMethod } from "@/lib/pricing";
import { stateFromPincodePrefix } from "@/lib/pincode";

const ADDED_HERE_KEY = "rr_checkout_added";
const OfferPopup = dynamic(() => import("./OfferPopup"), { ssr: false });

const ADDR_KEY = "rr_address_v1";
const EMPTY = { name: "", phone: "", email: "", address: "", landmark: "", city: "", state: "", pincode: "" };

export default function Checkout() {
  const { lines, subtotal, settings, go, clearCart, notify, offers, products, addToCart, choosePack, setQty, removeItem } = useStore();
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [note, setNote] = useState("");
  const [couponInput, setCouponInput] = useState("");
  const [coupon, setCoupon] = useState(null);
  const [couponMsg, setCouponMsg] = useState("");
  const [couponLoading, setCouponLoading] = useState(false);
  const [placing, setPlacing] = useState(false);
  const [serverError, setServerError] = useState("");
  const [pinBusy, setPinBusy] = useState(false);
  const pinAbort = useRef(null);
  const lastAutoCity = useRef("");

  const lookupPincode = useCallback(async (pin) => {
    if (!/^[1-9]\d{5}$/.test(pin)) return;
    const instant = stateFromPincodePrefix(pin);
    if (instant) {
      setForm((f) => ({ ...f, state: instant }));
      setErrors((x) => (x.state ? { ...x, state: "" } : x));
    }
    pinAbort.current?.abort();
    const ctrl = new AbortController();
    pinAbort.current = ctrl;
    setPinBusy(true);
    try {
      const r = await fetch(`/api/pincode?code=${pin}`, { signal: ctrl.signal });
      const d = await r.json();
      if (!r.ok) return;
      setForm((f) => {
        const next = { ...f };
        if (d.state) next.state = d.state;
        if (d.city && (!f.city.trim() || f.city === lastAutoCity.current)) {
          next.city = d.city;
          lastAutoCity.current = d.city;
        }
        return next;
      });
      setErrors((x) => ({
        ...x,
        ...(d.state ? { state: "" } : {}),
        ...(d.city ? { city: "" } : {}),
      }));
    } catch {
      // Ignore abort / network errors; instant prefix state remains applied.
    } finally {
      if (pinAbort.current === ctrl) setPinBusy(false);
    }
  }, []);

  // Payment options decided by the admin's settings (online ones need the gateway keys on the server).
  // Cash on Delivery needs a booking amount when the cart has a product marked for it.
  const methods = useMemo(() => {
    const m = [];
    if (settings.codEnabled) m.push(codMethod(lines, settings));
    if (settings.onlinePaymentEnabled) m.push("ONLINE");
    if (settings.defaultPaymentMethod === "ONLINE" && m.includes("ONLINE")) {
      return ["ONLINE", ...m.filter((x) => x !== "ONLINE")];
    }
    return m;
  }, [lines, settings]);
  const [method, setMethod] = useState(methods[0] || "COD");
  // Adding or removing an item can switch COD to "COD + booking" and back.
  useEffect(() => {
    if (methods.length && !methods.includes(method)) setMethod(methods[0]);
  }, [methods, method]);

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(ADDR_KEY) || "null");
      if (saved) {
        setForm({ ...EMPTY, ...saved });
        if (/^[1-9]\d{5}$/.test(saved.pincode || "") && !saved.state) lookupPincode(saved.pincode);
      }
    } catch {}
    return () => pinAbort.current?.abort();
  }, [lookupPincode]);

  const t = useMemo(() => computeTotals(lines, settings, coupon, method), [lines, settings, coupon, method]);

  // Drop the coupon if the cart changes so that it no longer applies.
  useEffect(() => {
    const problem = couponProblem(lines, coupon);
    if (coupon && problem) {
      setCoupon(null);
      setCouponMsg(`${coupon.code} removed: ${problem}`);
    }
  }, [lines, coupon]);

  const applyCode = useCallback(
    async (raw, { quiet = false } = {}) => {
      const code = String(raw || "").trim().toUpperCase();
      if (!code) return false;
      setCouponLoading(true);
      setCouponMsg("");
      try {
        const r = await fetch("/api/coupon", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ code, lines: lines.map((l) => ({ slug: l.slug, price: l.price, qty: l.qty })) }),
        });
        const d = await r.json();
        if (!r.ok) throw new Error(d.error);
        setCoupon(d.coupon);
        setCouponInput("");
        try {
          localStorage.removeItem(COUPON_KEY);
        } catch {}
        if (!quiet) notify(`${d.coupon.code} applied`);
        return true;
      } catch (err) {
        if (!quiet) setCouponMsg(err.message || "Could not apply coupon");
        return false;
      } finally {
        setCouponLoading(false);
      }
    },
    [lines, notify]
  );

  // A code saved from a product page's "Offers" box is applied on arrival.
  const autoTried = useRef(false);
  useEffect(() => {
    if (autoTried.current || !lines.length) return;
    autoTried.current = true;
    let saved = "";
    try {
      saved = localStorage.getItem(COUPON_KEY) || "";
    } catch {}
    if (saved) applyCode(saved, { quiet: true });
  }, [lines.length, applyCode]);

  // Items the customer came to checkout with can't be removed here (only their quantity changes);
  // items added on this page from "You might also like" can. Kept per tab so a reload keeps it.
  const mainKeys = useRef(null);
  const [addedKeys, setAddedKeys] = useState([]);
  useEffect(() => {
    if (!lines.length) return;
    let saved = [];
    try {
      saved = JSON.parse(sessionStorage.getItem(ADDED_HERE_KEY) || "[]");
    } catch {}
    const keys = lines.map((l) => l.key);
    if (!mainKeys.current) mainKeys.current = new Set(keys.filter((k) => !saved.includes(k)));
    const added = keys.filter((k) => !mainKeys.current.has(k));
    setAddedKeys(added);
    try {
      sessionStorage.setItem(ADDED_HERE_KEY, JSON.stringify(added));
    } catch {}
  }, [lines]);

  const cartSlugs = lines.map((l) => l.slug);
  const available = offersFor(offers, cartSlugs).filter((o) => o.code !== coupon?.code);
  const suggestions = settings.checkoutSuggestions === false ? [] : checkoutSuggestions(cartSlugs, products);

  const set = (k) => (e) => {
    let v = e.target.value;
    if (k === "phone") v = v.replace(/\D/g, "").slice(0, 10);
    if (k === "pincode") {
      v = v.replace(/\D/g, "").slice(0, 6);
      if (v.length === 6) lookupPincode(v);
    }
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

  const applyCoupon = () => applyCode(couponInput);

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
          paymentMethod: method,
          items: lines.map((l) => ({ slug: l.slug, variant: l.variant, qty: l.qty })),
        }),
      });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || "Could not place the order");
      sessionStorage.setItem(
        `rr_order_${d.orderId}`,
        JSON.stringify({
          orderId: d.orderId,
          subtotal: d.subtotal ?? subtotal,
          discount: d.discount ?? t.discount,
          prepaidDiscount: d.prepaidDiscount ?? t.prepaidDiscount,
          shipping: d.shipping ?? t.shipping,
          total: d.total,
          paymentMethod: method,
          name: form.name,
          phone: form.phone,
          items: lines.map((l) => ({ name: l.name, qty: l.qty, price: l.price, image: l.image, variant: l.variant, gifts: l.gifts })),
        })
      );
      clearCart();
      if (d.pay) {
        goToPayU(d.pay); // the page leaves for PayU; PayU brings the customer back to the order page
        return;
      }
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
              <Field id="email" label="Email (for order confirmation)" error={errors.email} className="sm:col-span-2">
                <input id="co-email" type="email" autoComplete="email" value={form.email} onChange={set("email")} placeholder="Optional — get order & unit details on email" className="input" />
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
                <div className="relative">
                  <input id="co-pincode" inputMode="numeric" autoComplete="postal-code" value={form.pincode} onChange={set("pincode")} className="input pr-9" />
                  {pinBusy && (
                    <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-muted">
                      <Spinner className="h-4 w-4" />
                    </span>
                  )}
                </div>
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

          <DeliveryTimeline settings={settings} />

          <fieldset className="card p-4 sm:p-6">
            <legend className="sr-only">Payment</legend>
            <h2 className="mb-4 text-lg font-semibold">Payment</h2>
            <div className="space-y-3">
              {methods.map((m) => {
                const on = method === m;
                const mt = computeTotals(lines, settings, coupon, m);
                const baseCodTotal = computeTotals(lines, settings, coupon, codMethod(lines, settings)).total;
                const onlineOffer = m === "ONLINE" ? ((settings.prepaidOfferText || "").trim() || (mt.prepaidDiscount > 0 ? `Pay Online & Get Extra ${settings.prepaidDiscountPercent}% OFF` : "")) : "";
                const hasOffer = m === "ONLINE" && (!!onlineOffer || mt.prepaidDiscount > 0);
                return (
                  <label
                    key={m}
                    className={`block cursor-pointer rounded-lg border-2 p-4 transition-all ${
                      hasOffer
                        ? on
                          ? "border-emerald-600 bg-gradient-to-r from-emerald-50 via-amber-50/70 to-brand-50 shadow-sm"
                          : "border-emerald-400/70 bg-gradient-to-r from-emerald-50/60 via-amber-50/40 to-white hover:border-emerald-600"
                        : on
                          ? "border-ink bg-brand-50"
                          : "border-line bg-white hover:border-ink/30"
                    }`}
                  >
                    <span className="flex items-start gap-3">
                      <input type="radio" name="pay" checked={on} onChange={() => setMethod(m)} className="mt-1 accent-emerald-600" />
                      <span className="min-w-0 flex-1">
                        <span className="flex flex-wrap items-center gap-x-2 gap-y-1.5 font-semibold">
                          {m === "ONLINE" ? (
                            <CreditCard className={`h-4 w-4 ${hasOffer ? "text-emerald-700" : ""}`} />
                          ) : m === "COD_ADVANCE" ? (
                            <CircleCheck className="h-4 w-4 text-ok" />
                          ) : (
                            <Banknote className="h-4 w-4" />
                          )}
                          {m === "ONLINE" ? "Pay online" : m === "COD_ADVANCE" ? "COD Booking Amount" : "Cash on Delivery"}
                          {onlineOffer && (
                            <span className="rr-pay-blink inline-flex items-center gap-1 rounded-full bg-gradient-to-r from-emerald-600 via-teal-500 to-amber-500 px-2.5 py-0.5 text-[11px] font-extrabold tracking-wide text-white shadow-sm">
                              ✨ {onlineOffer}
                            </span>
                          )}
                          {m === "ONLINE" && mt.prepaidDiscount > 0 && (
                            <span className="rounded-md bg-emerald-100 px-2 py-0.5 text-[11px] font-bold text-emerald-800">
                              Save {inr(mt.prepaidDiscount)}
                            </span>
                          )}
                          <span className="ml-auto text-sm font-bold">
                            {m === "ONLINE" && mt.prepaidDiscount > 0 && baseCodTotal > mt.total && (
                              <span className="mr-1.5 text-xs font-normal text-muted line-through">{inr(baseCodTotal)}</span>
                            )}
                            <span className={m === "ONLINE" && mt.prepaidDiscount > 0 ? "text-emerald-700" : ""}>{inr(mt.total)}</span>
                          </span>
                        </span>
                        <span className="mt-1 block text-sm text-muted">
                          {m === "ONLINE"
                            ? mt.prepaidDiscount > 0
                              ? `Pay ${inr(mt.total)} now (${settings.prepaidDiscountPercent}% online discount applied: −${inr(mt.prepaidDiscount)}) · UPI, cards, net banking.`
                              : "UPI, cards, net banking or wallets – secured by PayU."
                            : m === "COD_ADVANCE"
                              ? `Cash on Delivery – pay ${inr(mt.payNow)} booking amount online now, the rest when the order arrives.`
                              : "Pay in cash or UPI when the order reaches you."}
                        </span>
                      </span>
                    </span>
                    {on && m === "COD_ADVANCE" && (
                      <span className="mt-3 grid grid-cols-2 gap-2 text-sm">
                        <span className="rounded-lg border border-line bg-white px-3 py-2">
                          <span className="block text-[11px] font-semibold tracking-wide text-muted uppercase">Pay online now</span>
                          <b className="text-base">{inr(mt.payNow)}</b>
                        </span>
                        <span className="rounded-lg border border-line bg-white px-3 py-2">
                          <span className="block text-[11px] font-semibold tracking-wide text-muted uppercase">Pay on delivery</span>
                          <b className="text-base">{inr(mt.payLater)}</b>
                        </span>
                        <span className="col-span-2 text-xs text-muted">The booking amount is refunded if the order is cancelled.</span>
                      </span>
                    )}
                  </label>
                );
              })}
            </div>
          </fieldset>

          {suggestions.length > 0 && (
            <section className="card p-4 sm:p-6" aria-labelledby="co-more">
              <h2 id="co-more" className="mb-3 text-lg font-semibold">You might also like</h2>
              <ul className="divide-y divide-line">
                {suggestions.map((p) => (
                  <li key={p.slug} className="flex items-center gap-3 py-2.5 first:pt-0 last:pb-0">
                    <div className="relative h-14 w-14 shrink-0 overflow-hidden rounded-lg border border-line bg-paper">
                      <Img src={p.images?.[0]} alt="" sizes="56px" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="line-clamp-2 text-sm leading-snug font-medium">{p.name}</p>
                      <p className="mt-0.5 text-sm">
                        <b>{inr(p.price)}</b>
                        {p.mrp > p.price && <span className="ml-1.5 text-xs text-muted line-through">{inr(p.mrp)}</span>}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => (p.variants?.length ? choosePack(p) : addToCart(p, { open: false }))}
                      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-brand text-ink hover:bg-brand-600"
                      aria-label={`Add ${p.name}`}
                    >
                      <Plus className="h-4 w-4" strokeWidth={2.5} />
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          )}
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
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="line-clamp-2 text-sm font-medium">{l.name}</p>
                    {l.variant && <p className="text-xs text-muted">{l.variant}</p>}
                    {l.gifts?.map((g) => (
                      <p key={g} className="text-xs text-rose-700">Free: {g}</p>
                    ))}
                    <SummaryQty
                      line={l}
                      removable={addedKeys.includes(l.key)}
                      onChange={(q) => setQty(l.key, q)}
                      onRemove={() => {
                        removeItem(l.key);
                        notify(`Removed ${l.name}`);
                      }}
                    />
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
              {!coupon && available.length > 0 && (
                <ul className="mt-3 space-y-1.5">
                  {available.map((o) => (
                    <li key={o.code} className="flex items-center gap-2 rounded-lg border border-dashed border-brand-700/40 bg-brand-50 px-3 py-2 text-xs">
                      <span className="min-w-0 flex-1">
                        <span className="font-mono font-bold">{o.code}</span> · {o.description || couponText(o)}
                      </span>
                      <button type="button" disabled={couponLoading} onClick={() => applyCode(o.code)} className="shrink-0 font-semibold underline-offset-2 hover:underline">
                        Apply
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <dl className="mt-4 space-y-2 border-t border-line pt-4 text-sm">
              <Row label="Subtotal" value={inr(subtotal)} />
              {t.discount > 0 && <Row label={`Coupon discount${coupon?.code ? ` (${coupon.code})` : ""}`} value={`− ${inr(t.discount)}`} className="font-medium text-ok" />}
              {t.prepaidDiscount > 0 && (
                <Row
                  label={`Online payment discount (${settings.prepaidDiscountPercent}% off)`}
                  value={`− ${inr(t.prepaidDiscount)}`}
                  className="font-semibold text-ok"
                />
              )}
              <Row label="Delivery" value={t.shipping === 0 ? "Free" : inr(t.shipping)} />
              <div className="flex justify-between border-t border-line pt-3 text-base font-bold">
                <dt>Final Total</dt>
                <dd>
                  {t.prepaidDiscount + t.discount > 0 && (
                    <span className="mr-2 text-sm font-normal text-muted line-through">{inr(subtotal + t.shipping)}</span>
                  )}
                  {inr(t.total)}
                </dd>
              </div>
              {t.discount + t.prepaidDiscount > 0 && (
                <div className="rounded-lg bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800">
                  You save {inr(t.discount + t.prepaidDiscount)} on this order ({inr(subtotal + t.shipping)} → {inr(t.total)})
                </div>
              )}
              {method !== "ONLINE" && methods.includes("ONLINE") && settings.prepaidDiscountPercent > 0 && (
                <button
                  type="button"
                  onClick={() => setMethod("ONLINE")}
                  className="mt-2 flex w-full items-center justify-between rounded-lg border border-emerald-300 bg-emerald-50 px-3 py-2 text-left text-xs font-semibold text-emerald-800 hover:bg-emerald-100"
                >
                  <span>✨ Pay online &amp; save {inr(computeTotals(lines, settings, coupon, "ONLINE").prepaidDiscount)} ({settings.prepaidDiscountPercent}% OFF)</span>
                  <span className="underline">Switch</span>
                </button>
              )}
              {method === "COD_ADVANCE" && (
                <>
                  <Row label="Pay now (booking)" value={inr(t.payNow)} />
                  <Row label="Pay on delivery" value={inr(t.payLater)} />
                </>
              )}
            </dl>

            {serverError && <p className="mt-4 rounded-lg bg-rose-50 px-3 py-2.5 text-sm text-err">{serverError}</p>}

            <button type="submit" disabled={placing} className="btn-primary mt-5 w-full py-4 text-base">
              {placing ? (
                <>
                  <Spinner /> {t.payNow > 0 ? "Opening payment..." : "Placing order..."}
                </>
              ) : method === "ONLINE" ? (
                <>Pay {inr(t.payNow)} securely</>
              ) : method === "COD_ADVANCE" ? (
                <>Pay {inr(t.payNow)} & confirm COD</>
              ) : (
                <>Place order · {inr(t.total)}</>
              )}
            </button>
            <p className="mt-3 flex items-center justify-center gap-1.5 text-center text-xs text-muted">
              {t.payNow > 0 ? (
                <><ShieldCheck className="h-3.5 w-3.5 shrink-0" /> You will be taken to PayU to pay securely</>
              ) : (
                <><Lock className="h-3.5 w-3.5 shrink-0" /> Your details are only used to deliver this order</>
              )}
            </p>
          </div>
        </aside>
      </form>
      {settings.offerPopupEnabled && !coupon && <OfferPopup settings={settings} onApply={(code) => applyCode(code)} />}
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

// Small − / + control in the order summary; − on the last one removes the item.
function SummaryQty({ line, removable, onChange, onRemove }) {
  const max = Math.min(20, line.stock || 20);
  const atOne = line.qty <= 1;
  const btn = "flex h-8 w-8 items-center justify-center text-ink hover:bg-ink/5 disabled:opacity-40";
  return (
    <div className="mt-2 inline-flex h-8 items-center rounded-lg border border-line bg-white">
      <button
        type="button"
        onClick={() => (atOne ? onRemove() : onChange(line.qty - 1))}
        disabled={atOne && !removable}
        className={`${btn} ${atOne && removable ? "hover:text-err" : ""}`}
        aria-label={atOne ? `Remove ${line.name}` : "Decrease quantity"}
      >
        <Minus className="h-3.5 w-3.5" />
      </button>
      <span className="w-7 text-center text-sm font-semibold tabular-nums">{line.qty}</span>
      <button type="button" onClick={() => onChange(line.qty + 1)} disabled={line.qty >= max} className={btn} aria-label="Increase quantity">
        <Plus className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}
