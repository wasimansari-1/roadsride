"use client";

import { Plus } from "lucide-react";
import { useStore } from "./context";
import { Img, Price, Stars } from "./ui";
import { off } from "@/lib/format";

export default function ProductCard({ product, priority = false }) {
  const { addToCart, choosePack } = useStore();
  const pct = off(product.price, product.mrp);
  const soldOut = product.stock <= 0;
  const hasVariants = product.variants?.length > 0;

  return (
    <article className="group relative flex min-w-0 flex-col overflow-hidden rounded-xl border border-line bg-white transition-shadow hover:shadow-[0_8px_30px_-12px_rgba(21,23,27,0.25)]">
      <a href={`#/product/${product.slug}`} className="relative block aspect-square overflow-hidden bg-paper" aria-label={product.name}>
        <Img
          src={product.images?.[0]}
          alt={product.name}
          priority={priority}
          sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
          className="transition-transform duration-500 group-hover:scale-[1.03]"
        />
        <div className="absolute top-2 left-2 flex flex-col items-start gap-1">
          {pct > 0 && <span className="rounded bg-ink px-1.5 py-0.5 text-[11px] font-semibold text-white sm:text-xs">-{pct}%</span>}
          {product.badge && <span className="rounded bg-brand px-1.5 py-0.5 text-[11px] font-semibold text-ink sm:text-xs">{product.badge}</span>}
        </div>
        {soldOut && (
          <div className="absolute inset-0 flex items-center justify-center bg-white/60">
            <span className="rounded bg-ink px-2.5 py-1 text-xs font-semibold text-white">Sold out</span>
          </div>
        )}
      </a>
      <div className="flex flex-1 flex-col p-3 sm:p-4">
        <p className="mb-1 truncate text-[11px] font-medium tracking-wide text-muted uppercase sm:text-xs">{product.category}</p>
        <h3 className="mb-2 line-clamp-2 min-h-[2.5em] text-[13px] leading-[1.25] font-semibold sm:text-[15px]">
          <a href={`#/product/${product.slug}`} className="hover:underline hover:decoration-brand hover:decoration-2 hover:underline-offset-2">
            {product.name}
          </a>
        </h3>
        {product.rating?.count > 0 && (
          <p className="-mt-1 mb-2 flex items-center gap-1 text-xs text-muted" aria-label={`Rated ${product.rating.avg} out of 5 from ${product.rating.count} reviews`}>
            <Stars value={product.rating.avg} className="h-3.5 w-3.5" />
            <span className="font-semibold text-ink">{product.rating.avg.toFixed(1)}</span>
            <span>({product.rating.count})</span>
          </p>
        )}
        <div className="mt-auto flex items-end justify-between gap-2">
          <Price price={product.price} mrp={product.mrp} />
          <button
            type="button"
            disabled={soldOut}
            onClick={() => (hasVariants ? choosePack(product) : addToCart(product, { open: false }))}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-brand text-ink transition-colors hover:bg-brand-600 disabled:bg-line disabled:text-muted sm:h-10 sm:w-10"
            aria-label={hasVariants ? `Choose options for ${product.name}` : `Add ${product.name} to cart`}
          >
            <Plus className="h-4 w-4 sm:h-5 sm:w-5" strokeWidth={2.5} />
          </button>
        </div>
      </div>
    </article>
  );
}
