"use client";

import { useCallback, useEffect, useState } from "react";
import { Download } from "lucide-react";
import { api, downloadCsv } from "./api";
import { AdminHead, Loading, ErrorBox, Empty } from "./shared";
import { fmtDate } from "@/lib/format";

export default function Subscribers() {
  const [list, setList] = useState(null);
  const [error, setError] = useState("");

  const load = useCallback(() => {
    setError("");
    api("subscribers")
      .then((d) => setList(d.subscribers))
      .catch((e) => setError(e.message));
  }, []);
  useEffect(load, [load]);

  return (
    <>
      <AdminHead
        title="Newsletter subscribers"
        subtitle={list ? `${list.length} emails` : " "}
        actions={
          list?.length > 0 && (
            <button type="button" className="btn-outline py-2" onClick={() => downloadCsv("roadsride-subscribers.csv", [["Email", "Joined"], ...list.map((s) => [s.email, fmtDate(s.createdAt)])])}>
              <Download className="h-4 w-4" /> Export CSV
            </button>
          )
        }
      />
      {error ? (
        <ErrorBox error={error} onRetry={load} />
      ) : !list ? (
        <Loading />
      ) : list.length === 0 ? (
        <Empty>No subscribers yet.</Empty>
      ) : (
        <ul className="card divide-y divide-line">
          {list.map((s) => (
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
