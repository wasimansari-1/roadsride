"use client";

import { useEffect, useState } from "react";
import { Code2 } from "lucide-react";
import { useStore } from "../store/context";
import { api } from "./api";
import { AdminHead, Loading, ErrorBox } from "./shared";
import { Spinner } from "../store/ui";

const FIELDS = [
  {
    key: "snippetHead",
    title: "Header (<head>)",
    hint: "Paste Meta Pixel base code, Google Analytics (gtag.js), Google Tag Manager head script, or domain verification <meta> tags.",
    placeholder: '<!-- Example: Meta verification or Google tag -->\n<meta name="facebook-domain-verification" content="..." />',
  },
  {
    key: "snippetBody",
    title: "Body (after <body> opens)",
    hint: "Paste Google Tag Manager <noscript> iframe, tracking pixels, or scripts that need to load right at the start of the page body.",
    placeholder: "<!-- Example: GTM noscript -->\n<noscript>...</noscript>",
  },
  {
    key: "snippetFooter",
    title: "Footer (before </body> closes)",
    hint: "Paste conversion scripts, ad remarketing tags, or chat/analytics widgets that load at the bottom of the storefront.",
    placeholder: "<!-- Example: Footer tracking script -->\n<script>...</script>",
  },
];

export default function CodeSnippets() {
  const { notify } = useStore();
  const [form, setForm] = useState(null);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    api("settings")
      .then((d) =>
        setForm({
          snippetHead: d.settings.snippetHead || "",
          snippetBody: d.settings.snippetBody || "",
          snippetFooter: d.settings.snippetFooter || "",
        })
      )
      .catch((e) => setError(e.message));
  }, []);

  if (error && !form) return <ErrorBox error={error} />;
  if (!form) return <Loading />;

  async function save(e) {
    e.preventDefault();
    setSaving(true);
    try {
      const d = await api("settings", { method: "PUT", body: form });
      setForm({
        snippetHead: d.settings.snippetHead || "",
        snippetBody: d.settings.snippetBody || "",
        snippetFooter: d.settings.snippetFooter || "",
      });
      notify("Code snippets saved. The storefront updates in a few seconds.");
    } catch (err) {
      notify(err.message, "err");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={save}>
      <AdminHead
        title="Code Snippets"
        subtitle="Add Meta Pixel, Google Ads / Analytics, verification meta tags, or custom scripts to your storefront"
        actions={
          <button type="submit" className="btn-primary py-2" disabled={saving}>
            {saving ? <Spinner /> : "Save snippets"}
          </button>
        }
      />

      <div className="mb-5 flex items-start gap-3 rounded-xl border border-sky-200 bg-sky-50/70 p-4 text-sm text-sky-900">
        <Code2 className="mt-0.5 h-5 w-5 shrink-0 text-sky-700" />
        <div>
          <p className="font-semibold">Applies to the public storefront only</p>
          <p className="mt-0.5 text-xs text-sky-800">
            Your scripts and meta tags run on the live store pages and never affect the admin panel. Always double-check pasted tags before saving.
          </p>
        </div>
      </div>

      <div className="space-y-5">
        {FIELDS.map((f) => (
          <section key={f.key} className="card p-4 sm:p-5">
            <div className="mb-2 flex items-center justify-between gap-2">
              <label htmlFor={`snip-${f.key}`} className="font-semibold">
                {f.title}
              </label>
              <span className="text-xs text-muted">{form[f.key].length.toLocaleString()} / 25,000 chars</span>
            </div>
            <p className="mb-3 text-xs text-muted">{f.hint}</p>
            <textarea
              id={`snip-${f.key}`}
              rows={7}
              maxLength={25000}
              spellCheck={false}
              value={form[f.key]}
              onChange={(e) => setForm((x) => ({ ...x, [f.key]: e.target.value }))}
              placeholder={f.placeholder}
              className="input resize-y bg-paper font-mono text-xs leading-relaxed"
            />
          </section>
        ))}
      </div>
    </form>
  );
}
