"use client";

import { useEffect } from "react";
import { CheckCircle2, AlertCircle } from "lucide-react";

export default function Toast({ toast, onDone }) {
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(onDone, 2600);
    return () => clearTimeout(t);
  }, [toast, onDone]);

  if (!toast) return null;
  const err = toast.kind === "err";
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-20 z-[60] flex justify-center px-4 sm:bottom-8" role="status" aria-live="polite">
      <div key={toast.id} className="anim-fade flex max-w-sm items-center gap-2.5 rounded-lg bg-ink px-4 py-3 text-sm text-white shadow-xl">
        {err ? <AlertCircle className="h-4 w-4 shrink-0 text-rose-300" /> : <CheckCircle2 className="h-4 w-4 shrink-0 text-brand" />}
        <span>{toast.message}</span>
      </div>
    </div>
  );
}
