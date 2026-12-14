import { adminOnly } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { saveImage } from "@/lib/images";
import { readJson } from "@/lib/validate";

export const dynamic = "force-dynamic";

// Images are resized and compressed in the browser first, then stored in MongoDB.
export const POST = adminOnly(async (req) => {
  const b = await readJson(req, 3_500_000);
  const db = await getDb();
  const url = await saveImage(db, b.data, { maxBytes: 2_500_000, kind: "product" });
  return Response.json({ url });
});
