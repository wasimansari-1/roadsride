"use client";

import { useCallback, useEffect, useState } from "react";
import { Download, MessageCircle, Phone } from "lucide-react";
import { api, downloadCsv } from "./api";
import { AdminHead, Loading, ErrorBox, Empty } from "./shared";
import { fmtDate } from "@/lib/format";

export default function Subscribers() {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [tab, setTab] = useState("leads");

  const load = useCallback(() => {
    setError("");
    api("subscribers")
      .then((d) => setData({ subscribers: d.subscribers, leads: d.leads || [] }))
      .catch((e) => setError(e.message));
  }, []);
  useEffect(load, [load]);

  const leads = data?.leads || [];
  const subs = data?.subscribers || [];

  function exportCsv() {
    if (tab === "leads") downloadCsv("roadsride-offer-leads.csv", [["Mobile", "Email", "Coupon", "Date"], ...leads.map((l) => [l.phone, l.email || "", l.code || "", fmtDate(l.createdAt)])]);
    else downloadCsv("roadsride-subscribers.csv", [["Email", "Joined"], ...subs.map((s) => [s.email, fmtDate(s.createdAt)])]);
  }

  const count = tab === "leads" ? leads.length : subs.length;

  return (
    <>
      <AdminHead
        title="Subscribers & leads"
        subtitle="People who left their details: newsletter sign-ups and the checkout offer pop-up"
        actions={
          count > 0 && (
            <button type="button" className="btn-outline py-2" onClick={exportCsv}>
              <Download className="h-4 w-4" /> Export CSV
            </button>
          )
        }
      />
      <div className="mb-4 flex gap-1">
        {[
          ["leads", "Offer leads", leads.length],
          ["subs", "Newsletter", subs.length],
        ].map(([k, label, n]) => (
          <button key={k} type="button" onClick={() => setTab(k)} className={`rounded-lg px-3 py-2 text-sm font-medium ${tab === k ? "bg-ink text-white" : "bg-white text-ink-2 hover:bg-ink/5"}`}>
            {label} {data && <span className={`ml-1 text-xs ${tab === k ? "text-white/70" : "text-muted"}`}>{n}</span>}
          </button>
        ))}
      </div>
      {error ? (
        <ErrorBox error={error} onRetry={load} />
      ) : !data ? (
        <Loading />
      ) : tab === "leads" ? (
        leads.length === 0 ? (
          <Empty>No leads yet. Turn on the checkout offer pop-up in Settings to collect mobile numbers.</Empty>
        ) : (
          <ul className="card divide-y divide-line">
            {leads.map((l) => (
              <li key={l._id} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-4 py-3 text-sm">
                <span className="font-medium">{l.phone}</span>
                {l.email && <span className="min-w-0 truncate text-muted">{l.email}</span>}
                <span className="ml-auto flex shrink-0 items-center gap-1">
                  <a href={`tel:+91${l.phone}`} className="btn-ghost px-2 py-1 text-xs" aria-label={`Call ${l.phone}`}><Phone className="h-3.5 w-3.5" /></a>
                  <a href={`https://wa.me/91${l.phone}`} target="_blank" rel="noopener noreferrer" className="btn-ghost px-2 py-1 text-xs" aria-label={`WhatsApp ${l.phone}`}><MessageCircle className="h-3.5 w-3.5" /></a>
                  <span className="text-xs text-muted">{fmtDate(l.createdAt)}</span>
                </span>
              </li>
            ))}
          </ul>
        )
      ) : subs.length === 0 ? (
        <Empty>No subscribers yet.</Empty>
      ) : (
        <ul className="card divide-y divide-line">
          {subs.map((s) => (
            <li key={s._id} className="flex items-center justify-between gap-3 px-4 py-3 text-sm">
              <span className="min-w-0 truncate">{s.email}</span>
              <span className="shrink-0 text-xs text-muted">{fmtDate(s.createdAt)}</span>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
