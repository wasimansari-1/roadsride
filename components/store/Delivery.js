"use client";

import { useEffect, useState } from "react";
import { Check, PackageCheck, Truck } from "lucide-react";

const fmt = (d) => d.toLocaleDateString("en-IN", { day: "numeric", month: "short" });
const plus = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);

// Dates are worked out in the browser (the page itself is cached), from the admin's day settings.
export function useDeliveryDates(settings) {
  const [dates, setDates] = useState(null);
  useEffect(() => {
    const now = new Date();
    const ship = Math.max(0, Number(settings.dispatchDays ?? 1));
    const min = Math.max(1, Number(settings.deliveryMinDays ?? 5));
    const max = Math.max(min, Number(settings.deliveryMaxDays ?? 7));
    setDates({
      ordered: fmt(now),
      shipped: ship ? `${fmt(plus(now, ship))}` : fmt(now),
      delivered: min === max ? fmt(plus(now, min)) : `${fmt(plus(now, min))} – ${fmt(plus(now, max))}`,
      by: fmt(plus(now, max)),
      min,
      max,
    });
  }, [settings.dispatchDays, settings.deliveryMinDays, settings.deliveryMaxDays]);
  return dates;
}

export function DeliveryTimeline({ settings, className = "" }) {
  const d = useDeliveryDates(settings);
  if (!d) return <div className={`h-[116px] ${className}`} aria-hidden="true" />;
  const steps = [
    { icon: Check, label: "Ordered", date: d.ordered, done: true },
    { icon: Truck, label: "Shipped", date: d.shipped },
    { icon: PackageCheck, label: "Delivered", date: d.delivered },
  ];
  return (
    <div className={`rounded-xl border border-line bg-white p-4 ${className}`}>
      <p className="text-sm font-semibold">Estimated delivery</p>
      <p className="text-xs text-muted">Usually delivered in {d.min === d.max ? d.min : `${d.min}–${d.max}`} days</p>
      <ol className="relative mt-4 grid grid-cols-3 text-center">
        <span className="absolute top-4 right-[16.6%] left-[16.6%] h-0.5 bg-line" aria-hidden="true" />
        <span className="absolute top-4 left-[16.6%] h-0.5 w-[16.6%] bg-brand" aria-hidden="true" />
        {steps.map(({ icon: Icon, label, date, done }) => (
          <li key={label} className="relative flex min-w-0 flex-col items-center px-1">
            <span className={`flex h-8 w-8 items-center justify-center rounded-full border-2 ${done ? "border-brand bg-brand text-ink" : "border-line bg-white text-muted"}`}>
              <Icon className="h-4 w-4" strokeWidth={2.5} />
            </span>
            <span className="mt-1.5 text-[11px] font-semibold tracking-wide text-muted uppercase">{label}</span>
            <span className="text-xs font-semibold sm:text-sm">{date}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}
