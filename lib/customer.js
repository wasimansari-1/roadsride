import crypto from "crypto";
import { cookies } from "next/headers";
import { ObjectId } from "mongodb";
import { sign, verify } from "./auth";
import { getDb } from "./db";

const COOKIE = "rr_customer";
// Stays logged in for 20 days after the last visit (renewed by /api/account/me), until log out.
const MAX_AGE = 60 * 60 * 24 * 20;
const RENEW_AFTER = 60 * 60 * 24 * 1000; // re-issue the cookie at most once a day

export async function setCustomerSession(id) {
  const jar = await cookies();
  jar.set(COOKIE, sign({ cid: String(id), exp: Date.now() + MAX_AGE * 1000 }, "customer"), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: MAX_AGE,
  });
}

export async function clearCustomerSession() {
  (await cookies()).delete(COOKIE);
}

// The logged-in customer document, or null. renew: push the 20 days forward (once a day).
export async function getCustomer(db, { renew = false } = {}) {
  const data = verify((await cookies()).get(COOKIE)?.value, "customer");
  if (!data?.cid || !ObjectId.isValid(data.cid)) return null;
  const c = await (db || (await getDb())).collection("customers").findOne({ _id: new ObjectId(data.cid) });
  if (c && renew && (!data.exp || data.exp - Date.now() < MAX_AGE * 1000 - RENEW_AFTER)) await setCustomerSession(c._id);
  return c;
}

export function publicCustomer(c) {
  return c ? { id: String(c._id), name: c.name || "", phone: c.phone || "", email: c.email || "" } : null;
}

// OTP codes are stored only as a keyed hash.
export function hashCode(target, code) {
  return crypto.createHmac("sha256", process.env.AUTH_SECRET || "").update(`${target}:${code}`).digest("hex");
}
