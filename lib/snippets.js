const ATTR_MAP = {
  class: "className",
  charset: "charSet",
  crossorigin: "crossOrigin",
  "http-equiv": "httpEquiv",
  referrerpolicy: "referrerPolicy",
  nomodule: "noModule",
  fetchpriority: "fetchPriority",
};

const BOOL_ATTRS = new Set(["async", "defer", "nomodule"]);

function parseAttrs(raw = "") {
  const props = {};
  const re = /([a-zA-Z_:][\w:.-]*)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;
  let m;
  while ((m = re.exec(raw))) {
    const rawKey = m[1].toLowerCase();
    const key = ATTR_MAP[rawKey] || m[1];
    const val = m[2] ?? m[3] ?? m[4];
    if (BOOL_ATTRS.has(rawKey)) {
      props[key] = val === undefined ? true : val !== "false";
    } else if (rawKey === "crossorigin" && val === undefined) {
      props[key] = "anonymous";
    } else {
      props[key] = val ?? "";
    }
  }
  return props;
}

/**
 * Splits a raw HTML snippet string (Meta Pixel, Google Tag, verification <meta>, etc.)
 * into typed tokens so React 19 / Next.js can hoist head tags and execute scripts cleanly.
 */
export function parseHtmlSnippet(raw = "") {
  const src = String(raw || "").trim();
  if (!src) return [];

  const tokens = [];
  const re = /<!--[\s\S]*?-->|<script\b([^>]*)>([\s\S]*?)<\/script>|<style\b([^>]*)>([\s\S]*?)<\/style>|<noscript\b([^>]*)>([\s\S]*?)<\/noscript>|<(meta|link)\b([^>]*?)\/?>/gi;
  let last = 0;
  let m;

  while ((m = re.exec(src))) {
    if (m.index > last) {
      const gap = src.slice(last, m.index).trim();
      if (gap) tokens.push({ type: "html", content: gap });
    }
    if (m[0].startsWith("<!--")) {
      // Strip HTML comments outside script/style blocks.
    } else if (m[1] !== undefined) {
      tokens.push({ type: "script", props: parseAttrs(m[1]), content: m[2] || "" });
    } else if (m[3] !== undefined) {
      tokens.push({ type: "style", props: parseAttrs(m[3]), content: m[4] || "" });
    } else if (m[5] !== undefined) {
      tokens.push({ type: "noscript", props: parseAttrs(m[5]), content: m[6] || "" });
    } else if (m[7]) {
      tokens.push({ type: m[7].toLowerCase(), props: parseAttrs(m[8]) });
    }
    last = re.lastIndex;
  }

  if (last < src.length) {
    const tail = src.slice(last).trim();
    if (tail) tokens.push({ type: "html", content: tail });
  }
  return tokens;
}
