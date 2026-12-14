"use client";

import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";
import { Check, Truck, RotateCcw, Banknote, MessageCircle, ChevronLeft, ChevronRight, ChevronDown, ShoppingBag } from "lucide-react";
import { useStore } from "./context";
import ProductCard from "./ProductCard";
import NotFound from "./NotFound";
import { PackSelector, PackSheet } from "./Packs";
import { OffersBox } from "./Offers";
import { DeliveryTimeline } from "./Delivery";
import { Img, Price, QtyStepper, SectionHead, Stars } from "./ui";
import { inr } from "@/lib/format";
import { defaultPackLabel, findPack } from "@/lib/packs";
import { relatedFor } from "@/lib/related";
import ProductVideos from "./ProductVideos";

const Reviews = dynamic(() => import("./Reviews"), { ssr: false });

export default function ProductDetail({ slug }) {
  const { bySlug, products, addToCart, go, settings } = useStore();
  const product = bySlug.get(slug);
  const [img, setImg] = useState(0);
  const [variant, setVariant] = useState(() => defaultPackLabel(product));
  const [qty, setQty] = useState(1);
  const [sheet, setSheet] = useState(false);
  const scroller = useRef(null);
  const thumbs = useRef(null);

  useEffect(() => {
    if (product) document.title = `${product.name} | RoadsRide`;
    return () => {
      document.title = "RoadsRide | Car & Bike Accessories – Drive Smart. Stay Safe.";
    };
  }, [product]);

  if (!product) return <NotFound />;

  const v = findPack(product, variant);
  const price = v ? v.price : product.price;
  const mrp = v ? v.mrp : product.mrp;
  const soldOut = product.stock <= 0;
  const maxQty = Math.max(1, Math.min(20, product.stock));
  const related = relatedFor(product, products);
  const images = product.images?.length ? product.images : [""];

  function showImage(i) {
    const n = (i + images.length) % images.length;
    setImg(n);
    const el = scroller.current;
    if (el) el.scrollTo({ left: el.clientWidth * n, behavior: "smooth" });
    // Keep the active thumbnail in view on phones.
    thumbs.current?.children[n]?.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "nearest" });
  }

  function onScroll() {
    const el = scroller.current;
    if (!el) return;
    const n = Math.round(el.scrollLeft / el.clientWidth);
    if (n !== img) setImg(n);
  }

  const waText = encodeURIComponent(`Hi, I want to know more about: ${product.name}`);
  const rating = product.rating;
  function buyNow() {
    addToCart(product, { variant, qty, open: false });
    go("checkout");
  }

  return (
    <>
      <div className="container-x pt-4 sm:pt-6">
        <nav className="flex min-w-0 items-center gap-1.5 text-sm text-muted" aria-label="Breadcrumb">
          <a href="#/" className="shrink-0 hover:text-ink">Home</a>
          <span aria-hidden="true">/</span>
          <a href={`#/shop?cat=${encodeURIComponent(product.category)}`} className="shrink-0 hover:text-ink">
            {product.category || "Shop"}
          </a>
          <span aria-hidden="true">/</span>
          <span className="truncate text-ink">{product.name}</span>
        </nav>
      </div>

      <section className="container-x grid gap-8 pt-5 lg:grid-cols-2 lg:gap-12 lg:pt-8">
        {/* Gallery */}
        <div className="min-w-0 lg:sticky lg:top-24 lg:self-start">
          <div className="relative overflow-hidden rounded-xl border border-line bg-white">
            <div ref={scroller} onScroll={onScroll} className="no-scrollbar flex snap-x snap-mandatory overflow-x-auto">
              {images.map((src, i) => (
                <div key={src + i} className="relative aspect-square w-full shrink-0 snap-center">
                  <Img src={src} alt={`${product.name} – image ${i + 1}`} priority={i === 0} sizes="(max-width: 1024px) 100vw, 50vw" />
                </div>
              ))}
            </div>
            {images.length > 1 && (
              <>
                <button type="button" onClick={() => showImage(img - 1)} className="absolute top-1/2 left-2 hidden h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full border border-line bg-white/90 shadow-sm hover:bg-white sm:flex" aria-label="Previous image">
                  <ChevronLeft className="h-5 w-5" />
                </button>
                <button type="button" onClick={() => showImage(img + 1)} className="absolute top-1/2 right-2 hidden h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full border border-line bg-white/90 shadow-sm hover:bg-white sm:flex" aria-label="Next image">
                  <ChevronRight className="h-5 w-5" />
                </button>
                <span className="absolute right-2.5 bottom-2.5 rounded-full bg-ink/70 px-2 py-0.5 text-xs font-medium text-white sm:hidden">
                  {img + 1}/{images.length}
                </span>
              </>
            )}
          </div>
          {images.length > 1 && (
            <div ref={thumbs} className="no-scrollbar mt-2.5 flex gap-2 overflow-x-auto sm:mt-3">
              {images.map((src, i) => (
                <button
                  key={src + i}
                  type="button"
                  onClick={() => showImage(i)}
                  className={`relative h-16 w-16 shrink-0 overflow-hidden rounded-lg border-2 bg-white sm:h-20 sm:w-20 ${i === img ? "border-ink" : "border-transparent opacity-70 hover:opacity-100"}`}
                  aria-label={`Show image ${i + 1}`}
                >
                  <Img src={src} alt="" sizes="80px" />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Info */}
        <div className="min-w-0">
          {product.badge && <span className="mb-3 inline-block rounded bg-brand px-2 py-0.5 text-xs font-semibold">{product.badge}</span>}
          <h1 className="text-2xl leading-tight font-bold sm:text-3xl">{product.name}</h1>
          <p className="mt-2 text-sm text-muted">
            {product.category}
            {product.sku && <> · SKU {product.sku}</>}
          </p>
          {rating?.count > 0 && (
            <a href="#reviews" onClick={(e) => { e.preventDefault(); document.getElementById("reviews")?.scrollIntoView({ behavior: "smooth" }); }} className="mt-2 inline-flex items-center gap-1.5 text-sm hover:underline">
              <Stars value={rating.avg} />
              <span className="font-semibold">{rating.avg.toFixed(1)}</span>
              <span className="text-muted">({rating.count} {rating.count === 1 ? "review" : "reviews"})</span>
            </a>
          )}

          <div className="mt-5">
            <Price price={price} mrp={mrp} size="lg" />
            <p className="mt-1 text-xs text-muted">Inclusive of all taxes</p>
          </div>

          {v && (
            <div className="mt-6">
              <PackSelector product={product} value={variant} onChange={setVariant} />
            </div>
          )}

          <div className="mt-6 flex flex-wrap items-center gap-3">
            {!soldOut && <QtyStepper value={qty} max={maxQty} onChange={(n) => setQty(Math.max(1, Math.min(maxQty, n)))} />}
            {soldOut ? (
              <span className="rounded-lg bg-rose-50 px-3 py-2 text-sm font-semibold text-err">Out of stock</span>
            ) : product.stock <= 10 ? (
              <span className="text-sm font-medium text-warn">Only {product.stock} left</span>
            ) : (
              <span className="flex items-center gap-1.5 text-sm font-medium text-ok">
                <span className="h-2 w-2 rounded-full bg-ok" /> In stock
              </span>
            )}
          </div>

          <div className="mt-5 grid gap-3 xs:grid-cols-2">
            <button type="button" disabled={soldOut} className="btn-outline py-3.5 text-base" onClick={() => addToCart(product, { variant, qty })}>
              Add to cart
            </button>
            <button type="button" disabled={soldOut} className="btn-primary py-3.5 text-base" onClick={buyNow}>
              Buy now · {inr(price * qty)}
            </button>
          </div>
          {settings.codEnabled !== false && !soldOut && (
            <p className="mt-2 flex items-center gap-1.5 text-sm text-ink-2">
              <Banknote className="h-4 w-4 text-ok" /> Cash on Delivery available – pay when it arrives
            </p>
          )}

          <OffersBox product={product} />

          {settings.whatsapp && (
            <a href={`https://wa.me/${settings.whatsapp}?text=${waText}`} target="_blank" rel="noopener noreferrer" className="mt-3 inline-flex items-center gap-2 text-sm font-medium text-ink-2 hover:text-ink hover:underline">
              <MessageCircle className="h-4 w-4" /> Ask a question on WhatsApp
            </a>
          )}

          <div className="mt-6 grid gap-px overflow-hidden rounded-xl border border-line bg-line text-sm sm:grid-cols-3">
            <Perk icon={Banknote} title="Cash on Delivery" />
            <Perk icon={Truck} title={settings.freeShippingAbove > 0 ? `Free delivery over ${inr(settings.freeShippingAbove)}` : "Free delivery"} />
            <Perk icon={RotateCcw} title="10-day returns" />
          </div>

          {!soldOut && <DeliveryTimeline settings={settings} className="mt-4" />}

          {product.highlights?.length > 0 && (
            <div className="mt-8">
              <h2 className="mb-3 text-lg font-semibold">Highlights</h2>
              <ul className="space-y-2.5">
                {product.highlights.map((h) => (
                  <li key={h} className="flex gap-2.5 text-[15px] text-ink-2">
                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-brand-700" strokeWidth={3} />
                    <span>{h}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {product.description && (
            <div className="mt-8">
              <h2 className="mb-3 text-lg font-semibold">Description</h2>
              <div className="space-y-3 text-[15px] leading-relaxed text-muted">
                {product.description.split(/\n{2,}/).map((para, i) => (
                  <p key={i} className="whitespace-pre-line">{para}</p>
                ))}
              </div>
            </div>
          )}

          <ProductVideos videos={product.videos} title={product.videosTitle} name={product.name} />

          {product.descImages?.length > 0 && (
            <div className="mt-6 space-y-3">
              {product.descImages.map((src, i) => (
                // Banners keep their own shape, so a plain lazy <img> is used instead of a fixed-ratio box.
                // eslint-disable-next-line @next/next/no-img-element
                <img key={src + i} src={src} alt={`${product.name} – details ${i + 1}`} loading="lazy" decoding="async" className="h-auto w-full rounded-xl border border-line bg-white" />
              ))}
            </div>
          )}

          {product.specs?.length > 0 && (
            <div className="mt-8">
              <h2 className="mb-3 text-lg font-semibold">Specifications</h2>
              <dl className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-white">
                {product.specs.map((s) => (
                  <div key={s.label} className="grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)] gap-3 px-4 py-3 text-sm">
                    <dt className="text-muted">{s.label}</dt>
                    <dd className="font-medium">{s.value}</dd>
                  </div>
                ))}
              </dl>
            </div>
          )}
        </div>
      </section>

      <Reviews product={product} />

      {related.length > 0 && (
        <section className="container-x pt-16 sm:pt-20">
          <SectionHead title="You may also like" />
          <div className="grid grid-cols-2 gap-3 sm:gap-5 md:grid-cols-3 lg:grid-cols-4">
            {related.map((p) => (
              <ProductCard key={p.slug} product={p} />
            ))}
          </div>
        </section>
      )}

      {/* Sticky buy bar on phones, with a pack "dropdown" when the product has packs */}
      {!soldOut && (
        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-white/95 p-2.5 shadow-[0_-6px_20px_-12px_rgba(21,23,27,0.35)] backdrop-blur sm:hidden">
          {v && (
            <button
              type="button"
              onClick={() => setSheet(true)}
              className="mb-2 flex w-full items-center gap-2.5 rounded-lg border border-line bg-paper px-2.5 py-1.5 text-left"
              aria-haspopup="dialog"
              aria-label={`Selected pack: ${v.label}. Change pack`}
            >
              <span className="relative h-9 w-9 shrink-0 overflow-hidden rounded-md border border-line bg-white">
                <Img src={v.image || product.images?.[0]} alt="" sizes="36px" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[11px] leading-tight text-muted">Selected pack</span>
                <span className="block truncate text-sm leading-tight font-semibold">{v.label}</span>
              </span>
              <span className="shrink-0 text-sm font-bold">{inr(v.price)}</span>
              <ChevronDown className="h-4 w-4 shrink-0 text-muted" />
            </button>
          )}
          <div className="flex items-center gap-2.5">
            {!v && (
              <div className="min-w-0">
                <p className="text-lg leading-none font-bold">{inr(price * qty)}</p>
                {qty > 1 && <p className="mt-1 text-xs text-muted">{qty} × {inr(price)}</p>}
              </div>
            )}
            <button type="button" className="btn-outline px-3 py-3" onClick={() => addToCart(product, { variant, qty })} aria-label="Add to cart">
              <ShoppingBag className="h-5 w-5" />
            </button>
            <button type="button" className="btn-primary flex-1 py-3" onClick={buyNow}>
              Buy now{v ? ` · ${inr(price * qty)}` : ""}
            </button>
          </div>
        </div>
      )}
      <div className={`sm:hidden ${v ? "h-32" : "h-16"}`} />
      {sheet && <PackSheet product={product} value={variant} onChange={setVariant} onClose={() => setSheet(false)} />}
    </>
  );
}

function Perk({ icon: Icon, title }) {
  return (
    <div className="flex items-center gap-2.5 bg-white px-3.5 py-3">
      <Icon className="h-4 w-4 shrink-0 text-brand-700" />
      <span className="font-medium">{title}</span>
    </div>
  );
}
