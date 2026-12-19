import { revalidatePath } from "next/cache";
import { adminOnly } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { serialize, seedIfEmpty } from "@/lib/store";
import { readJson } from "@/lib/validate";
import { cleanProduct } from "@/lib/product-input";

export const dynamic = "force-dynamic";

export const GET = adminOnly(async () => {
  const db = await getDb();
  await seedIfEmpty(db);
  const list = await db.collection("products").find({}).sort({ sort: 1, createdAt: -1 }).toArray();
  return Response.json({ products: list.map(serialize) });
});

export const POST = adminOnly(async (req) => {
  const db = await getDb();
  const p = cleanProduct(await readJson(req));
  if (p.error) return Response.json({ error: p.error }, { status: 400 });
  const now = new Date();
  const doc = { ...p.data, sold: 0, createdAt: now, updatedAt: now };
  try {
    const r = await db.collection("products").insertOne(doc);
    revalidatePath("/", "layout");
    return Response.json({ product: serialize({ ...doc, _id: r.insertedId }) });
  } catch (e) {
    if (e.code === 11000) return Response.json({ error: "Another product already uses this URL slug" }, { status: 409 });
    throw e;
  }
});
