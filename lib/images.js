import { Binary } from "mongodb";

const TYPES = ["image/webp", "image/jpeg", "image/png", "image/avif"];

// Saves a browser-compressed data URL in the images collection and returns its public URL.
// Throws an error with publicMessage when the image is not acceptable.
export async function saveImage(db, dataUrl, { maxBytes = 2_500_000, kind = "product" } = {}) {
  const m = /^data:(image\/[a-z+]+);base64,(.+)$/.exec(String(dataUrl || ""));
  if (!m || !TYPES.includes(m[1])) {
    const e = new Error("Bad image");
    e.status = 400;
    e.publicMessage = "Please upload a JPG, PNG or WebP image";
    throw e;
  }
  const buf = Buffer.from(m[2], "base64");
  if (buf.length > maxBytes) {
    const e = new Error("Image too large");
    e.status = 413;
    e.publicMessage = `Image is too large (max ${Math.round(maxBytes / 100_000) / 10} MB)`;
    throw e;
  }
  const r = await db.collection("images").insertOne({ data: new Binary(buf), type: m[1], size: buf.length, kind, createdAt: new Date() });
  return `/api/img/${r.insertedId}`;
}
