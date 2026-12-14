"use client";

import { createContext, useContext } from "react";

export const StoreContext = createContext(null);

export function useStore() {
  return useContext(StoreContext);
}

// Hash routes: "#/product/slug" -> { name: "product", param: "slug", query }
export function parseHash(hash) {
  const raw = (hash || "").replace(/^#\/?/, "");
  const [path, qs = ""] = raw.split("?");
  const parts = path.split("/").filter(Boolean).map(decodeURIComponent);
  const query = Object.fromEntries(new URLSearchParams(qs));
  return { name: parts[0] || "home", param: parts[1] || "", rest: parts.slice(1), query };
}

export function go(path) {
  const target = `#/${path.replace(/^[#/]+/, "")}`;
  if (window.location.hash === target) {
    window.scrollTo({ top: 0, behavior: "instant" });
  } else {
    window.location.hash = target;
  }
}

export function cartKey(slug, variant) {
  return `${slug}|${variant || ""}`;
}
