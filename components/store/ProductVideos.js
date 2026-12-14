"use client";

import { useState } from "react";
import { Play } from "lucide-react";
import { ytEmbed, ytThumb } from "@/lib/youtube";

// YouTube videos under the description. Only a thumbnail loads until the customer taps play,
// so the page stays fast; Shorts are shown tall, other videos wide.
export default function ProductVideos({ videos, title, name, className = "mt-8" }) {
  const [playing, setPlaying] = useState(null);
  if (!videos?.length) return null;
  return (
    <div className={className}>
      {title && <h3 className="mb-3 font-semibold text-ink">{title}</h3>}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {videos.map((v, i) => (
          <div
            key={v.id}
            className={`relative overflow-hidden rounded-xl border border-line bg-ink ${v.short ? "aspect-[9/16]" : "col-span-2 aspect-video sm:col-span-3"}`}
          >
            {playing === v.id ? (
              <iframe
                src={ytEmbed(v.id)}
                title={`${name} – video ${i + 1}`}
                allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
                allowFullScreen
                className="absolute inset-0 h-full w-full"
              />
            ) : (
              <button type="button" onClick={() => setPlaying(v.id)} className="group absolute inset-0 h-full w-full" aria-label={`Play video ${i + 1}`}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={ytThumb(v.id)} alt="" loading="lazy" decoding="async" className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]" />
                <span className="absolute inset-0 bg-ink/10 transition-colors group-hover:bg-ink/20" />
                <span className="absolute top-1/2 left-1/2 flex h-12 w-12 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-white/95 shadow-lg">
                  <Play className="ml-0.5 h-5 w-5 fill-ink text-ink" />
                </span>
              </button>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
