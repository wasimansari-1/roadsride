// Clean URL route parser shared by SSR pages and the client-side store router.
export function parsePath(pathname = "/", search = "") {
  const raw = String(pathname || "/").split("?")[0].replace(/^\/+|\/+$/g, "");
  const parts = raw ? raw.split("/").filter(Boolean).map((s) => decodeURIComponent(s)) : [];
  const query = Object.fromEntries(new URLSearchParams(search || ""));
  return { name: parts[0] || "home", param: parts[1] || "", rest: parts.slice(1), query };
}

export function normalizeStoreUrl(path) {
  const raw = String(path || "/").replace(/^#/, "");
  return raw.startsWith("/") ? raw : `/${raw}`;
}
