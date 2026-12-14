"use client";

import { useState } from "react";
import { Mail, MapPin, Phone, MessageCircle, Clock } from "lucide-react";
import { useStore } from "./context";
import { PageHead, Spinner } from "./ui";

export default function Contact() {
  const { settings } = useStore();
  const [form, setForm] = useState({ name: "", phone: "", email: "", subject: "", message: "", website: "" });
  const [state, setState] = useState({ loading: false, ok: false, error: "" });
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: k === "phone" ? e.target.value.replace(/\D/g, "").slice(0, 10) : e.target.value }));

  async function submit(e) {
    e.preventDefault();
    setState({ loading: true, ok: false, error: "" });
    try {
      const r = await fetch("/api/contact", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(form) });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error);
      setState({ loading: false, ok: true, error: "" });
      setForm({ name: "", phone: "", email: "", subject: "", message: "", website: "" });
    } catch (err) {
      setState({ loading: false, ok: false, error: err.message || "Could not send" });
    }
  }

  const items = [
    settings.phone && { icon: Phone, label: "Call us", value: [settings.phone, settings.phone2].filter(Boolean).join(" / "), href: `tel:${settings.phone.replace(/\s/g, "")}` },
    settings.whatsapp && { icon: MessageCircle, label: "WhatsApp", value: "Chat with us", href: `https://wa.me/${settings.whatsapp}` },
    settings.email && { icon: Mail, label: "Email", value: settings.email, href: `mailto:${settings.email}` },
    settings.address && { icon: MapPin, label: "Address", value: settings.address, href: `https://maps.google.com/?q=${encodeURIComponent(settings.address)}` },
    { icon: Clock, label: "Support hours", value: "We reply within 24 hours" },
  ].filter(Boolean);

  return (
    <>
      <PageHead title="Contact us" subtitle="Questions about a product, your order or a return? We are happy to help." crumbs={[{ label: "Contact" }]} />
      <section className="container-x grid gap-8 pt-8 sm:pt-10 lg:grid-cols-12">
        <div className="min-w-0 space-y-3 lg:col-span-5">
          {items.map(({ icon: Icon, label, value, href }) => {
            const inner = (
              <>
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-brand-100">
                  <Icon className="h-5 w-5" />
                </span>
                <span className="min-w-0">
                  <span className="block text-xs text-muted">{label}</span>
                  <span className="block font-medium break-words">{value}</span>
                </span>
              </>
            );
            return href ? (
              <a key={label} href={href} target={href.startsWith("http") ? "_blank" : undefined} rel="noopener noreferrer" className="card flex items-center gap-3 p-4 transition-colors hover:border-ink/30">
                {inner}
              </a>
            ) : (
              <div key={label} className="card flex items-center gap-3 p-4">
                {inner}
              </div>
            );
          })}
        </div>

        <form onSubmit={submit} className="card min-w-0 p-4 sm:p-6 lg:col-span-7">
          <h2 className="mb-4 text-lg font-semibold">Send a message</h2>
          {state.ok ? (
            <div className="rounded-lg bg-emerald-50 p-4 text-sm text-ok">Thanks! Your message has been sent. We will get back to you soon.</div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="min-w-0">
                <label htmlFor="c-name" className="label">Name</label>
                <input id="c-name" required value={form.name} onChange={set("name")} className="input" />
              </div>
              <div className="min-w-0">
                <label htmlFor="c-phone" className="label">Mobile number</label>
                <input id="c-phone" inputMode="numeric" value={form.phone} onChange={set("phone")} className="input" />
              </div>
              <div className="min-w-0 sm:col-span-2">
                <label htmlFor="c-email" className="label">Email</label>
                <input id="c-email" type="email" value={form.email} onChange={set("email")} className="input" />
              </div>
              <div className="min-w-0 sm:col-span-2">
                <label htmlFor="c-subject" className="label">Subject</label>
                <input id="c-subject" value={form.subject} onChange={set("subject")} className="input" />
              </div>
              <div className="min-w-0 sm:col-span-2">
                <label htmlFor="c-msg" className="label">Message</label>
                <textarea id="c-msg" required rows={5} value={form.message} onChange={set("message")} className="input resize-y" />
              </div>
              <input type="text" tabIndex={-1} autoComplete="off" value={form.website} onChange={set("website")} className="hidden" aria-hidden="true" />
              {state.error && <p className="text-sm text-err sm:col-span-2">{state.error}</p>}
              <div className="sm:col-span-2">
                <button type="submit" className="btn-primary w-full sm:w-auto" disabled={state.loading}>
                  {state.loading ? <Spinner /> : "Send message"}
                </button>
              </div>
            </div>
          )}
        </form>
      </section>
    </>
  );
}
