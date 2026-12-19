import { revalidatePath } from "next/cache";
import { adminOnly } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { serialize } from "@/lib/store";
import { readJson, oid } from "@/lib/validate";
import { cleanProduct } from "@/lib/product-input";

export const dynamic = "force-dynamic";

export const PUT = adminOnly(async (req, { params }) => {
  const { id } = await params;
  const db = await getDb();
  const body = await readJson(req);

  // Quick toggles from the list view (active / featured / stock) skip full validation.
  if (body._quick) {
    const set = {};
    if (typeof body.active === "boolean") set.active = body.active;
    if (typeof body.featured === "boolean") set.featured = body.featured;
    if (typeof body.codAdvance === "boolean") set.codAdvance = body.codAdvance;
    if (body.stock !== undefined) set.stock = Math.max(0, Math.round(Number(body.stock) || 0));
    set.updatedAt = new Date();
    const r = await db.collection("products").findOneAndUpdate({ _id: oid(id) }, { $set: set }, { returnDocument: "after" });
    revalidatePath("/", "layout");
    return Response.json({ product: serialize(r) });
  }

  const p = cleanProduct(body);
  if (p.error) return Response.json({ error: p.error }, { status: 400 });
  try {
    const r = await db
      .collection("products")
      .findOneAndUpdate({ _id: oid(id) }, { $set: { ...p.data, updatedAt: new Date() } }, { returnDocument: "after" });
    if (!r) return Response.json({ error: "Product not found" }, { status: 404 });
    revalidatePath("/", "layout");
    return Response.json({ product: serialize(r) });
  } catch (e) {
    if (e.code === 11000) return Response.json({ error: "Another product already uses this URL slug" }, { status: 409 });
    throw e;
  }
});

export const DELETE = adminOnly(async (req, { params }) => {
  const { id } = await params;
  const db = await getDb();
  await db.collection("products").deleteOne({ _id: oid(id) });
  revalidatePath("/", "layout");
  return Response.json({ ok: true });
});
