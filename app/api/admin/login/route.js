import { checkCredentials, createSession } from "@/lib/auth";
import { readJson, str } from "@/lib/validate";
import { rateLimit, tooMany } from "@/lib/ratelimit";

export const dynamic = "force-dynamic";

export async function POST(req) {
  if (!rateLimit(req, "login", 6, 5 * 60_000)) return tooMany();
  try {
    const b = await readJson(req, 2_000);
    const username = str(b.username ?? b.email, 120).toLowerCase();
    if (!checkCredentials(username, String(b.password || ""))) {
      return Response.json({ error: "Wrong username or password" }, { status: 401 });
    }
    await createSession(username);
    return Response.json({ ok: true, user: username });
  } catch (e) {
    console.error(e);
    return Response.json({ error: "Login failed. Check server settings." }, { status: 500 });
  }
}
