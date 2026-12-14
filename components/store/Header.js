"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Search, ShoppingBag, Menu, X, Phone, Truck, UserRound } from "lucide-react";
import { useStore } from "./context";
import { Logo, Img } from "./ui";
import { inr } from "@/lib/format";

const NAV = [
  { label: "Home", href: "#/", name: "home" },
  { label: "Shop", href: "#/shop", name: "shop" },
  { label: "Track Order", href: "#/track", name: "track" },
  { label: "About", href: "#/about", name: "about" },
  { label: "Contact", href: "#/contact", name: "contact" },
];

export default function Header() {
  const { settings, route, cartCount, setCartOpen, customer, channels, openAccount } = useStore();
  const [menuOpen, setMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);

  useEffect(() => {
    setMenuOpen(false);
    setSearchOpen(false);
  }, [route]);

  useEffect(() => {
    document.body.style.overflow = menuOpen || searchOpen ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [menuOpen, searchOpen]);

  return (
    <>
      <Marquee text={settings.announcement} />
      <header className="sticky top-0 z-40 border-b border-line bg-white/95 backdrop-blur supports-[backdrop-filter]:bg-white/85">
        <div className="container-x flex h-16 items-center gap-2 sm:h-[72px] sm:gap-4">
          <button
            type="button"
            className="-ml-2 flex h-10 w-10 items-center justify-center rounded-lg hover:bg-ink/5 lg:hidden"
            onClick={() => setMenuOpen(true)}
            aria-label="Open menu"
          >
            <Menu className="h-5 w-5" />
          </button>

          <a href="#/" className="flex shrink-0 items-center" aria-label="RoadsRide home">
            <Logo priority className="h-8 w-auto xs:h-9 sm:h-10" />
          </a>

          <nav className="ml-6 hidden items-center gap-1 lg:flex" aria-label="Main">
            {NAV.map((n) => {
              const active = route.name === n.name;
              return (
                <a
                  key={n.name}
                  href={n.href}
                  className={`relative rounded-md px-3 py-2 text-[15px] font-medium transition-colors ${
                    active ? "text-ink" : "text-muted hover:text-ink"
                  }`}
                >
                  {n.label}
                  {active && <span className="absolute inset-x-3 -bottom-[17px] h-0.5 bg-brand" />}
                </a>
              );
            })}
          </nav>

          <div className="ml-auto flex items-center gap-1">
            {settings.phone && (
              <a
                href={`tel:${settings.phone.replace(/\s/g, "")}`}
                className="mr-2 hidden items-center gap-2 text-sm font-medium text-ink-2 xl:flex"
              >
                <Phone className="h-4 w-4" />
                {settings.phone}
              </a>
            )}
            <button
              type="button"
              className="flex h-10 w-10 items-center justify-center rounded-lg hover:bg-ink/5"
              onClick={() => setSearchOpen(true)}
              aria-label="Search products"
            >
              <Search className="h-5 w-5" />
            </button>
            {(customer || channels.email || channels.sms) && (
              <button
                type="button"
                className="flex h-10 w-10 items-center justify-center rounded-lg hover:bg-ink/5"
                onClick={openAccount}
                aria-label={customer ? "My account" : "Log in"}
              >
                {customer ? (
                  <span className="flex h-7 w-7 items-center justify-center rounded-full bg-brand text-sm font-bold uppercase">
                    {(customer.name || customer.phone || customer.email || "?").trim()[0]}
                  </span>
                ) : (
                  <UserRound className="h-5 w-5" />
                )}
              </button>
            )}
            <button
              type="button"
              className="relative flex h-10 items-center gap-2 rounded-lg px-2.5 hover:bg-ink/5"
              onClick={() => setCartOpen(true)}
              aria-label={`Cart, ${cartCount} items`}
            >
              <ShoppingBag className="h-5 w-5" />
              <span className="hidden text-sm font-medium sm:inline">Cart</span>
              {cartCount > 0 && (
                <span className="absolute top-0.5 left-6 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-brand px-1 text-[11px] font-bold text-ink sm:static sm:h-5 sm:min-w-5">
                  {cartCount}
                </span>
              )}
            </button>
          </div>
        </div>
      </header>

      {menuOpen && <MobileMenu onClose={() => setMenuOpen(false)} />}
      {searchOpen && <SearchOverlay onClose={() => setSearchOpen(false)} />}
    </>
  );
}

// Scrolling announcement strip. Items come from Settings → Announcement, split on "·", "|" or new lines.
// The list is rendered twice and the track slides by exactly half, so the loop has no visible jump.
function Marquee({ text }) {
  const items = useMemo(
    () => String(text || "").split(/\s*[·|\n]\s*/).map((s) => s.trim()).filter(Boolean),
    [text]
  );
  if (!items.length) return null;

  // Repeat short lists so one half is always wider than a large desktop screen.
  const reps = Math.max(2, Math.ceil(16 / items.length));
  const row = Array.from({ length: reps }, () => items).flat();
  const seconds = Math.max(20, row.join("").length * 0.22);

  const half = () => (
    <ul className="flex shrink-0 items-center">
      {row.map((t, i) => (
        <li key={i} className="flex shrink-0 items-center">
          <span className="px-5 text-[13px] font-semibold whitespace-nowrap sm:px-7 sm:text-sm">{t}</span>
          <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-ink/40" aria-hidden="true" />
        </li>
      ))}
    </ul>
  );

  return (
    <div className="rr-marquee relative overflow-hidden bg-brand py-2 text-ink sm:py-2.5" role="region" aria-label="Store announcements">
      <p className="sr-only">{items.join(". ")}</p>
      <div className="rr-marquee-track flex w-max" style={{ animationDuration: `${seconds}s` }} aria-hidden="true">
        {half()}
        {half()}
      </div>
    </div>
  );
}

function MobileMenu({ onClose }) {
  const { settings, route } = useStore();
  return (
    <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Menu">
      <div className="absolute inset-0 bg-ink/40" onClick={onClose} />
      <div className="anim-slide-left absolute inset-y-0 left-0 flex w-[84%] max-w-xs flex-col bg-white">
        <div className="flex h-16 items-center justify-between border-b border-line px-4">
          <Logo className="h-8 w-auto" />
          <button type="button" onClick={onClose} className="flex h-10 w-10 items-center justify-center rounded-lg hover:bg-ink/5" aria-label="Close menu">
            <X className="h-5 w-5" />
          </button>
        </div>
        <nav className="flex-1 overflow-y-auto p-2" aria-label="Mobile">
          {NAV.map((n) => (
            <a
              key={n.name}
              href={n.href}
              onClick={onClose}
              className={`flex items-center rounded-lg px-3 py-3 text-base font-medium ${
                route.name === n.name ? "bg-brand-50 text-ink" : "text-ink-2 hover:bg-ink/5"
              }`}
            >
              {n.label}
            </a>
          ))}
          <div className="mt-4 border-t border-line px-3 pt-4">
            <p className="eyebrow mb-3">Categories</p>
            {settings.categories.map((c) => (
              <a key={c} href={`#/shop?cat=${encodeURIComponent(c)}`} onClick={onClose} className="block py-2 text-[15px] text-ink-2 hover:text-ink">
                {c}
              </a>
            ))}
          </div>
        </nav>
        <div className="space-y-2 border-t border-line p-4 text-sm">
          {settings.phone && (
            <a href={`tel:${settings.phone.replace(/\s/g, "")}`} className="flex items-center gap-2 text-ink-2">
              <Phone className="h-4 w-4" /> {settings.phone}
            </a>
          )}
          <p className="flex items-center gap-2 text-muted">
            <Truck className="h-4 w-4" /> Delivery across India
          </p>
        </div>
      </div>
    </div>
  );
}

function SearchOverlay({ onClose }) {
  const { products, go } = useStore();
  const [q, setQ] = useState("");
  const inputRef = useRef(null);

  useEffect(() => {
    inputRef.current?.focus();
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const results = useMemo(() => {
    const term = q.trim().toLowerCase();
    if (!term) return products.slice(0, 4);
    const words = term.split(/\s+/);
    return products.filter((p) => {
      const hay = `${p.name} ${p.category} ${(p.highlights || []).join(" ")}`.toLowerCase();
      return words.every((w) => hay.includes(w));
    });
  }, [q, products]);

  return (
    <div className="fixed inset-0 z-50" role="dialog" aria-modal="true" aria-label="Search">
      <div className="absolute inset-0 bg-ink/40" onClick={onClose} />
      <div className="anim-fade relative mx-auto mt-0 w-full max-w-2xl bg-white sm:mt-20 sm:rounded-xl sm:shadow-2xl">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            go(`shop?q=${encodeURIComponent(q.trim())}`);
          }}
          className="flex items-center gap-2 border-b border-line px-3 sm:px-4"
        >
          <Search className="h-5 w-5 shrink-0 text-muted" />
          <input
            ref={inputRef}
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search microfiber, mirror, holder..."
            className="h-14 min-w-0 flex-1 bg-transparent text-base outline-none"
            aria-label="Search products"
          />
          <button type="button" onClick={onClose} className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg hover:bg-ink/5" aria-label="Close search">
            <X className="h-5 w-5" />
          </button>
        </form>
        <div className="max-h-[70vh] overflow-y-auto p-2">
          {!q.trim() && <p className="px-3 pt-2 pb-1 text-xs font-medium text-muted uppercase">Popular</p>}
          {results.length === 0 && <p className="px-3 py-8 text-center text-muted">No products match “{q}”.</p>}
          {results.map((p) => (
            <a key={p.slug} href={`#/product/${p.slug}`} className="flex items-center gap-3 rounded-lg p-2 hover:bg-brand-50">
              <div className="relative h-14 w-14 shrink-0 overflow-hidden rounded-md bg-paper">
                <Img src={p.images?.[0]} alt="" sizes="56px" />
              </div>
              <div className="min-w-0">
                <p className="line-clamp-2 text-sm font-medium">{p.name}</p>
                <p className="text-sm text-muted">{inr(p.price)}</p>
              </div>
            </a>
          ))}
        </div>
      </div>
    </div>
  );
}
