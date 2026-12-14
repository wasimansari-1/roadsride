"use client";

import { useCallback, useEffect, useState } from "react";
import { Search, Download, MessageCircle, Phone } from "lucide-react";
import { api, downloadCsv } from "./api";
import { AdminHead, Loading, ErrorBox, Empty } from "./shared";
import { inr, fmtDate } from "@/lib/format";

export default function Customers() {
  const [list, setList] = useState(null);
  const [error, setError] = useState("");
  const [q, setQ] = useState("");
  const [query, setQuery] = useState("");

  const load = useCallback(() => {
    setError("");
    api(`customers${query ? `?q=${encodeURIComponent(query)}` : ""}`)
      .then((d) => setList(d.customers))
      .catch((e) => setError(e.message));
  }, [query]);
  useEffect(load, [load]);
  useEffect(() => {
    const t = setTimeout(() => setQuery(q.trim()), 350);
    return () => clearTimeout(t);
  }, [q]);

  return (
    <>
      <AdminHead
        title="Customers"
        subtitle="Everyone who has placed an order, grouped by mobile number"
        actions={
          list?.length > 0 && (
            <button
              type="button"
              className="btn-outline py-2"
              onClick={() =>
                downloadCsv("roadsride-customers.csv", [
                  ["Name", "Phone", "Email", "City", "State", "Orders", "Total spent", "Last order"],
                  ...list.map((c) => [c.name, c.phone, c.email, c.city, c.state, c.orders, c.spent, fmtDate(c.lastOrder)]),
                ])
              }
            >
              <Download className="h-4 w-4" /> Export CSV
            </button>
          )
        }
      />
      <div className="relative mb-4">
        <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted" />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by name or phone" className="input pl-9" />
      </div>
      {error ? (
        <ErrorBox error={error} onRetry={load} />
      ) : !list ? (
        <Loading />
      ) : list.length === 0 ? (
        <Empty>No customers yet. They appear here after their first order.</Empty>
      ) : (
        <ul className="grid gap-2 md:grid-cols-2">
          {list.map((c) => (
            <li key={c.phone} className="card flex items-center gap-3 p-3.5">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-100 font-semibold">{(c.name || "?").charAt(0).toUpperCase()}</span>
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium">{c.name}</p>
                <p className="truncate text-xs text-muted">
                  +91 {c.phone} · {c.city}
                </p>
                <p className="mt-0.5 text-xs text-muted">
                  {c.orders} {c.orders === 1 ? "order" : "orders"} · {inr(c.spent)} · last {fmtDate(c.lastOrder)}
                </p>
              </div>
              <div className="flex shrink-0">
                <a href={`tel:+91${c.phone}`} className="flex h-9 w-9 items-center justify-center rounded-lg text-muted hover:bg-ink/5 hover:text-ink" aria-label="Call">
                  <Phone className="h-4 w-4" />
                </a>
                <a href={`https://wa.me/91${c.phone}`} target="_blank" rel="noopener noreferrer" className="flex h-9 w-9 items-center justify-center rounded-lg text-muted hover:bg-ink/5 hover:text-ink" aria-label="WhatsApp">
                  <MessageCircle className="h-4 w-4" />
                </a>
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
