"use client";

import { useMemo, useState } from "react";
import { ArrowRight, Banknote, Truck, RotateCcw, ShieldCheck, Check, MessageCircle } from "lucide-react";
import { useStore } from "./context";
import ProductCard from "./ProductCard";
import { Img, Price, SectionHead } from "./ui";
import { inr, off } from "@/lib/format";

export default function Home() {
  const { products, settings } = useStore();
  const featured = useMemo(() => {
    const f = products.filter((p) => p.featured);
    return (f.length >= 4 ? f : products).slice(0, 8);
  }, [products]);
  const hero = products.find((p) => p.slug.includes("phone-holder")) || products[0];
  const spotlight = products.find((p) => p.variants?.length) || products[0];

  return (
    <>
      <Hero hero={hero} />
      <TrustStrip settings={settings} />
      <Categories />
      {featured.length > 0 && (
        <section className="container-x pt-16 sm:pt-20">
          <SectionHead
            eyebrow="Customer favourites"
            title="Most loved by drivers"
            action={
              <a href="#/shop" className="inline-flex items-center gap-1.5 text-sm font-semibold hover:underline">
                View all <ArrowRight className="h-4 w-4" />
              </a>
            }
          />
          <div className="grid grid-cols-2 gap-3 sm:gap-5 md:grid-cols-3 lg:grid-cols-4">
            {featured.map((p, i) => (
              <ProductCard key={p.slug} product={p} priority={i < 2} />
            ))}
          </div>
        </section>
      )}
      {spotlight && <Spotlight product={spotlight} />}
      <WhyUs />
      <HelpBand settings={settings} />
    </>
  );
}

function Hero({ hero }) {
  return (
    <section className="border-b border-line bg-white">
      <div className="container-x grid items-center gap-10 py-10 sm:py-14 lg:grid-cols-2 lg:gap-14 lg:py-20">
        <div className="min-w-0">
          <p className="eyebrow mb-4">Car & bike accessories</p>
          <h1 className="text-[2.1rem] leading-[1.05] font-extrabold xs:text-[2.5rem] sm:text-5xl lg:text-6xl">
            Drive smart.
            <br />
            <span className="relative inline-block">
              <span className="relative z-10">Stay safe.</span>
              <span className="absolute inset-x-0 bottom-1 -z-0 h-3 bg-brand sm:bottom-2 sm:h-4" aria-hidden="true" />
            </span>
          </h1>
          <p className="mt-5 max-w-lg text-base leading-relaxed text-muted sm:text-lg">
            Upgrade your ride with accessories made for performance, style and comfort. Cleaning kits, safety mirrors, phone mounts and more.
          </p>
          <div className="mt-7 flex flex-col gap-3 sm:flex-row">
            <a href="#/shop" className="btn-primary px-6 py-3.5 text-base">
              Shop all products <ArrowRight className="h-4 w-4" />
            </a>
            <a href="#/track" className="btn-outline px-6 py-3.5 text-base">
              Track your order
            </a>
          </div>
          <ul className="mt-8 flex flex-wrap gap-x-5 gap-y-2 text-sm text-ink-2">
            {["Cash on Delivery", "Delivery across India", "10-day returns"].map((t) => (
              <li key={t} className="flex items-center gap-1.5">
                <Check className="h-4 w-4 text-brand-700" strokeWidth={3} /> {t}
              </li>
            ))}
          </ul>
        </div>

        {hero && (
          <a href={`#/product/${hero.slug}`} className="group relative block min-w-0">
            <div className="absolute -inset-3 -z-0 rounded-3xl bg-brand-100 sm:-inset-4" aria-hidden="true" />
            <div className="relative aspect-square overflow-hidden rounded-2xl border border-line bg-paper">
              <Img src={hero.images?.[0]} alt={hero.name} priority sizes="(max-width: 1024px) 100vw, 50vw" className="transition-transform duration-700 group-hover:scale-[1.02]" />
            </div>
            <div className="relative mx-3 -mt-10 flex items-center justify-between gap-3 rounded-xl border border-line bg-white p-3 shadow-lg shadow-ink/5 sm:mx-6 sm:p-4">
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold sm:text-base">{hero.name}</p>
                <div className="mt-0.5">
                  <Price price={hero.price} mrp={hero.mrp} />
                </div>
              </div>
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-ink text-white">
                <ArrowRight className="h-5 w-5" />
              </span>
            </div>
          </a>
        )}
      </div>
    </section>
  );
}

function TrustStrip({ settings }) {
  const items = [
    { icon: Banknote, title: "Cash on Delivery", text: "Pay when your order arrives" },
    {
      icon: Truck,
      title: settings.freeShippingAbove > 0 ? `Free delivery over ${inr(settings.freeShippingAbove)}` : "Free delivery",
      text: "Shipping across India",
    },
    { icon: RotateCcw, title: "10-day returns", text: "Easy return on unused items" },
    { icon: ShieldCheck, title: "Quality checked", text: "Every piece inspected before dispatch" },
  ];
  return (
    <section className="border-b border-line bg-paper">
      <div className="container-x grid grid-cols-2 gap-px overflow-hidden lg:grid-cols-4">
        {items.map(({ icon: Icon, title, text }) => (
          <div key={title} className="flex min-w-0 items-start gap-3 py-5 sm:items-center sm:py-6">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-brand-100 text-ink">
              <Icon className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <p className="text-[13px] leading-tight font-semibold sm:text-sm">{title}</p>
              <p className="mt-0.5 text-xs leading-snug text-muted">{text}</p>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

function Categories() {
  const { products, settings } = useStore();
  const cats = settings.categories
    .map((c) => {
      const items = products.filter((p) => p.category === c);
      return { name: c, count: items.length, image: items[0]?.images?.[0] };
    })
    .filter((c) => c.count > 0);
  if (!cats.length) return null;

  return (
    <section className="container-x pt-16 sm:pt-20">
      <SectionHead eyebrow="Browse" title="Shop by category" />
      <div className="grid gap-3 sm:grid-cols-3 sm:gap-5">
        {cats.map((c) => (
          <a
            key={c.name}
            href={`#/shop?cat=${encodeURIComponent(c.name)}`}
            className="group flex items-center gap-4 overflow-hidden rounded-xl border border-line bg-white p-3 transition-colors hover:border-ink/30 sm:flex-col sm:items-stretch sm:p-0"
          >
            <div className="relative h-20 w-20 shrink-0 overflow-hidden rounded-lg bg-paper sm:aspect-[4/3] sm:h-auto sm:w-full sm:rounded-none">
              <Img src={c.image} alt="" sizes="(max-width: 640px) 80px, 33vw" className="transition-transform duration-500 group-hover:scale-[1.04]" />
            </div>
            <div className="flex min-w-0 flex-1 items-center justify-between gap-2 sm:p-4">
              <div className="min-w-0">
                <p className="font-semibold">{c.name}</p>
                <p className="text-sm text-muted">
                  {c.count} {c.count === 1 ? "product" : "products"}
                </p>
              </div>
              <ArrowRight className="h-5 w-5 shrink-0 text-muted transition-transform group-hover:translate-x-0.5 group-hover:text-ink" />
            </div>
          </a>
        ))}
      </div>
    </section>
  );
}

function Spotlight({ product }) {
  const { addToCart } = useStore();
  const variants = product.variants?.length ? product.variants : [{ label: "", price: product.price, mrp: product.mrp }];
  const [sel, setSel] = useState(0);
  const v = variants[sel];

  return (
    <section className="container-x pt-16 sm:pt-20">
      <div className="grid overflow-hidden rounded-2xl bg-ink text-white lg:grid-cols-2">
        <div className="relative aspect-square lg:aspect-auto lg:min-h-[520px]">
          <Img src={product.images?.[1] || product.images?.[0]} alt={product.name} sizes="(max-width: 1024px) 100vw, 50vw" />
        </div>
        <div className="flex min-w-0 flex-col justify-center p-5 xs:p-6 sm:p-10 lg:p-12">
          <p className="mb-3 text-xs font-semibold tracking-[0.14em] text-brand uppercase">Bestseller</p>
          <h2 className="text-2xl leading-tight font-bold sm:text-3xl">{product.name}</h2>
          <ul className="mt-5 space-y-2.5">
            {(product.highlights || []).slice(0, 4).map((h) => (
              <li key={h} className="flex gap-2.5 text-[15px] text-white/80">
                <Check className="mt-0.5 h-4 w-4 shrink-0 text-brand" strokeWidth={3} />
                <span>{h}</span>
              </li>
            ))}
          </ul>

          {variants.length > 1 && (
            <div className="mt-6 grid grid-cols-3 gap-2">
              {variants.map((x, i) => (
                <button
                  key={x.label}
                  type="button"
                  onClick={() => setSel(i)}
                  className={`min-w-0 rounded-lg border px-2 py-2.5 text-left transition-colors sm:px-3 ${
                    sel === i ? "border-brand bg-brand text-ink" : "border-white/20 hover:border-white/50"
                  }`}
                >
                  <span className="block truncate text-xs font-medium opacity-80">{x.label}</span>
                  <span className="block text-sm font-bold sm:text-base">{inr(x.price)}</span>
                </button>
              ))}
            </div>
          )}

          <div className="mt-6 flex flex-wrap items-center gap-x-4 gap-y-3">
            <div className="flex items-baseline gap-2">
              <span className="text-3xl font-bold">{inr(v.price)}</span>
              {v.mrp > v.price && <span className="text-white/50 line-through">{inr(v.mrp)}</span>}
              {off(v.price, v.mrp) > 0 && <span className="text-sm font-semibold text-brand">{off(v.price, v.mrp)}% off</span>}
            </div>
          </div>
          <div className="mt-6 flex flex-col gap-3 sm:flex-row">
            <button type="button" className="btn-brand px-6 py-3.5 text-base" onClick={() => addToCart(product, { variant: v.label })}>
              Add to cart
            </button>
            <a href={`#/product/${product.slug}`} className="btn border border-white/25 px-6 py-3.5 text-base text-white hover:border-white/60">
              View details
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}

function WhyUs() {
  const points = [
    { n: "01", title: "Made for daily driving", text: "Accessories picked for Indian roads, weather and traffic. Simple to fit, built to last." },
    { n: "02", title: "Fair, honest pricing", text: "No inflated MRPs. Pack options on cleaning kits so you save more when you stock up." },
    { n: "03", title: "Real people for support", text: "Questions about fit or delivery? Message us on WhatsApp and we reply within 24 hours." },
  ];
  return (
    <section className="container-x pt-16 sm:pt-24">
      <div className="grid gap-10 lg:grid-cols-12">
        <div className="lg:col-span-4">
          <p className="eyebrow mb-3">Why RoadsRide</p>
          <h2 className="text-2xl font-bold sm:text-3xl">Small upgrades that make every drive better</h2>
        </div>
        <div className="grid gap-6 sm:grid-cols-3 lg:col-span-8">
          {points.map((p) => (
            <div key={p.n} className="border-t-2 border-ink pt-4">
              <p className="text-sm font-bold text-brand-700">{p.n}</p>
              <h3 className="mt-2 text-lg font-semibold">{p.title}</h3>
              <p className="mt-2 text-[15px] leading-relaxed text-muted">{p.text}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function HelpBand({ settings }) {
  return (
    <section className="container-x pt-16 sm:pt-24">
      <div className="flex flex-col items-start justify-between gap-6 rounded-2xl bg-brand p-6 sm:p-10 md:flex-row md:items-center">
        <div className="min-w-0">
          <h2 className="text-2xl font-bold text-ink sm:text-3xl">Not sure what fits your car?</h2>
          <p className="mt-2 max-w-xl text-ink/75">Send us your car model on WhatsApp and we will suggest the right accessories.</p>
        </div>
        <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row">
          {settings.whatsapp && (
            <a href={`https://wa.me/${settings.whatsapp}`} target="_blank" rel="noopener noreferrer" className="btn-primary px-6 py-3.5">
              <MessageCircle className="h-4 w-4" /> Chat on WhatsApp
            </a>
          )}
          <a href="#/contact" className="btn border border-ink/20 bg-white/40 px-6 py-3.5 text-ink hover:bg-white/70">
            Contact us
          </a>
        </div>
      </div>
    </section>
  );
}
