"use client";

import Image from "next/image";
import { inr, off } from "@/lib/format";

export function Img({ src, alt, sizes = "(max-width: 640px) 50vw, 25vw", priority = false, className = "" }) {
  if (!src) return <div className={`absolute inset-0 bg-brand-50 ${className}`} />;
  return (
    <Image
      src={src}
      alt={alt || ""}
      fill
      sizes={sizes}
      priority={priority}
      quality={75}
      className={`object-cover ${className}`}
    />
  );
}

export function Price({ price, mrp, size = "md" }) {
  const pct = off(price, mrp);
  const big = size === "lg";
  return (
    <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
      <span className={`font-bold text-ink ${big ? "text-2xl sm:text-3xl" : "text-base sm:text-lg"}`}>{inr(price)}</span>
      {pct > 0 && (
        <>
          <span className={`text-muted line-through ${big ? "text-base" : "text-xs sm:text-sm"}`}>{inr(mrp)}</span>
          <span className={`font-semibold text-ok ${big ? "text-base" : "text-xs sm:text-sm"}`}>{pct}% off</span>
        </>
      )}
    </div>
  );
}

export function Logo({ className = "h-9 w-auto sm:h-10", priority = false }) {
  return (
    <Image
      src="/logo.png"
      alt="RoadsRide"
      width={1062}
      height={370}
      priority={priority}
      sizes="140px"
      className={className}
    />
  );
}

export function Spinner({ className = "h-4 w-4" }) {
  return (
    <svg className={`animate-spin ${className}`} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="12" cy="12" r="10" stroke="currentColor" strokeOpacity="0.25" strokeWidth="3" />
      <path d="M22 12a10 10 0 0 0-10-10" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

export function QtyStepper({ value, onChange, max = 20, small = false }) {
  const h = small ? "h-8" : "h-11";
  const w = small ? "w-8" : "w-11";
  return (
    <div className={`inline-flex ${h} items-center rounded-lg border border-line bg-white`}>
      <button
        type="button"
        className={`${w} ${h} text-lg text-ink hover:bg-ink/5 disabled:opacity-40`}
        onClick={() => onChange(value - 1)}
        disabled={value <= 1}
        aria-label="Decrease quantity"
      >
        −
      </button>
      <span className={`${small ? "w-7 text-sm" : "w-10"} text-center font-semibold tabular-nums`}>{value}</span>
      <button
        type="button"
        className={`${w} ${h} text-lg text-ink hover:bg-ink/5 disabled:opacity-40`}
        onClick={() => onChange(value + 1)}
        disabled={value >= max}
        aria-label="Increase quantity"
      >
        +
      </button>
    </div>
  );
}

export function SectionHead({ eyebrow, title, action }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3 sm:mb-8">
      <div className="min-w-0">
        {eyebrow && <p className="eyebrow mb-2">{eyebrow}</p>}
        <h2 className="text-2xl font-bold sm:text-3xl">{title}</h2>
      </div>
      {action}
    </div>
  );
}

export function PageHead({ title, subtitle, crumbs }) {
  return (
    <div className="border-b border-line bg-brand-50">
      <div className="container-x py-8 sm:py-12">
        {crumbs && (
          <nav className="mb-3 flex flex-wrap items-center gap-1.5 text-sm text-muted" aria-label="Breadcrumb">
            <a href="#/" className="hover:text-ink">Home</a>
            {crumbs.map((c) => (
              <span key={c.label} className="flex items-center gap-1.5">
                <span aria-hidden="true">/</span>
                {c.href ? <a href={c.href} className="hover:text-ink">{c.label}</a> : <span className="text-ink">{c.label}</span>}
              </span>
            ))}
          </nav>
        )}
        <h1 className="text-3xl font-bold sm:text-4xl">{title}</h1>
        {subtitle && <p className="mt-2 max-w-2xl text-muted">{subtitle}</p>}
      </div>
    </div>
  );
}

// Read-only star row. `value` may be fractional (4.6 fills 4 stars and 60% of the fifth).
export function Stars({ value = 0, className = "h-4 w-4" }) {
  return (
    <span className="inline-flex shrink-0 items-center gap-0.5" aria-hidden="true">
      {[1, 2, 3, 4, 5].map((n) => {
        const fill = Math.max(0, Math.min(1, value - (n - 1)));
        return (
          <span key={n} className={`relative inline-block ${className}`}>
            <svg viewBox="0 0 20 20" className="absolute inset-0 h-full w-full text-line" fill="currentColor"><path d="M10 1.5l2.6 5.4 5.9.8-4.3 4.1 1 5.8L10 14.9l-5.2 2.7 1-5.8L1.5 7.7l5.9-.8z" /></svg>
            {fill > 0 && (
              <span className="absolute inset-0 overflow-hidden" style={{ width: `${fill * 100}%` }}>
                <svg viewBox="0 0 20 20" className={`h-full text-amber-500 ${className}`} fill="currentColor"><path d="M10 1.5l2.6 5.4 5.9.8-4.3 4.1 1 5.8L10 14.9l-5.2 2.7 1-5.8L1.5 7.7l5.9-.8z" /></svg>
              </span>
            )}
          </span>
        );
      })}
    </span>
  );
}
