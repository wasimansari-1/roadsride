// Small in-memory limiter. On serverless it is per-instance (best effort),
// which is enough to stop a single client from spamming forms or login.
const buckets = new Map();

export function rateLimit(req, key, limit = 10, windowMs = 60_000) {
  const ip =
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    req.headers.get("x-real-ip") ||
    "local";
  const id = `${key}:${ip}`;
  const now = Date.now();
  const b = buckets.get(id);
  if (!b || b.reset < now) {
    buckets.set(id, { count: 1, reset: now + windowMs });
    if (buckets.size > 5000) {
      for (const [k, v] of buckets) if (v.reset < now) buckets.delete(k);
    }
    return true;
  }
  b.count += 1;
  return b.count <= limit;
}

export function tooMany() {
  return Response.json({ error: "Too many requests. Please wait a minute and try again." }, { status: 429 });
}
