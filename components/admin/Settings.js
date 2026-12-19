"use client";

import { useEffect, useState } from "react";
import { X, Plus } from "lucide-react";
import { useStore } from "../store/context";
import { addCategoryName, api } from "./api";
import { AdminHead, Loading, ErrorBox, Toggle } from "./shared";
import { Spinner } from "../store/ui";

export default function Settings() {
  const { notify, reloadSettings } = useStore();
  const [s, setS] = useState(null);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [newCat, setNewCat] = useState("");

  useEffect(() => {
    api("settings")
      .then((d) => setS(d.settings))
      .catch((e) => setError(e.message));
  }, []);

  if (error && !s) return <ErrorBox error={error} />;
  if (!s) return <Loading />;

  const set = (k) => (e) => setS((x) => ({ ...x, [k]: e.target.value }));

  async function save(e) {
    e.preventDefault();
    setSaving(true);
    try {
      const d = await api("settings", { method: "PUT", body: s });
      setS(d.settings);
      reloadSettings?.();
      notify("Settings saved. The store updates in a few seconds.");
    } catch (err) {
      notify(err.message, "err");
    } finally {
      setSaving(false);
    }
  }

  function addCat() {
    const res = addCategoryName(s.categories, newCat);
    if (res.error) {
      notify(res.error, "err");
      return;
    }
    if (res.existing) {
      notify(`Category "${res.existing}" already exists`, "err");
      return;
    }
    setS((x) => ({ ...x, categories: res.next }));
    setNewCat("");
  }

  return (
    <form onSubmit={save}>
      <AdminHead
        title="Settings"
        subtitle="Store details, delivery charges and categories"
        actions={
          <button type="submit" className="btn-primary py-2" disabled={saving}>
            {saving ? <Spinner /> : "Save settings"}
          </button>
        }
      />
      <div className="grid gap-5 lg:grid-cols-2">
        <Card title="Store">
          <Field label="Store name"><input value={s.storeName} onChange={set("storeName")} className="input" /></Field>
          <Field label="Tagline"><input value={s.tagline} onChange={set("tagline")} className="input" /></Field>
          <Field label="Announcement bar" hint="Shown at the very top of every page. Leave empty to hide.">
            <textarea rows={2} value={s.announcement} onChange={set("announcement")} className="input resize-y" />
          </Field>
        </Card>

        <Card title="Contact">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Phone"><input value={s.phone} onChange={set("phone")} className="input" /></Field>
            <Field label="Second phone"><input value={s.phone2} onChange={set("phone2")} className="input" /></Field>
          </div>
          <Field label="WhatsApp number" hint="With country code, no + or spaces. Example: 919097968671">
            <input value={s.whatsapp} onChange={set("whatsapp")} className="input" />
          </Field>
          <Field label="Email"><input type="email" value={s.email} onChange={set("email")} className="input" /></Field>
          <Field label="Address"><textarea rows={2} value={s.address} onChange={set("address")} className="input resize-y" /></Field>
        </Card>

        <Card title="Delivery & checkout">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Delivery charge (₹)"><input type="number" min={0} value={s.shippingFee} onChange={set("shippingFee")} className="input" /></Field>
            <Field label="Free delivery above (₹)" hint="0 = always charge delivery"><input type="number" min={0} value={s.freeShippingAbove} onChange={set("freeShippingAbove")} className="input" /></Field>
          </div>
          <label className="flex items-center justify-between gap-3 rounded-lg border border-line p-3 text-sm">
            <span>
              <span className="font-medium">Cash on Delivery</span>
              <span className="block text-xs text-muted">Turn off together with online payment to pause new orders</span>
            </span>
            <Toggle checked={s.codEnabled} onChange={(v) => setS((x) => ({ ...x, codEnabled: v }))} label="Accept orders" />
          </label>
          <div className="rounded-lg border border-line p-3 text-sm">
            <p className="font-medium">Default payment option at checkout</p>
            <p className="mb-2.5 text-xs text-muted">Which option is pre-selected (and shown first) when a customer opens checkout</p>
            <div className="grid gap-2 xs:grid-cols-2">
              {[
                ["COD", "Cash on Delivery"],
                ["ONLINE", "Pay Online (Prepaid)"],
              ].map(([val, label]) => {
                const active = (s.defaultPaymentMethod || "COD") === val;
                return (
                  <label
                    key={val}
                    className={`flex cursor-pointer items-center gap-2 rounded-lg border-2 px-3 py-2 text-sm font-medium transition-colors ${
                      active ? "border-ink bg-brand-50 text-ink" : "border-line bg-white text-ink-2 hover:border-ink/30"
                    }`}
                  >
                    <input
                      type="radio"
                      name="default-payment"
                      checked={active}
                      onChange={() => setS((x) => ({ ...x, defaultPaymentMethod: val }))}
                      className="accent-ink"
                    />
                    <span>{label}</span>
                  </label>
                );
              })}
            </div>
            {(s.defaultPaymentMethod || "COD") === "ONLINE" && !s.onlinePaymentEnabled && (
              <p className="mt-2 text-xs text-amber-800">Online payment is currently off below, so checkout will fall back to COD until you enable it.</p>
            )}
          </div>
          <label className="flex items-center justify-between gap-3 rounded-lg border border-line p-3 text-sm">
            <span>
              <span className="font-medium">“You might also like” at checkout</span>
              <span className="block text-xs text-muted">Shows the products picked for each cart item (Products → edit → You might also like)</span>
            </span>
            <Toggle checked={s.checkoutSuggestions !== false} onChange={(v) => setS((x) => ({ ...x, checkoutSuggestions: v }))} label="You might also like at checkout" />
          </label>
        </Card>

        <Card title="Online payment (PayU)">
          {!s.payuReady && (
            <p className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-900">
              PayU keys are not set on the server. Add PAYU_KEY and PAYU_SALT in Vercel → Settings → Environment Variables, then redeploy.
            </p>
          )}
          {s.payuReady && (
            <p className="rounded-lg bg-emerald-50 px-3 py-2 text-xs text-emerald-900">
              PayU is connected ({s.payuMode === "test" ? "TEST mode" : "LIVE mode"}). Webhook URL for PayU Dashboard: <b className="break-all">{typeof window !== "undefined" ? window.location.origin : ""}/api/payu/webhook</b>
            </p>
          )}
          <label className="flex items-center justify-between gap-3 rounded-lg border border-line p-3 text-sm">
            <span>
              <span className="font-medium">Accept online payment</span>
              <span className="block text-xs text-muted">UPI, cards, net banking and wallets through PayU</span>
            </span>
            <Toggle checked={!!s.onlinePaymentEnabled} onChange={(v) => setS((x) => ({ ...x, onlinePaymentEnabled: v }))} label="Accept online payment" />
          </label>
          <Field label="Extra discount for online payment (%)" hint="0 = no extra discount. Automatically applied and shown in Order Summary when customer picks Pay Online.">
            <input type="number" min={0} max={50} value={s.prepaidDiscountPercent} onChange={set("prepaidDiscountPercent")} className="input" />
          </Field>
          <Field
            label="Prepaid offer badge text (Pay Online button)"
            hint='e.g. "Pay Online & Get Extra 5% OFF" or "Free Express Delivery". Shown as a colorful blinking badge on the Pay Online option.'
          >
            <input
              value={s.prepaidOfferText || ""}
              maxLength={100}
              onChange={(e) => setS((x) => ({ ...x, prepaidOfferText: e.target.value }))}
              placeholder="Pay Online & Get Extra 5% OFF"
              className="input"
            />
          </Field>
          {Number(s.prepaidDiscountPercent || 0) === 0 && /%|off|discount/i.test(s.prepaidOfferText || "") && (
            <p className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-900">
              <strong>Note:</strong> Your “Extra discount for online payment (%)” above is currently <b>0%</b>. Set it to e.g. <b>5</b> so the discount is actually deducted from the customer&apos;s order total!
            </p>
          )}
          <label className="flex items-center justify-between gap-3 rounded-lg border border-line p-3 text-sm">
            <span>
              <span className="font-medium">COD Booking Amount</span>
              <span className="block text-xs text-muted">Cash on Delivery customers pay a booking amount online first; the rest is collected on delivery. Cuts fake COD orders.</span>
            </span>
            <Toggle checked={!!s.codAdvanceEnabled} onChange={(v) => setS((x) => ({ ...x, codAdvanceEnabled: v }))} label="COD Booking Amount" />
          </label>
          {s.codAdvanceEnabled && <BookingSettings s={s} setS={setS} />}
        </Card>

        <Card title="Delivery estimate">
          <p className="-mt-1 text-xs text-muted">Shown as a timeline on the product and checkout pages: Ordered → Shipped → Delivered.</p>
          <div className="grid gap-4 xs:grid-cols-3">
            <Field label="Ships in (days)"><input type="number" min={0} max={10} value={s.dispatchDays} onChange={set("dispatchDays")} className="input" /></Field>
            <Field label="Delivered from (days)"><input type="number" min={1} max={30} value={s.deliveryMinDays} onChange={set("deliveryMinDays")} className="input" /></Field>
            <Field label="Delivered by (days)"><input type="number" min={1} max={30} value={s.deliveryMaxDays} onChange={set("deliveryMaxDays")} className="input" /></Field>
          </div>
        </Card>

        <Card title="Checkout offer pop-up">
          <label className="flex items-center justify-between gap-3 rounded-lg border border-line p-3 text-sm">
            <span>
              <span className="font-medium">Show the offer pop-up at checkout</span>
              <span className="block text-xs text-muted">Customer enters mobile (and email) to unlock a coupon. Numbers appear in Subscribers → Offer leads.</span>
            </span>
            <Toggle checked={!!s.offerPopupEnabled} onChange={(v) => setS((x) => ({ ...x, offerPopupEnabled: v }))} label="Show offer pop-up" />
          </label>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Coupon code to give" hint="Create it first in Coupons, e.g. ROADSRIDE80">
              <input value={s.offerPopupCode} onChange={(e) => setS((x) => ({ ...x, offerPopupCode: e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "") }))} className="input font-mono uppercase" />
            </Field>
            <Field label="Headline"><input value={s.offerPopupTitle} maxLength={40} onChange={set("offerPopupTitle")} className="input" placeholder="Get ₹80 OFF" /></Field>
            <Field label="Small text" className="sm:col-span-2"><input value={s.offerPopupText} maxLength={100} onChange={set("offerPopupText")} className="input" /></Field>
          </div>
        </Card>

        <Card title="Reviews">
          <label className="flex items-center justify-between gap-3 rounded-lg border border-line p-3 text-sm">
            <span>
              <span className="font-medium">Only logged-in customers can write reviews</span>
              <span className="block text-xs text-muted">Customers log in with a one-time code on their mobile or email. Stops fake and spam reviews.</span>
            </span>
            <Toggle checked={!!s.reviewsRequireLogin} onChange={(v) => setS((x) => ({ ...x, reviewsRequireLogin: v }))} label="Require login for reviews" />
          </label>
          {s.reviewsRequireLogin && !s.otpEmail && !s.otpSms && (
            <p className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-900">
              No way to send login codes is set up yet, so reviews stay open to everyone for now. Add the Gmail address and App Password below and save.
            </p>
          )}
          <LoginEmail s={s} setS={setS} />
          {(s.otpEmail || s.otpSms) && (
            <p className="rounded-lg bg-emerald-50 px-3 py-2 text-xs text-emerald-900">
              Login codes can be sent by: {[s.otpSms && "SMS", s.otpEmail && "email"].filter(Boolean).join(" and ")}.
            </p>
          )}
          <label className="flex items-center justify-between gap-3 rounded-lg border border-line p-3 text-sm">
            <span>
              <span className="font-medium">Publish new reviews automatically</span>
              <span className="block text-xs text-muted">Off (recommended): new customer reviews wait in Admin → Reviews until you approve them</span>
            </span>
            <Toggle checked={!!s.reviewsAutoApprove} onChange={(v) => setS((x) => ({ ...x, reviewsAutoApprove: v }))} label="Publish reviews automatically" />
          </label>
        </Card>

        <Card title="Shipping & return policy">
          <p className="-mt-1 text-xs text-muted">Shown as the last fold-out section on every product page. Leave the text empty to hide it.</p>
          <Field label="Section title"><input value={s.policyTitle || ""} maxLength={80} onChange={set("policyTitle")} className="input" placeholder="Shipping & Return Policy" /></Field>
          <Field label="Text" hint="Empty line = new paragraph. Start lines with - to make a list.">
            <textarea rows={6} value={s.policyText || ""} onChange={set("policyText")} className="input resize-y" placeholder={"- Free delivery on orders above ₹1000\n- Dispatched within 1 day\n- 10-day easy returns"} />
          </Field>
        </Card>

        <Card title="Social links">
          <Field label="Instagram URL"><input value={s.instagram} onChange={set("instagram")} className="input" placeholder="https://instagram.com/..." /></Field>
          <Field label="Facebook URL"><input value={s.facebook} onChange={set("facebook")} className="input" placeholder="https://facebook.com/..." /></Field>
          <Field label="YouTube URL"><input value={s.youtube} onChange={set("youtube")} className="input" placeholder="https://youtube.com/..." /></Field>
        </Card>

        <Card title="Categories" className="lg:col-span-2">
          <div className="flex flex-wrap gap-2">
            {s.categories.map((c, i) => (
              <span key={c} className="inline-flex items-center gap-1 rounded-full border border-line bg-paper py-1 pr-1 pl-3 text-sm">
                {c}
                <button
                  type="button"
                  onClick={() => setS((x) => ({ ...x, categories: x.categories.filter((_, j) => j !== i) }))}
                  className="flex h-6 w-6 items-center justify-center rounded-full text-muted hover:bg-rose-100 hover:text-err"
                  aria-label={`Remove ${c}`}
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </span>
            ))}
          </div>
          <div className="flex gap-2">
            <input
              value={newCat}
              onChange={(e) => setNewCat(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  addCat();
                }
              }}
              placeholder="New category name"
              className="input"
            />
            <button type="button" onClick={addCat} className="btn-outline shrink-0 py-2">
              <Plus className="h-4 w-4" /> Add
            </button>
          </div>
          <p className="text-xs text-muted">Removing a category does not delete its products. Assign them a new category from the product page.</p>
        </Card>
      </div>
    </form>
  );
}

function Card({ title, children, className = "" }) {
  return (
    <section className={`card min-w-0 space-y-4 p-4 sm:p-5 ${className}`}>
      <h2 className="font-semibold">{title}</h2>
      {children}
    </section>
  );
}

function Field({ label, hint, className = "", children }) {
  return (
    <label className={`block min-w-0 ${className}`}>
      <span className="label">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-xs text-muted">{hint}</span>}
    </label>
  );
}

// Which products need the COD booking amount, and how much it is for each order size.
function BookingSettings({ s, setS }) {
  const slabs = Array.isArray(s.codAdvanceSlabs) ? s.codAdvanceSlabs : [];
  const setSlabs = (next) => setS((x) => ({ ...x, codAdvanceSlabs: next }));
  const edit = (i, k, v) => setSlabs(slabs.map((r, j) => (j === i ? { ...r, [k]: v } : r)));
  const last = slabs.reduce((m, r) => Math.max(m, Number(r.upTo) || 0), 0);
  const addSlab = () => setSlabs([...slabs, { upTo: last ? last + 1000 : 999, amount: "" }]);

  return (
    <div className="space-y-4 rounded-lg border border-line bg-paper/60 p-3">
      <fieldset>
        <legend className="label">Apply to</legend>
        <div className="grid gap-2 xs:grid-cols-2">
          {[
            [false, "Only chosen products", "Turn on “COD Booking Amount” in Products"],
            [true, "All products", "Every Cash on Delivery order"],
          ].map(([v, title, hint]) => (
            <label key={title} className={`flex cursor-pointer gap-2 rounded-lg border-2 bg-white p-2.5 text-sm ${!!s.codAdvanceAllProducts === v ? "border-ink" : "border-line"}`}>
              <input type="radio" name="cod-scope" checked={!!s.codAdvanceAllProducts === v} onChange={() => setS((x) => ({ ...x, codAdvanceAllProducts: v }))} className="mt-0.5 accent-ink" />
              <span className="min-w-0">
                <span className="block font-medium">{title}</span>
                <span className="block text-xs text-muted">{hint}</span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      <div>
        <p className="label">Booking amount by order total</p>
        {slabs.length > 0 && (
          <ul className="mb-2 space-y-2">
            {slabs.map((r, i) => (
              <li key={i} className="flex items-end gap-2">
                <label className="min-w-0 flex-1">
                  <span className="mb-1 block text-xs text-muted">Order up to (₹)</span>
                  <input type="number" min={1} value={r.upTo} onChange={(e) => edit(i, "upTo", e.target.value)} className="input" />
                </label>
                <label className="min-w-0 flex-1">
                  <span className="mb-1 block text-xs text-muted">Booking (₹)</span>
                  <input type="number" min={1} max={5000} value={r.amount} onChange={(e) => edit(i, "amount", e.target.value)} className="input" />
                </label>
                <button type="button" onClick={() => setSlabs(slabs.filter((_, j) => j !== i))} className="mb-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-muted hover:bg-rose-50 hover:text-err" aria-label="Remove this amount">
                  <X className="h-4 w-4" />
                </button>
              </li>
            ))}
          </ul>
        )}
        <label className="block">
          <span className="mb-1 block text-xs text-muted">{last ? `Orders above ₹${last} (₹)` : "Booking amount for every order (₹)"}</span>
          <input type="number" min={1} max={5000} value={s.codAdvanceAmount} onChange={(e) => setS((x) => ({ ...x, codAdvanceAmount: e.target.value }))} className="input" />
        </label>
        {slabs.length < 10 && (
          <button type="button" onClick={addSlab} className="mt-2 inline-flex items-center gap-1 text-sm font-semibold hover:underline">
            <Plus className="h-4 w-4" /> Add amount for an order range
          </button>
        )}
        <p className="mt-1 text-xs text-muted">Example: up to ₹999 → ₹99, up to ₹1999 → ₹149, above ₹1999 → ₹199.</p>
      </div>
    </div>
  );
}

// Gmail account that sends customers their login codes.
function LoginEmail({ s, setS }) {
  const { notify } = useStore();
  const [testing, setTesting] = useState(false);
  async function test() {
    setTesting(true);
    try {
      const d = await api("settings/test-email", { method: "POST" });
      notify(`Test email sent to ${d.to}`);
    } catch (e) {
      notify(e.message, "err");
    } finally {
      setTesting(false);
    }
  }
  return (
    <div className="space-y-3 rounded-lg border border-line p-3">
      <div>
        <p className="text-sm font-medium">Email for login codes</p>
        <p className="text-xs text-muted">A Gmail address with 2-Step Verification on, and an App Password from myaccount.google.com/apppasswords.</p>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Gmail address">
          <input type="email" value={s.smtpUser || ""} onChange={(e) => setS((x) => ({ ...x, smtpUser: e.target.value }))} placeholder="info.roadsride@gmail.com" className="input" autoComplete="off" />
        </Field>
        <Field label="App Password" hint={s.smtpPassSet ? "Saved. Leave empty to keep it." : "16 letters, spaces are fine"}>
          <input
            type="password"
            value={s.smtpPass || ""}
            onChange={(e) => setS((x) => ({ ...x, smtpPass: e.target.value }))}
            placeholder={s.smtpPassSet ? "•••• •••• •••• ••••" : "abcd efgh ijkl mnop"}
            className="input"
            autoComplete="new-password"
          />
        </Field>
      </div>
      {s.smtpPassSet && s.smtpUser && (
        <button type="button" onClick={test} disabled={testing} className="btn-outline px-4 py-2 text-sm">
          {testing ? <Spinner /> : "Send test email"}
        </button>
      )}
    </div>
  );
}
