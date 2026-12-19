import { revalidatePath } from "next/cache";
import { adminOnly } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { serialize } from "@/lib/store";
import { readJson } from "@/lib/validate";
import { cleanCoupon } from "@/lib/product-input";

export const dynamic = "force-dynamic";

export const GET = adminOnly(async () => {
  const db = await getDb();
  const list = await db.collection("coupons").find({}).sort({ createdAt: -1 }).toArray();
  return Response.json({ coupons: list.map(serialize) });
});

export const POST = adminOnly(async (req) => {
  const c = cleanCoupon(await readJson(req, 20_000));
  if (c.error) return Response.json({ error: c.error }, { status: 400 });
  const db = await getDb();
  const doc = { ...c.data, used: 0, createdAt: new Date() };
  try {
    const r = await db.collection("coupons").insertOne(doc);
    revalidatePath("/", "layout");
    return Response.json({ coupon: serialize({ ...doc, _id: r.insertedId }) });
  } catch (e) {
    if (e.code === 11000) return Response.json({ error: "This code already exists" }, { status: 409 });
    throw e;
  }
});
