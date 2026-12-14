"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { StoreContext } from "../store/context";
import { DEFAULT_SETTINGS } from "@/lib/seed-data";
import Toast from "../store/Toast";
import AdminApp from "./AdminApp";

// Admin lives at real paths (/admin, /admin/orders, /admin/products/new ...)
// but navigates on the client with history.pushState, so it never reloads the page.
function parseLocation() {
  const parts = window.location.pathname.replace(/^\/admin\/?/, "").split("/").filter(Boolean).map(decodeURIComponent);
  const query = Object.fromEntries(new URLSearchParams(window.location.search));
  return { name: "admin", param: parts[0] || "", rest: parts, query };
}

export default function AdminRoot() {
  const [route, setRoute] = useState({ name: "admin", param: "", rest: [], query: {} });
  const [toast, setToast] = useState(null);
  const [settings, setSettings] = useState(DEFAULT_SETTINGS);

  const navigate = useCallback((url, replace = false) => {
    const target = url.startsWith("/") ? url : `/${url}`;
    if (target !== window.location.pathname + window.location.search) {
      window.history[replace ? "replaceState" : "pushState"](null, "", target);
    }
    setRoute(parseLocation());
    window.scrollTo({ top: 0, behavior: "instant" });
  }, []);

  useEffect(() => {
    setRoute(parseLocation());
    const onPop = () => setRoute(parseLocation());
    window.addEventListener("popstate", onPop);

    // Turn plain <a href="/admin/..."> clicks into client-side navigation.
    const onClick = (e) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = e.target.closest?.("a[href]");
      if (!a || a.target === "_blank" || a.hasAttribute("download")) return;
      const href = a.getAttribute("href");
      if (!href || !/^\/admin(\/|\?|$)/.test(href)) return;
      e.preventDefault();
      navigate(href);
    };
    document.addEventListener("click", onClick);
    return () => {
      window.removeEventListener("popstate", onPop);
      document.removeEventListener("click", onClick);
    };
  }, [navigate]);

  // Store details for invoices etc. Fails quietly until the admin logs in.
  const loadSettings = useCallback(() => {
    fetch("/api/admin/settings", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => d?.settings && setSettings(d.settings))
      .catch(() => {});
  }, []);

  const notify = useCallback((message, kind = "ok") => setToast({ message, kind, id: Date.now() }), []);

  const ctx = useMemo(
    () => ({
      route,
      settings,
      notify,
      go: (path) => navigate(`/${String(path).replace(/^\/+/, "")}`),
      reloadSettings: loadSettings,
    }),
    [route, settings, notify, navigate, loadSettings]
  );

  return (
    <StoreContext.Provider value={ctx}>
      <AdminApp onAuthed={loadSettings} />
      <Toast toast={toast} onDone={() => setToast(null)} />
    </StoreContext.Provider>
  );
}
