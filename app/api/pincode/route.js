import { normalizeIndianState, stateFromPincodePrefix } from "@/lib/pincode";

export async function GET(req) {
  const code = (new URL(req.url).searchParams.get("code") || "").replace(/\D/g, "");
  if (!/^[1-9]\d{5}$/.test(code)) {
    return Response.json({ error: "Invalid pincode" }, { status: 400 });
  }

  let state = "";
  let city = "";

  try {
    const res = await fetch(`https://api.postalpincode.in/pincode/${code}`, {
      signal: AbortSignal.timeout(3000),
      next: { revalidate: 86400 },
    });
    if (res.ok) {
      const data = await res.json();
      const po = Array.isArray(data) ? data[0]?.PostOffice?.[0] : null;
      if (po) {
        state = normalizeIndianState(po.State || po.Circle);
        const rawCity = String(po.District || po.Block || po.Region || "").trim();
        city = rawCity && rawCity.toLowerCase() !== "na" ? rawCity : "";
      }
    }
  } catch {
    // Fall back to prefix lookup when upstream India Post API is slow or unreachable.
  }

  if (!state) state = stateFromPincodePrefix(code);

  return Response.json(
    { ok: !!state, state, city },
    { headers: { "Cache-Control": "public, s-maxage=86400, stale-while-revalidate=604800" } }
  );
}
