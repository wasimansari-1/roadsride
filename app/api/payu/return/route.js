import { getDb } from "@/lib/db";
import { readPayuBody, applyPayuResult } from "@/lib/payu-result";

export const dynamic = "force-dynamic";

// PayU sends the customer's browser here (POST) after a payment attempt.
export async function POST(req) {
  let orderId = "";
  try {
    const p = await readPayuBody(req);
    orderId = String(p.udf1 || "").replace(/[^A-Z0-9]/gi, "");
    const db = await getDb();
    const r = await applyPayuResult(db, p);
    if (!r.ok) console.error("PayU return rejected:", r.reason, orderId);
  } catch (e) {
    console.error("PayU return error", e);
  }
  // 303 turns PayU's POST into a normal page load of the order page.
  return new Response(null, { status: 303, headers: { Location: orderId ? `/#/order/${orderId}` : "/#/track" } });
}
