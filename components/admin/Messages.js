"use client";

import { useCallback, useEffect, useState } from "react";
import { Trash2, Phone, Mail, MessageCircle } from "lucide-react";
import { useStore } from "../store/context";
import { api } from "./api";
import { AdminHead, Loading, ErrorBox, Empty } from "./shared";
import { fmtDate } from "@/lib/format";

export default function Messages() {
  const { notify } = useStore();
  const [list, setList] = useState(null);
  const [error, setError] = useState("");

  const load = useCallback(() => {
    setError("");
    api("messages")
      .then((d) => setList(d.messages))
      .catch((e) => setError(e.message));
  }, []);
  useEffect(load, [load]);

  async function mark(m, read) {
    setList((l) => l.map((x) => (x._id === m._id ? { ...x, read } : x)));
    await api(`messages/${m._id}`, { method: "PATCH", body: { read } }).catch((e) => notify(e.message, "err"));
  }

  async function remove(m) {
    if (!confirm("Delete this message?")) return;
    try {
      await api(`messages/${m._id}`, { method: "DELETE" });
      setList((l) => l.filter((x) => x._id !== m._id));
    } catch (e) {
      notify(e.message, "err");
    }
  }

  return (
    <>
      <AdminHead title="Messages" subtitle={list ? `${list.filter((m) => !m.read).length} unread` : " "} />
      {error ? (
        <ErrorBox error={error} onRetry={load} />
      ) : !list ? (
        <Loading />
      ) : list.length === 0 ? (
        <Empty>No messages yet. Contact form messages show up here.</Empty>
      ) : (
        <ul className="space-y-3">
          {list.map((m) => (
            <li key={m._id} className={`card p-4 ${m.read ? "" : "border-l-4 border-l-brand"}`}>
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-semibold">{m.name}</p>
                  <p className="text-xs text-muted">{fmtDate(m.createdAt, true)}</p>
                </div>
                <button type="button" onClick={() => mark(m, !m.read)} className="text-xs font-medium text-muted hover:text-ink">
                  Mark as {m.read ? "unread" : "read"}
                </button>
              </div>
              {m.subject && <p className="mt-2 text-sm font-medium">{m.subject}</p>}
              <p className="mt-1 text-sm whitespace-pre-line text-ink-2">{m.message}</p>
              <div className="mt-3 flex flex-wrap gap-1 border-t border-line pt-2">
                {m.phone && (
                  <>
                    <a href={`tel:+91${m.phone}`} className="btn-ghost px-2 py-1.5 text-xs"><Phone className="h-3.5 w-3.5" /> {m.phone}</a>
                    <a href={`https://wa.me/91${m.phone}`} target="_blank" rel="noopener noreferrer" className="btn-ghost px-2 py-1.5 text-xs"><MessageCircle className="h-3.5 w-3.5" /> WhatsApp</a>
                  </>
                )}
                {m.email && (
                  <a href={`mailto:${m.email}`} className="btn-ghost max-w-full px-2 py-1.5 text-xs"><Mail className="h-3.5 w-3.5 shrink-0" /> <span className="truncate">{m.email}</span></a>
                )}
                <button type="button" onClick={() => remove(m)} className="btn-ghost ml-auto px-2 py-1.5 text-xs text-err hover:bg-rose-50">
                  <Trash2 className="h-3.5 w-3.5" /> Delete
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
