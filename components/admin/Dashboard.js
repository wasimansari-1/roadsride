"use client";

import { useCallback, useEffect, useState } from "react";
import { IndianRupee, ShoppingCart, Clock, Mail, AlertTriangle } from "lucide-react";
import { api } from "./api";
import { AdminHead, Loading, ErrorBox, StatusBadge } from "./shared";
import { Img } from "../store/ui";
import { inr, fmtDate } from "@/lib/format";

export default function Dashboard() {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");

  const load = useCallback(() => {
    setError("");
    api("stats")
      .then(setData)
      .catch((e) => setError(e.message));
  }, []);
  useEffect(load, [load]);

  if (error) return <ErrorBox error={error} onRetry={load} />;
  if (!data) return <Loading />;

  const tiles = [
    { label: "Revenue, last 30 days", value: inr(data.last30.revenue), sub: plural(data.last30.count, "order"), icon: IndianRupee },
    { label: "Today", value: inr(data.today.revenue), sub: plural(data.today.count, "order"), icon: ShoppingCart },
    { label: "Waiting to confirm", value: data.status.pending || 0, sub: "Pending orders", icon: Clock, href: "/admin/orders?status=pending" },
    { label: "Unread messages", value: data.unread, sub: "From contact form", icon: Mail, href: "/admin/messages" },
  ];

  return (
    <>
      <AdminHead title="Dashboard" subtitle={`${data.totalOrders} orders in total · ${inr(data.totalRevenue)} lifetime sales (excluding cancelled)`} />

      <div className="grid grid-cols-1 gap-3 xs:grid-cols-2 lg:grid-cols-4">
        {tiles.map(({ label, value, sub, icon: Icon, href }) => {
          const inner = (
            <>
              <div className="flex items-start justify-between gap-2">
                <p className="text-sm text-muted">{label}</p>
                <Icon className="h-4 w-4 shrink-0 text-muted" />
              </div>
              <p className="mt-2 text-2xl font-bold tabular-nums sm:text-3xl">{value}</p>
              <p className="mt-1 text-xs text-muted">{sub}</p>
            </>
          );
          return href ? (
            <a key={label} href={href} className="card min-w-0 p-4 transition-colors hover:border-ink/30 sm:p-5">
              {inner}
            </a>
          ) : (
            <div key={label} className="card min-w-0 p-4 sm:p-5">
              {inner}
            </div>
          );
        })}
      </div>

      <RevenueChart days={data.days} />

      <div className="mt-5 grid gap-5 lg:grid-cols-5">
        <section className="card min-w-0 lg:col-span-3">
          <div className="flex items-center justify-between border-b border-line px-4 py-3 sm:px-5">
            <h2 className="font-semibold">Recent orders</h2>
            <a href="/admin/orders" className="text-sm font-medium text-muted hover:text-ink">View all</a>
          </div>
          {data.recent.length === 0 ? (
            <p className="px-5 py-10 text-center text-sm text-muted">No orders yet.</p>
          ) : (
            <ul className="divide-y divide-line">
              {data.recent.map((o) => (
                <li key={o._id}>
                  <a href={`/admin/orders?open=${o._id}`} className="flex items-center gap-3 px-4 py-3 hover:bg-paper sm:px-5">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">{o.customer?.name}</p>
                      <p className="truncate text-xs text-muted">
                        {o.orderId} · {o.customer?.city} · {fmtDate(o.createdAt)}
                      </p>
                    </div>
                    <div className="flex shrink-0 flex-col items-end gap-1">
                      <span className="text-sm font-semibold">{inr(o.total)}</span>
                      <StatusBadge status={o.status} />
                    </div>
                  </a>
                </li>
              ))}
            </ul>
          )}
        </section>

        <div className="min-w-0 space-y-5 lg:col-span-2">
          <section className="card">
            <h2 className="border-b border-line px-4 py-3 font-semibold sm:px-5">Top products</h2>
            {data.top.length === 0 ? (
              <p className="px-5 py-8 text-center text-sm text-muted">No sales yet.</p>
            ) : (
              <ul className="divide-y divide-line">
                {data.top.map((p) => (
                  <li key={p._id} className="flex items-center gap-3 px-4 py-2.5 sm:px-5">
                    <div className="relative h-10 w-10 shrink-0 overflow-hidden rounded-md bg-paper">
                      <Img src={p.image} alt="" sizes="40px" />
                    </div>
                    <p className="min-w-0 flex-1 truncate text-sm">{p.name}</p>
                    <span className="shrink-0 text-sm font-semibold tabular-nums">{p.qty} sold</span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {data.lowStock.length > 0 && (
            <section className="card">
              <h2 className="flex items-center gap-2 border-b border-line px-4 py-3 font-semibold sm:px-5">
                <AlertTriangle className="h-4 w-4 text-warn" /> Low stock
              </h2>
              <ul className="divide-y divide-line">
                {data.lowStock.map((p) => (
                  <li key={p._id}>
                    <a href={`/admin/products/${p._id}`} className="flex items-center justify-between gap-3 px-4 py-2.5 text-sm hover:bg-paper sm:px-5">
                      <span className="min-w-0 truncate">{p.name}</span>
                      <span className={`shrink-0 font-semibold ${p.stock <= 0 ? "text-err" : "text-warn"}`}>{p.stock <= 0 ? "Out of stock" : `${p.stock} left`}</span>
                    </a>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      </div>
    </>
  );
}

// Single series, so one ink colour and no legend; hover/focus shows the exact value.
function RevenueChart({ days }) {
  const [hover, setHover] = useState(null);
  const [table, setTable] = useState(false);
  const max = Math.max(...days.map((d) => d.revenue), 1);
  const nice = niceMax(max);
  const ticks = [0, nice / 2, nice];
  const label = (d) => new Date(d + "T00:00:00").toLocaleDateString("en-IN", { day: "numeric", month: "short" });
  const total = days.reduce((s, d) => s + d.revenue, 0);

  return (
    <section className="card mt-5 p-4 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="font-semibold">Daily sales</h2>
          <p className="text-sm text-muted">Last 30 days · {inr(total)}</p>
        </div>
        <button type="button" onClick={() => setTable((t) => !t)} className="text-sm font-medium text-muted hover:text-ink">
          {table ? "Show chart" : "Show table"}
        </button>
      </div>

      {table ? (
        <div className="mt-4 max-h-72 overflow-auto">
          <table className="w-full text-sm">
            <thead className="sticky top-0 bg-white text-left text-xs text-muted">
              <tr>
                <th className="py-2 font-medium">Date</th>
                <th className="py-2 text-right font-medium">Orders</th>
                <th className="py-2 text-right font-medium">Revenue</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {[...days].reverse().map((d) => (
                <tr key={d.date}>
                  <td className="py-1.5">{label(d.date)}</td>
                  <td className="py-1.5 text-right tabular-nums">{d.count}</td>
                  <td className="py-1.5 text-right tabular-nums">{inr(d.revenue)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="mt-4 flex gap-2">
          <div className="relative flex h-48 w-12 shrink-0 flex-col justify-between pb-5 text-right text-[11px] text-muted tabular-nums sm:h-56">
            {[...ticks].reverse().map((t) => (
              <span key={t} className="-translate-y-1/2 leading-none first:translate-y-0 last:translate-y-0">
                {t >= 1000 ? `₹${(t / 1000).toFixed(t % 1000 ? 1 : 0)}k` : `₹${t}`}
              </span>
            ))}
          </div>
          <div className="relative min-w-0 flex-1">
            <div className="relative h-48 sm:h-56" onMouseLeave={() => setHover(null)}>
              <div className="pointer-events-none absolute inset-x-0 bottom-5 top-0 flex flex-col justify-between">
                {ticks.map((t) => (
                  <span key={t} className="block h-px bg-line" />
                ))}
              </div>
              <div className="absolute inset-x-0 top-0 bottom-5 flex items-end gap-[2px]">
                {days.map((d, i) => (
                  <button
                    key={d.date}
                    type="button"
                    className="group relative flex h-full min-w-0 flex-1 items-end focus:outline-none"
                    onMouseEnter={() => setHover(i)}
                    onFocus={() => setHover(i)}
                    onBlur={() => setHover(null)}
                    aria-label={`${label(d.date)}: ${inr(d.revenue)}, ${d.count} orders`}
                  >
                    <span
                      className={`block w-full rounded-t-[4px] transition-colors ${hover === i ? "bg-brand-700" : "bg-ink"}`}
                      style={{ height: d.revenue > 0 ? `max(3px, ${(d.revenue / nice) * 100}%)` : 0 }}
                    />
                  </button>
                ))}
              </div>
              <div className="absolute inset-x-0 bottom-0 flex justify-between text-[11px] text-muted">
                <span>{label(days[0].date)}</span>
                <span>{label(days[days.length - 1].date)}</span>
              </div>
              {hover !== null && (
                <div
                  className="pointer-events-none absolute top-0 z-10 -translate-x-1/2 rounded-lg bg-ink px-2.5 py-1.5 text-xs whitespace-nowrap text-white shadow-lg"
                  style={{ left: `${Math.min(88, Math.max(12, ((hover + 0.5) / days.length) * 100))}%` }}
                >
                  <p className="font-semibold">{inr(days[hover].revenue)}</p>
                  <p className="text-white/70">
                    {label(days[hover].date)} · {plural(days[hover].count, "order")}
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

function niceMax(v) {
  const p = Math.pow(10, Math.floor(Math.log10(v)));
  const n = v / p;
  const step = n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10;
  return step * p;
}

function plural(n, word) {
  return `${n} ${word}${n === 1 ? "" : "s"}`;
}
