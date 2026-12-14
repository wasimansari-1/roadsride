import { ObjectId } from "mongodb";
import { getDb } from "@/lib/db";

// Serves images uploaded from the admin panel. Each id is never reused,
// so the CDN and browsers can cache the response forever.
export async function GET(req, { params }) {
  const { id } = await params;
  const clean = String(id).replace(/\.\w+$/, "");
  if (!ObjectId.isValid(clean)) return new Response("Not found", { status: 404 });
  try {
    const db = await getDb();
    const img = await db.collection("images").findOne({ _id: new ObjectId(clean) });
    if (!img) return new Response("Not found", { status: 404 });
    const buf = img.data.buffer ? Buffer.from(img.data.buffer) : Buffer.from(img.data);
    return new Response(buf, {
      headers: {
        "Content-Type": img.type || "image/webp",
        "Content-Length": String(buf.length),
        "Cache-Control": "public, max-age=31536000, s-maxage=31536000, immutable",
      },
    });
  } catch (e) {
    console.error(e);
    return new Response("Error", { status: 500 });
  }
}
