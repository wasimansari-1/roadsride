"use client";

import { useState } from "react";
import { ChevronDown } from "lucide-react";
import ProductVideos from "./ProductVideos";

// Text written in the admin: blank line = new paragraph; lines starting with "-", "*" or "•" become a list.
export function RichText({ text }) {
  if (!text) return null;
  return (
    <div className="space-y-3 text-[15px] leading-relaxed text-muted">
      {text.split(/\n{2,}/).map((para, i) => {
        const lines = para.split("\n").filter((l) => l.trim());
        if (lines.length && lines.every((l) => /^\s*[-*•]\s+/.test(l))) {
          return (
            <ul key={i} className="list-disc space-y-1.5 pl-5 marker:text-brand-700">
              {lines.map((l, j) => (
                <li key={j}>{l.replace(/^\s*[-*•]\s+/, "")}</li>
              ))}
            </ul>
          );
        }
        return (
          <p key={i} className="whitespace-pre-line">
            {para}
          </p>
        );
      })}
    </div>
  );
}

// Long images (A+ style banners) keep their own shape, so a plain lazy <img> is used.
function Banners({ images, alt }) {
  if (!images?.length) return null;
  return (
    <div className="space-y-3">
      {images.map((src, i) => (
        // eslint-disable-next-line @next/next/no-img-element
        <img key={src + i} src={src} alt={`${alt} ${i + 1}`} loading="lazy" decoding="async" className="h-auto w-full rounded-xl border border-line bg-white" />
      ))}
    </div>
  );
}

// Product content as independent fold-out sections so toggling one keeps earlier sections and scroll position steady.
export default function ProductInfo({ product, settings }) {
  const [openKeys, setOpenKeys] = useState(() => new Set());
  const toggle = (key) => {
    setOpenKeys((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };
  const items = [];
  if (product.description || product.videos?.length || product.descImages?.length) {
    items.push({
      key: "details",
      title: "Product Details",
      body: (
        <>
          <RichText text={product.description} />
          <ProductVideos videos={product.videos} title={product.videosTitle} name={product.name} className="" />
          <Banners images={product.descImages} alt={`${product.name} – details`} />
        </>
      ),
    });
  }
  if (product.specs?.length) {
    items.push({
      key: "specs",
      title: "Specifications",
      body: (
        <dl className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-white">
          {product.specs.map((s) => (
            <div key={s.label} className="grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)] gap-3 px-4 py-3 text-sm">
              <dt className="text-muted">{s.label}</dt>
              <dd className="font-medium">{s.value}</dd>
            </div>
          ))}
        </dl>
      ),
    });
  }
  (product.sections || []).forEach((s, i) => {
    items.push({
      key: `s${i}`,
      title: s.title,
      body: (
        <>
          <RichText text={s.text} />
          <ProductVideos videos={s.videos} name={`${product.name} – ${s.title}`} className="" />
          <Banners images={s.images} alt={`${product.name} – ${s.title}`} />
        </>
      ),
    });
  });
  if (settings.policyText) {
    items.push({ key: "policy", title: settings.policyTitle || "Shipping & Return Policy", body: <RichText text={settings.policyText} /> });
  }
  if (!items.length) return null;

  return (
    <div className="mt-8 divide-y divide-line overflow-hidden rounded-xl border border-line bg-white" style={{ overflowAnchor: "none" }}>
      {items.map((it) => {
        const isOpen = openKeys.has(it.key);
        return (
          <div key={it.key}>
            <button
              type="button"
              aria-expanded={isOpen}
              onClick={() => toggle(it.key)}
              className="flex w-full cursor-pointer items-center justify-between gap-3 px-4 py-4 text-left font-semibold select-none hover:bg-paper sm:px-5"
            >
              <span className="min-w-0">{it.title}</span>
              <ChevronDown className={`h-5 w-5 shrink-0 text-muted transition-transform duration-200 ${isOpen ? "rotate-180" : ""}`} />
            </button>
            {isOpen && <div className="space-y-4 px-4 pt-1 pb-5 sm:px-5">{it.body}</div>}
          </div>
        );
      })}
    </div>
  );
}
