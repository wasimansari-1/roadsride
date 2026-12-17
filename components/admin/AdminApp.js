"use client";

import { useCallback, useEffect, useState } from "react";
import dynamic from "next/dynamic";
import {
  LayoutDashboard, ShoppingCart, Package, Tags, Code2, Users, TicketPercent, Mail, Settings as SettingsIcon,
  LogOut, Menu, X, ExternalLink, Newspaper, Star,
} from "lucide-react";
import { useStore } from "../store/context";
import { Logo, Spinner } from "../store/ui";
import { api } from "./api";

const Dashboard = dynamic(() => import("./Dashboard"));
const Orders = dynamic(() => import("./Orders"));
const Products = dynamic(() => import("./Products"));
const ProductForm = dynamic(() => import("./ProductForm"));
const Categories = dynamic(() => import("./Categories"));
const Customers = dynamic(() => import("./Customers"));
const Coupons = dynamic(() => import("./Coupons"));
const Messages = dynamic(() => import("./Messages"));
const Subscribers = dynamic(() => import("./Subscribers"));
const Settings = dynamic(() => import("./Settings"));
const CodeSnippets = dynamic(() => import("./CodeSnippets"));
const Reviews = dynamic(() => import("./Reviews"));

const NAV = [
  { key: "", label: "Dashboard", icon: LayoutDashboard },
  { key: "orders", label: "Orders", icon: ShoppingCart },
  { key: "products", label: "Products", icon: Package },
  { key: "categories", label: "Categories", icon: Tags },
  { key: "reviews", label: "Reviews", icon: Star },
  { key: "customers", label: "Customers", icon: Users },
  { key: "coupons", label: "Coupons", icon: TicketPercent },
  { key: "messages", label: "Messages", icon: Mail },
  { key: "subscribers", label: "Subscribers", icon: Newspaper },
  { key: "snippets", label: "Code Snippets", icon: Code2 },
  { key: "settings", label: "Settings", icon: SettingsIcon },
];

export default function AdminApp({ onAuthed }) {
  const [admin, setAdmin] = useState(undefined);

  useEffect(() => {
    document.title = "Admin | RoadsRide";
    api("me")
      .then((d) => {
        setAdmin(d);
        onAuthed?.();
      })
      .catch(() => setAdmin(null));
    const onLogout = () => setAdmin(null);
    window.addEventListener("rr-admin-logout", onLogout);
    return () => window.removeEventListener("rr-admin-logout", onLogout);
  }, [onAuthed]);

  if (admin === undefined) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Spinner className="h-6 w-6" />
      </div>
    );
  }
  if (!admin)
    return (
      <Login
        onDone={(a) => {
          setAdmin(a);
          onAuthed?.();
        }}
      />
    );
  return <Shell admin={admin} onLogout={() => setAdmin(null)} />;
}

function Login({ onDone }) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      const d = await api("login", { method: "POST", body: { username, password } });
      onDone({ user: d.user });
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-paper px-4 py-10">
      <form onSubmit={submit} className="card w-full max-w-sm p-6 sm:p-8">
        <Logo className="mx-auto h-10 w-auto" />
        <h1 className="mt-6 text-center text-xl font-bold">Admin login</h1>
        <p className="mt-1 text-center text-sm text-muted">Sign in to manage your store</p>
        <div className="mt-6 space-y-4">
          <div>
            <label htmlFor="a-user" className="label">Username</label>
            <input id="a-user" type="text" autoComplete="username" autoCapitalize="none" spellCheck={false} required value={username} onChange={(e) => setUsername(e.target.value)} className="input" />
          </div>
          <div>
            <label htmlFor="a-pass" className="label">Password</label>
            <input id="a-pass" type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} className="input" />
          </div>
          {error && <p className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-err">{error}</p>}
          <button type="submit" disabled={loading} className="btn-primary w-full">
            {loading ? <Spinner /> : "Sign in"}
          </button>
        </div>
        <a href="/" className="mt-6 block text-center text-sm text-muted hover:text-ink">
          ← Back to store
        </a>
      </form>
    </div>
  );
}

function Shell({ admin, onLogout }) {
  const { route } = useStore();
  const [menu, setMenu] = useState(false);
  const section = route.rest[0] || "";
  const sub = route.rest[1] || "";

  useEffect(() => setMenu(false), [route]);

  // Badges on the menu: new orders, reviews waiting for approval, unread messages.
  const [counts, setCounts] = useState({});
  useEffect(() => {
    let live = true;
    const load = () => api("counts").then((d) => live && setCounts(d)).catch(() => {});
    load();
    const t = setInterval(load, 60_000);
    window.addEventListener("rr-admin-counts", load);
    return () => {
      live = false;
      clearInterval(t);
      window.removeEventListener("rr-admin-counts", load);
    };
  }, [section]);

  const logout = useCallback(async () => {
    await api("logout", { method: "POST" }).catch(() => {});
    onLogout();
  }, [onLogout]);

  let view;
  switch (section) {
    case "":
      view = <Dashboard />;
      break;
    case "orders":
      view = <Orders />;
      break;
    case "products":
      view = sub ? <ProductForm key={sub} id={sub === "new" ? "" : sub} /> : <Products />;
      break;
    case "categories":
      view = <Categories />;
      break;
    case "customers":
      view = <Customers />;
      break;
    case "coupons":
      view = <Coupons />;
      break;
    case "messages":
      view = <Messages />;
      break;
    case "subscribers":
      view = <Subscribers />;
      break;
    case "settings":
      view = <Settings />;
      break;
    case "snippets":
      view = <CodeSnippets />;
      break;
    case "reviews":
      view = <Reviews />;
      break;
    default:
      view = <p className="text-muted">Page not found.</p>;
  }

  const nav = (
    <nav className="flex-1 space-y-0.5 overflow-y-auto p-3">
      {NAV.map(({ key, label, icon: Icon }) => {
        const active = section === key;
        return (
          <a
            key={key}
            href={`/admin${key ? `/${key}` : ""}`}
            className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
              active ? "bg-brand text-ink" : "text-white/70 hover:bg-white/10 hover:text-white"
            }`}
          >
            <Icon className="h-[18px] w-[18px]" />
            {label}
            {counts[key] > 0 && (
              <span className={`ml-auto min-w-5 rounded-full px-1.5 text-center text-xs leading-5 font-bold ${active ? "bg-ink text-white" : "bg-brand text-ink"}`} aria-label={`${counts[key]} need attention`}>
                {counts[key] > 99 ? "99+" : counts[key]}
              </span>
            )}
          </a>
        );
      })}
    </nav>
  );

  const footer = (
    <div className="border-t border-white/10 p-3">
      <a href="/" target="_blank" rel="noopener" className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm text-white/70 hover:bg-white/10 hover:text-white">
        <ExternalLink className="h-4 w-4" /> View store
      </a>
      <button type="button" onClick={logout} className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm text-white/70 hover:bg-white/10 hover:text-white">
        <LogOut className="h-4 w-4" /> Log out
      </button>
      <p className="mt-2 truncate px-3 text-xs text-white/40">{admin.user}</p>
    </div>
  );

  return (
    <div className="min-h-screen bg-paper">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-60 flex-col bg-ink lg:flex">
        <div className="flex h-16 items-center border-b border-white/10 px-5">
          <span className="rounded-md bg-white px-2 py-1">
            <Logo className="h-7 w-auto" />
          </span>
        </div>
        {nav}
        {footer}
      </aside>

      <header className="sticky top-0 z-20 flex h-14 items-center gap-3 border-b border-line bg-white px-3 lg:hidden">
        <button type="button" onClick={() => setMenu(true)} className="flex h-10 w-10 items-center justify-center rounded-lg hover:bg-ink/5" aria-label="Open admin menu">
          <Menu className="h-5 w-5" />
        </button>
        <Logo className="h-7 w-auto" />
        <span className="ml-auto rounded bg-ink px-2 py-0.5 text-xs font-semibold text-white">Admin</span>
      </header>

      {menu && (
        <div className="fixed inset-0 z-40 lg:hidden" role="dialog" aria-modal="true">
          <div className="absolute inset-0 bg-ink/50" onClick={() => setMenu(false)} />
          <aside className="anim-slide-left absolute inset-y-0 left-0 flex w-64 flex-col bg-ink">
            <div className="flex h-14 items-center justify-between border-b border-white/10 px-4">
              <span className="text-sm font-semibold text-white">RoadsRide Admin</span>
              <button type="button" onClick={() => setMenu(false)} className="flex h-9 w-9 items-center justify-center rounded-lg text-white hover:bg-white/10" aria-label="Close menu">
                <X className="h-5 w-5" />
              </button>
            </div>
            {nav}
            {footer}
          </aside>
        </div>
      )}

      <main className="lg:pl-60">
        <div className="mx-auto max-w-7xl p-3 xs:p-4 sm:p-6 lg:p-8">{view}</div>
      </main>
    </div>
  );
}
