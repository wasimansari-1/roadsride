// YouTube links pasted by the admin: watch?v=, youtu.be/, shorts/, embed/, live/ or a bare id.
const ID = /^[A-Za-z0-9_-]{11}$/;

export function parseYouTube(input) {
  const raw = String(input || "").trim();
  if (ID.test(raw)) return { id: raw, short: false };
  let u;
  try {
    u = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`);
  } catch {
    return null;
  }
  const host = u.hostname.replace(/^(www\.|m\.|music\.)/, "");
  let id = "";
  let short = false;
  if (host === "youtu.be") id = u.pathname.slice(1).split("/")[0];
  else if (host === "youtube.com" || host === "youtube-nocookie.com") {
    const [, kind, rest] = u.pathname.split("/");
    if (kind === "watch") id = u.searchParams.get("v") || "";
    else if (["shorts", "embed", "live", "v"].includes(kind)) {
      id = rest || "";
      short = kind === "shorts";
    }
  }
  return ID.test(id) ? { id, short } : null;
}

// Clean list saved on a product: [{ id, short }], no repeats, up to 8.
export function cleanVideos(list) {
  const out = [];
  for (const v of Array.isArray(list) ? list : []) {
    const id = String(v?.id || "");
    if (ID.test(id) && !out.some((x) => x.id === id)) out.push({ id, short: !!v.short });
  }
  return out.slice(0, 8);
}

export const ytThumb = (id) => `https://i.ytimg.com/vi/${id}/hqdefault.jpg`;
export const ytEmbed = (id) => `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&playsinline=1&rel=0&modestbranding=1`;
