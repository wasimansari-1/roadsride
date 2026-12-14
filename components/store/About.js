"use client";

import { useStore } from "./context";
import { Img, PageHead } from "./ui";

export default function About() {
  const { products } = useStore();
  const imgs = products.slice(0, 4).map((p) => p.images?.[0]);

  return (
    <>
      <PageHead title="About RoadsRide" subtitle="Drive smart. Stay safe." crumbs={[{ label: "About" }]} />
      <section className="container-x grid gap-10 pt-10 sm:pt-14 lg:grid-cols-2 lg:gap-16">
        <div className="min-w-0 space-y-4 text-[15px] leading-relaxed text-muted sm:text-base">
          <p className="text-lg font-medium text-ink sm:text-xl">
            RoadsRide provides car and bike accessories focused on quality, durability and fair prices, with smart solutions that make every ride better.
          </p>
          <p>
            We started with a simple idea: everyday drivers deserve accessories that actually work, without paying showroom prices. Every product we sell is something we would use in our own cars, from thick microfiber cloths that do not scratch paint to blind spot mirrors that make lane changes safer.
          </p>
          <p>
            We are based in New Delhi and ship across India with Cash on Delivery, so you only pay when your order reaches you. If something is not right, our 10-day return policy has you covered.
          </p>
          <div className="grid grid-cols-3 gap-3 pt-4">
            {[
              ["COD", "Pay on delivery"],
              ["10 days", "Easy returns"],
              ["24 hrs", "Support reply time"],
            ].map(([a, b]) => (
              <div key={a} className="min-w-0 rounded-xl border border-line bg-white p-3 sm:p-4">
                <p className="text-lg font-bold text-ink sm:text-2xl">{a}</p>
                <p className="mt-1 text-xs leading-snug sm:text-sm">{b}</p>
              </div>
            ))}
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3 sm:gap-4">
          {imgs.map((src, i) => (
            <div key={i} className={`relative aspect-square overflow-hidden rounded-xl border border-line bg-white ${i % 2 ? "translate-y-6" : ""}`}>
              <Img src={src} alt="" sizes="(max-width: 1024px) 50vw, 25vw" />
            </div>
          ))}
        </div>
      </section>
    </>
  );
}
