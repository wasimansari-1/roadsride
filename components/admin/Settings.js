"use client";

import { useEffect, useState } from "react";
import { X, Plus } from "lucide-react";
import { useStore } from "../store/context";
import { api } from "./api";
import { AdminHead, Loading, ErrorBox, Toggle } from "./shared";
import { Spinner } from "../store/ui";

export default function Settings() {
  const { notify } = useStore();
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
      notify("Settings saved. The store updates in a few seconds.");
    } catch (err) {
      notify(err.message, "err");
    } finally {
      setSaving(false);
    }
  }

  function addCat() {
    const c = newCat.trim();
    if (!c || s.categories.includes(c)) return;
    setS((x) => ({ ...x, categories: [...x.categories, c] }));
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
              <span className="font-medium">Accept orders (Cash on Delivery)</span>
              <span className="block text-xs text-muted">Turn off to pause new orders</span>
            </span>
            <Toggle checked={s.codEnabled} onChange={(v) => setS((x) => ({ ...x, codEnabled: v }))} label="Accept orders" />
          </label>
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
              <span className="font-medium">Publish new reviews automatically</span>
              <span className="block text-xs text-muted">Off (recommended): new customer reviews wait in Admin → Reviews until you approve them</span>
            </span>
            <Toggle checked={!!s.reviewsAutoApprove} onChange={(v) => setS((x) => ({ ...x, reviewsAutoApprove: v }))} label="Publish reviews automatically" />
          </label>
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
