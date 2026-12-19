import { revalidatePath } from "next/cache";
import { adminOnly } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { serialize } from "@/lib/store";
import { readJson, oid } from "@/lib/validate";
import { cleanCoupon } from "@/lib/product-input";

export const dynamic = "force-dynamic";

export const PUT = adminOnly(async (req, { params }) => {
  const { id } = await params;
  const c = cleanCoupon(await readJson(req, 20_000));
  if (c.error) return Response.json({ error: c.error }, { status: 400 });
  const db = await getDb();
  try {
    const r = await db.collection("coupons").findOneAndUpdate({ _id: oid(id) }, { $set: c.data }, { returnDocument: "after" });
    revalidatePath("/", "layout");
    return Response.json({ coupon: serialize(r) });
  } catch (e) {
    if (e.code === 11000) return Response.json({ error: "This code already exists" }, { status: 409 });
    throw e;
  }
});

export const DELETE = adminOnly(async (req, { params }) => {
  const { id } = await params;
  const db = await getDb();
  await db.collection("coupons").deleteOne({ _id: oid(id) });
  revalidatePath("/", "layout");
  return Response.json({ ok: true });
});
