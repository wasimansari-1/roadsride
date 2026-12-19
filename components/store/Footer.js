"use client";

import { useState } from "react";
import { Mail, MapPin, Phone } from "lucide-react";
import { useStore } from "./context";
import { Logo, Spinner } from "./ui";

export default function Footer() {
  const { settings } = useStore();
  const year = new Date().getFullYear();

  return (
    <footer className="mt-16 border-t border-line bg-white sm:mt-24">
      <div className="container-x grid gap-10 py-12 sm:grid-cols-2 sm:py-14 lg:grid-cols-12">
        <div className="lg:col-span-4">
          <Logo className="h-10 w-auto" />
          <p className="mt-4 max-w-sm text-sm leading-relaxed text-muted">
            RoadsRide makes car and bike accessories that are built to last, priced fairly and easy to use. Cash on Delivery across India.
          </p>
          <div className="mt-5 flex gap-2">
            {settings.instagram && <Social href={settings.instagram} label="Instagram" path="M12 2.2c3.2 0 3.6 0 4.8.1 3.3.1 4.8 1.7 4.9 4.9.1 1.3.1 1.6.1 4.8s0 3.6-.1 4.8c-.1 3.2-1.7 4.8-4.9 4.9-1.3.1-1.6.1-4.8.1s-3.6 0-4.8-.1c-3.3-.1-4.8-1.7-4.9-4.9C2.2 15.6 2.2 15.2 2.2 12s0-3.6.1-4.8C2.4 3.9 3.9 2.4 7.2 2.3 8.4 2.2 8.8 2.2 12 2.2zm0 4.7a5.1 5.1 0 1 0 0 10.2 5.1 5.1 0 0 0 0-10.2zm0 8.4a3.3 3.3 0 1 1 0-6.6 3.3 3.3 0 0 1 0 6.6zm5.3-9.8a1.2 1.2 0 1 0 0 2.4 1.2 1.2 0 0 0 0-2.4z" />}
            {settings.facebook && <Social href={settings.facebook} label="Facebook" path="M13.5 21v-8h2.7l.4-3.2h-3.1V7.8c0-.9.3-1.5 1.6-1.5h1.7V3.4c-.3 0-1.3-.1-2.4-.1-2.4 0-4 1.5-4 4.1v2.4H7.7V13h2.7v8h3.1z" />}
            {settings.youtube && <Social href={settings.youtube} label="YouTube" path="M21.6 7.2a2.5 2.5 0 0 0-1.8-1.8C18.2 5 12 5 12 5s-6.2 0-7.8.4A2.5 2.5 0 0 0 2.4 7.2 26 26 0 0 0 2 12a26 26 0 0 0 .4 4.8 2.5 2.5 0 0 0 1.8 1.8C5.8 19 12 19 12 19s6.2 0 7.8-.4a2.5 2.5 0 0 0 1.8-1.8A26 26 0 0 0 22 12a26 26 0 0 0-.4-4.8zM10 15V9l5.2 3L10 15z" />}
          </div>
        </div>

        <FooterCol title="Shop" className="lg:col-span-2">
          <FLink href="/shop">All products</FLink>
          {settings.categories.map((c) => (
            <FLink key={c} href={`/shop?cat=${encodeURIComponent(c)}`}>{c}</FLink>
          ))}
        </FooterCol>

        <FooterCol title="Help" className="lg:col-span-2">
          <FLink href="/track">Track order</FLink>
          <FLink href="/policy/shipping">Shipping policy</FLink>
          <FLink href="/policy/refund">Returns &amp; refunds</FLink>
          <FLink href="/policy/privacy">Privacy policy</FLink>
          <FLink href="/policy/terms">Terms &amp; conditions</FLink>
        </FooterCol>

        <FooterCol title="Contact" className="lg:col-span-4">
          {settings.phone && (
            <a href={`tel:${settings.phone.replace(/\s/g, "")}`} className="flex items-start gap-2.5 text-sm text-ink-2 hover:text-ink">
              <Phone className="mt-0.5 h-4 w-4 shrink-0" />
              <span>
                {settings.phone}
                {settings.phone2 && <span className="block">{settings.phone2}</span>}
              </span>
            </a>
          )}
          {settings.email && (
            <a href={`mailto:${settings.email}`} className="flex items-start gap-2.5 text-sm break-all text-ink-2 hover:text-ink">
              <Mail className="mt-0.5 h-4 w-4 shrink-0" />
              {settings.email}
            </a>
          )}
          {settings.address && (
            <p className="flex items-start gap-2.5 text-sm text-ink-2">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0" />
              {settings.address}
            </p>
          )}
          <Newsletter />
        </FooterCol>
      </div>
      <div className="border-t border-line">
        <div className="container-x flex flex-col items-center justify-between gap-2 py-5 text-center text-xs text-muted sm:flex-row sm:text-left">
          <p>© {year} RoadsRide. All rights reserved.</p>
          <p>Cash on Delivery · Delivery across India</p>
        </div>
      </div>
    </footer>
  );
}

function FooterCol({ title, children, className = "" }) {
  return (
    <div className={`min-w-0 ${className}`}>
      <h3 className="mb-4 text-sm font-semibold">{title}</h3>
      <div className="flex flex-col gap-2.5">{children}</div>
    </div>
  );
}

function FLink({ href, children }) {
  return (
    <a href={href} className="w-fit text-sm text-muted hover:text-ink">
      {children}
    </a>
  );
}

function Social({ href, label, path }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" aria-label={label} className="flex h-9 w-9 items-center justify-center rounded-lg border border-line text-ink-2 hover:border-ink/40 hover:text-ink">
      <svg viewBox="0 0 24 24" className="h-4 w-4" fill="currentColor" aria-hidden="true">
        <path d={path} />
      </svg>
    </a>
  );
}

function Newsletter() {
  const [email, setEmail] = useState("");
  const [state, setState] = useState({ loading: false, msg: "", ok: false });

  async function submit(e) {
    e.preventDefault();
    setState({ loading: true, msg: "", ok: false });
    try {
      const r = await fetch("/api/subscribe", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email }) });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error);
      setEmail("");
      setState({ loading: false, msg: "Thanks, you are subscribed.", ok: true });
    } catch (err) {
      setState({ loading: false, msg: err.message || "Something went wrong", ok: false });
    }
  }

  return (
    <form onSubmit={submit} className="mt-3">
      <label htmlFor="nl-email" className="mb-2 block text-sm font-medium">
        Get offers and new launches
      </label>
      <div className="flex gap-2">
        <input id="nl-email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Your email" className="input py-2" />
        <button type="submit" className="btn-primary shrink-0 px-4 py-2" disabled={state.loading}>
          {state.loading ? <Spinner /> : "Join"}
        </button>
      </div>
      {state.msg && <p className={`mt-2 text-xs ${state.ok ? "text-ok" : "text-err"}`}>{state.msg}</p>}
    </form>
  );
}
