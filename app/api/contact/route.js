import { getDb } from "@/lib/db";
import { str, text, cleanPhone, isEmail, readJson } from "@/lib/validate";
import { rateLimit, tooMany } from "@/lib/ratelimit";

export const dynamic = "force-dynamic";

export async function POST(req) {
  if (!rateLimit(req, "contact", 5, 60_000)) return tooMany();
  try {
    const b = await readJson(req, 10_000);
    if (b.website) return Response.json({ ok: true }); // honeypot field
    const msg = {
      name: str(b.name, 80),
      phone: cleanPhone(b.phone),
      email: str(b.email, 120).toLowerCase(),
      subject: str(b.subject, 120),
      message: text(b.message, 2000),
      read: false,
      createdAt: new Date(),
    };
    if (msg.name.length < 2) return Response.json({ error: "Please enter your name" }, { status: 400 });
    if (msg.phone.length !== 10 && !isEmail(msg.email)) {
      return Response.json({ error: "Please give a phone number or email so we can reply" }, { status: 400 });
    }
    if (msg.message.length < 5) return Response.json({ error: "Please write your message" }, { status: 400 });
    const db = await getDb();
    await db.collection("messages").insertOne(msg);
    return Response.json({ ok: true });
  } catch (e) {
    console.error(e);
    return Response.json({ error: "Could not send your message. Please try WhatsApp." }, { status: 500 });
  }
}
