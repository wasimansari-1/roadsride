import { getAdmin } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET() {
  const admin = await getAdmin().catch(() => null);
  if (!admin) return Response.json({ error: "Unauthorized" }, { status: 401 });
  return Response.json({ user: admin.user || admin.email });
}
