import { clearCustomerSession } from "@/lib/customer";

export const dynamic = "force-dynamic";

export async function POST() {
  await clearCustomerSession();
  return Response.json({ ok: true });
}
