import { ObjectId } from "mongodb";

export function str(v, max = 200) {
  if (v === undefined || v === null) return "";
  return String(v).replace(/[\u0000-\u001f]/g, " ").trim().slice(0, max);
}

export function text(v, max = 5000) {
  if (v === undefined || v === null) return "";
  return String(v).replace(/\r/g, "").trim().slice(0, max);
}

export function num(v, { min = 0, max = 10_000_000 } = {}) {
  const n = Number(v);
  if (!Number.isFinite(n)) return min;
  return Math.min(max, Math.max(min, Math.round(n)));
}

export const isPhone = (p) => /^[6-9]\d{9}$/.test(p);
export const isPincode = (p) => /^[1-9]\d{5}$/.test(p);
export const isEmail = (e) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e);

export function cleanPhone(p) {
  const d = String(p || "").replace(/\D/g, "");
  return d.length > 10 ? d.slice(-10) : d;
}

export function oid(id) {
  try {
    return new ObjectId(String(id));
  } catch {
    const e = new Error("Invalid id");
    e.status = 400;
    e.publicMessage = "Invalid id";
    throw e;
  }
}

export function slugify(s) {
  return String(s || "")
    .toLowerCase()
    .replace(/°/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

export async function readJson(req, maxBytes = 200_000) {
  const raw = await req.text();
  if (raw.length > maxBytes) {
    const e = new Error("Payload too large");
    e.status = 413;
    e.publicMessage = "Request too large";
    throw e;
  }
  try {
    return JSON.parse(raw || "{}");
  } catch {
    const e = new Error("Bad JSON");
    e.status = 400;
    e.publicMessage = "Invalid request";
    throw e;
  }
}
