"use client";

export async function api(path, { method = "GET", body } = {}) {
  const r = await fetch(`/api/admin/${path}`, {
    method,
    headers: body ? { "Content-Type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
    cache: "no-store",
  });
  let data = {};
  try {
    data = await r.json();
  } catch {}
  if (r.status === 401) {
    window.dispatchEvent(new Event("rr-admin-logout"));
  }
  if (!r.ok) throw new Error(data.error || `Request failed (${r.status})`);
  return data;
}

export { compressImage } from "@/lib/compress-image";

/** Validate and append a category name to an existing list (case-insensitive deduplication, max 30). */
export function addCategoryName(cats, raw) {
  const name = String(raw || "").trim().slice(0, 40);
  if (!name) return { error: "Enter a category name" };
  const existing = cats.find((c) => c.toLowerCase() === name.toLowerCase());
  if (existing) return { existing };
  if (cats.length >= 30) return { error: "Maximum 30 categories allowed" };
  return { next: [...cats, name], name };
}

/** Persist the store category list via admin settings and return the saved list. */
export async function saveCategories(categories) {
  const d = await api("settings", { method: "PUT", body: { categories } });
  return d.settings.categories;
}

export function downloadCsv(filename, rows) {
  const esc = (v) => {
    const s = v === null || v === undefined ? "" : String(v);
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const csv = rows.map((r) => r.map(esc).join(",")).join("\n");
  const blob = new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
