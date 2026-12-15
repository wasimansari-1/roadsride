import { getCustomer, publicCustomer } from "@/lib/customer";
import { otpChannels } from "@/lib/otp-send";
import { str, readJson } from "@/lib/validate";
import { getDb } from "@/lib/db";
import { getSettings } from "@/lib/store";

export const dynamic = "force-dynamic";

// The logged-in customer (or null) and which login methods are available.
export async function GET() {
  try {
    const db = await getDb();
    const { email, sms } = otpChannels(await getSettings(db));
    return Response.json({ customer: publicCustomer(await getCustomer(db, { renew: true })), channels: { email, sms } });
  } catch {
    const { email, sms } = otpChannels();
    return Response.json({ customer: null, channels: { email, sms } });
  }
}

// PATCH { name }: lets a customer set the name shown on their reviews.
export async function PATCH(req) {
  const db = await getDb();
  const c = await getCustomer(db);
  if (!c) return Response.json({ error: "Please log in" }, { status: 401 });
  const name = str((await readJson(req, 500)).name, 60);
  if (name.length < 2) return Response.json({ error: "Please enter your name" }, { status: 400 });
  await db.collection("customers").updateOne({ _id: c._id }, { $set: { name } });
  return Response.json({ customer: publicCustomer({ ...c, name }) });
}
