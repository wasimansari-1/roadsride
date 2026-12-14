import { getDb } from "@/lib/db";
import { readPayuBody, applyPayuResult } from "@/lib/payu-result";

export const dynamic = "force-dynamic";

// Server-to-server confirmation from PayU (set this URL in PayU Dashboard → Webhooks).
// Covers customers who pay but close the browser before returning to the site.
export async function POST(req) {
  try {
    const p = await readPayuBody(req);
    const db = await getDb();
    const r = await applyPayuResult(db, p);
    if (!r.ok && r.reason === "bad-hash") return new Response("invalid hash", { status: 400 });
    return new Response("ok");
  } catch (e) {
    console.error("PayU webhook error", e);
    return new Response("error", { status: 500 });
  }
}
