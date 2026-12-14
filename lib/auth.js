import crypto from "crypto";
import { cookies } from "next/headers";

const COOKIE = "rr_admin";
const MAX_AGE = 60 * 60 * 24 * 7; // 7 days

function secret() {
  const s = process.env.AUTH_SECRET;
  if (!s || s.length < 16) throw new Error("AUTH_SECRET is missing or too short");
  return s;
}

// `purpose` gives each kind of token its own key, so a customer token can never pass as an admin one.
function keyFor(purpose) {
  return purpose === "admin" ? secret() : `${secret()}:${purpose}`;
}

export function sign(payload, purpose = "admin") {
  const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const sig = crypto.createHmac("sha256", keyFor(purpose)).update(body).digest("base64url");
  return `${body}.${sig}`;
}

export function verify(token, purpose = "admin") {
  if (!token || typeof token !== "string" || !token.includes(".")) return null;
  const [body, sig] = token.split(".");
  const expected = crypto.createHmac("sha256", keyFor(purpose)).update(body).digest("base64url");
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const data = JSON.parse(Buffer.from(body, "base64url").toString());
    if (!data.exp || data.exp < Date.now()) return null;
    return data;
  } catch {
    return null;
  }
}

function safeEqual(a, b) {
  const ha = crypto.createHash("sha256").update(String(a)).digest();
  const hb = crypto.createHash("sha256").update(String(b)).digest();
  return crypto.timingSafeEqual(ha, hb);
}

export function checkCredentials(username, password) {
  const e = process.env.ADMIN_USERNAME || process.env.ADMIN_EMAIL || "";
  const p = process.env.ADMIN_PASSWORD || "";
  if (!e || !p) return false;
  return safeEqual(String(username).trim().toLowerCase(), e.trim().toLowerCase()) && safeEqual(password, p);
}

export async function createSession(user) {
  const token = sign({ user, exp: Date.now() + MAX_AGE * 1000 });
  const jar = await cookies();
  jar.set(COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/",
    maxAge: MAX_AGE,
  });
}

export async function destroySession() {
  const jar = await cookies();
  jar.delete(COOKIE);
}

export async function getAdmin() {
  const jar = await cookies();
  return verify(jar.get(COOKIE)?.value);
}

// Wrap an admin route handler: returns 401 unless a valid session cookie is present.
export function adminOnly(handler) {
  return async (req, ctx) => {
    const admin = await getAdmin();
    if (!admin) return Response.json({ error: "Unauthorized" }, { status: 401 });
    try {
      return await handler(req, ctx, admin);
    } catch (err) {
      console.error(err);
      return Response.json({ error: err.publicMessage || "Server error" }, { status: err.status || 500 });
    }
  };
}
