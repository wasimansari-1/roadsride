"use client";

import { useCallback, useEffect, useMemo, useReducer, useState } from "react";
import dynamic from "next/dynamic";
import { StoreContext, cartKey } from "./context";
import { parsePath, normalizeStoreUrl } from "@/lib/routes";
import Header from "./Header";
import Footer from "./Footer";
import Home from "./Home";
import CartDrawer from "./CartDrawer";
import Toast from "./Toast";

// Pages other than Home are split out so the first load stays small.
const Shop = dynamic(() => import("./Shop"));
const ProductDetail = dynamic(() => import("./ProductDetail"));
const Checkout = dynamic(() => import("./Checkout"));
const OrderSuccess = dynamic(() => import("./OrderSuccess"));
const Track = dynamic(() => import("./Track"));
const About = dynamic(() => import("./About"));
const Contact = dynamic(() => import("./Contact"));
const Policy = dynamic(() => import("./Policy"));
const NotFound = dynamic(() => import("./NotFound"));
const PackPicker = dynamic(() => import("./Packs"));
const Login = dynamic(() => import("./Login"));
const AccountSheet = dynamic(() => import("./Account"));

const CART_KEY = "rr_cart_v1";

function cartReducer(state, action) {
  switch (action.type) {
    case "load":
      return action.items;
    case "add": {
      const key = cartKey(action.slug, action.variant);
      const found = state.find((i) => cartKey(i.slug, i.variant) === key);
      if (found) {
        return state.map((i) => (i === found ? { ...i, qty: Math.min(20, i.qty + action.qty) } : i));
      }
      return [...state, { slug: action.slug, variant: action.variant || "", qty: Math.min(20, action.qty) }];
    }
    case "qty":
      return state
        .map((i) => (cartKey(i.slug, i.variant) === action.key ? { ...i, qty: Math.max(0, Math.min(20, action.qty)) } : i))
        .filter((i) => i.qty > 0);
    case "remove":
      return state.filter((i) => cartKey(i.slug, i.variant) !== action.key);
    case "clear":
      return [];
    default:
      return state;
  }
}

export default function StoreApp({ initialProducts, settings, offers = [], initialRoute }) {
  const [route, setRoute] = useState(() => initialRoute || { name: "home", param: "", rest: [], query: {} });
  const [cart, dispatch] = useReducer(cartReducer, []);
  const [cartLoaded, setCartLoaded] = useState(false);
  const [cartOpen, setCartOpen] = useState(false);
  const [toast, setToast] = useState(null);

  // Customer account (OTP login). Loaded in the browser because the page itself is cached for everyone.
  const [customer, setCustomer] = useState(null);
  const [channels, setChannels] = useState({ email: false, sms: false });
  const [login, setLogin] = useState(null); // { reason, onDone } while the login sheet is open
  const [accountOpen, setAccountOpen] = useState(false);
  useEffect(() => {
    fetch("/api/account/me", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => {
        setCustomer(d.customer);
        setChannels(d.channels || { email: false, sms: false });
      })
      .catch(() => {});
  }, []);
  const openLogin = useCallback((opts = {}) => setLogin(opts), []);
  const logout = useCallback(async () => {
    await fetch("/api/account/logout", { method: "POST" }).catch(() => {});
    setCustomer(null);
  }, []);
  const products = initialProducts;

  const navigate = useCallback((url, replace = false) => {
    const target = normalizeStoreUrl(url);
    const current = window.location.pathname + window.location.search;
    if (target !== current) {
      window.history[replace ? "replaceState" : "pushState"](null, "", target);
    }
    setRoute(parsePath(window.location.pathname, window.location.search));
    setCartOpen(false);
    window.scrollTo({ top: 0, behavior: "instant" });
  }, []);

  // Router: clean URLs via History API so back/forward and direct links work without #.
  useEffect(() => {
    const legacyAdmin = () => {
      const m = window.location.hash.match(/^#\/admin(\/.*)?$/);
      if (m) window.location.replace(`/admin${m[1] || ""}`);
      return !!m;
    };
    if (legacyAdmin()) return;

    if (window.location.hash.startsWith("#/")) {
      window.history.replaceState(null, "", normalizeStoreUrl(window.location.hash.slice(1)));
    }
    setRoute(parsePath(window.location.pathname, window.location.search));

    const onPop = () => {
      setRoute(parsePath(window.location.pathname, window.location.search));
      setCartOpen(false);
    };
    const onHash = () => {
      if (legacyAdmin()) return;
      if (window.location.hash.startsWith("#/")) {
        navigate(window.location.hash.slice(1), true);
      }
    };
    const onClick = (e) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = e.target.closest?.("a[href]");
      if (!a || a.target === "_blank" || a.hasAttribute("download")) return;
      const href = a.getAttribute("href");
      if (!href) return;
      if (href.startsWith("#/")) {
        e.preventDefault();
        navigate(href.slice(1));
        return;
      }
      if (!href.startsWith("/") || href.startsWith("//") || /^\/(admin|api)(\/|\?|$)/.test(href)) return;
      e.preventDefault();
      navigate(href);
    };

    window.addEventListener("popstate", onPop);
    window.addEventListener("hashchange", onHash);
    document.addEventListener("click", onClick);
    return () => {
      window.removeEventListener("popstate", onPop);
      window.removeEventListener("hashchange", onHash);
      document.removeEventListener("click", onClick);
    };
  }, [navigate]);

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(CART_KEY) || "[]");
      if (Array.isArray(saved)) dispatch({ type: "load", items: saved.filter((i) => i && i.slug && i.qty > 0) });
    } catch {}
    setCartLoaded(true);
  }, []);

  useEffect(() => {
    if (cartLoaded) localStorage.setItem(CART_KEY, JSON.stringify(cart));
  }, [cart, cartLoaded]);

  const bySlug = useMemo(() => new Map(products.map((p) => [p.slug, p])), [products]);

  // Cart lines resolved against the current catalogue (prices always fresh).
  const lines = useMemo(() => {
    return cart
      .map((i) => {
        const p = bySlug.get(i.slug);
        if (!p) return null;
        const v = i.variant ? (p.variants || []).find((x) => x.label === i.variant) : null;
        if (i.variant && !v) return null;
        return {
          key: cartKey(i.slug, i.variant),
          slug: p.slug,
          name: p.name,
          image: p.images?.[0],
          variant: i.variant,
          gifts: v?.gifts || [],
          codAdvance: !!p.codAdvance,
          price: v ? v.price : p.price,
          mrp: v ? v.mrp : p.mrp,
          qty: Math.min(i.qty, Math.max(p.stock, 0) || i.qty),
          stock: p.stock,
        };
      })
      .filter(Boolean);
  }, [cart, bySlug]);

  // Product whose pack picker pop-up is open (opened from a product card).
  const [picking, setPicking] = useState(null);

  const notify = useCallback((message, kind = "ok") => {
    setToast({ message, kind, id: Date.now() });
  }, []);

  const addToCart = useCallback(
    (product, { variant = "", qty = 1, open = true } = {}) => {
      if (product.stock <= 0) {
        notify("Sorry, this item is out of stock", "err");
        return;
      }
      dispatch({ type: "add", slug: product.slug, variant, qty });
      if (open) setCartOpen(true);
      else notify("Added to cart");
    },
    [notify]
  );

  const ctx = useMemo(
    () => ({
      products,
      bySlug,
      settings,
      route,
      go: navigate,
      cart,
      lines,
      cartCount: lines.reduce((s, l) => s + l.qty, 0),
      subtotal: lines.reduce((s, l) => s + l.price * l.qty, 0),
      addToCart,
      setQty: (key, qty) => dispatch({ type: "qty", key, qty }),
      removeItem: (key) => dispatch({ type: "remove", key }),
      clearCart: () => dispatch({ type: "clear" }),
      cartOpen,
      setCartOpen,
      notify,
      choosePack: setPicking,
      offers,
      customer,
      setCustomer,
      channels,
      openLogin,
      openAccount: () => (customer ? setAccountOpen(true) : setLogin({})),
      logout,
    }),
    [products, bySlug, settings, offers, route, navigate, cart, lines, addToCart, cartOpen, notify, customer, channels, openLogin, logout]
  );


  let view;
  switch (route.name) {
    case "home":
      view = <Home />;
      break;
    case "shop":
      view = <Shop key={`${route.query.cat || "all"}|${route.query.q || ""}`} />;
      break;
    case "product":
      view = <ProductDetail key={route.param} slug={route.param} />;
      break;
    case "checkout":
      view = <Checkout />;
      break;
    case "order":
      view = <OrderSuccess orderId={route.param} />;
      break;
    case "track":
      view = <Track />;
      break;
    case "about":
      view = <About />;
      break;
    case "contact":
      view = <Contact />;
      break;
    case "policy":
      view = <Policy key={route.param} page={route.param} />;
      break;
    default:
      view = <NotFound />;
  }

  return (
    <StoreContext.Provider value={ctx}>
      <div className="flex min-h-screen flex-col">
        <Header />
        <main className="flex-1" key={route.name + route.param}>
          {view}
        </main>
        <Footer />
      </div>
      <CartDrawer />
      {picking && <PackPicker product={picking} onClose={() => setPicking(null)} />}
      {login && <Login reason={login.reason} onDone={login.onDone} onClose={() => setLogin(null)} />}
      {accountOpen && customer && <AccountSheet onClose={() => setAccountOpen(false)} />}
      <WhatsAppButton number={settings.whatsapp} hideOnPhone={route.name === "product" || route.name === "checkout"} />
      <Toast toast={toast} onDone={() => setToast(null)} />
    </StoreContext.Provider>
  );
}

// Hidden on phones where a sticky buy bar or form button sits at the bottom.
function WhatsAppButton({ number, hideOnPhone }) {
  if (!number) return null;
  const text = encodeURIComponent("Hello, I need some help with RoadsRide products.");
  return (
    <a
      href={`https://wa.me/${number}?text=${text}`}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Chat with us on WhatsApp"
      className={`${hideOnPhone ? "max-sm:hidden" : ""} fixed right-4 bottom-4 z-30 flex h-12 w-12 items-center justify-center rounded-full bg-[#25D366] text-white shadow-lg shadow-black/15 transition-transform hover:scale-105 sm:right-6 sm:bottom-6 sm:h-14 sm:w-14`}
    >
      <svg viewBox="0 0 24 24" className="h-6 w-6 sm:h-7 sm:w-7" fill="currentColor" aria-hidden="true">
        <path d="M17.47 14.38c-.3-.15-1.76-.87-2.03-.97-.27-.1-.47-.15-.67.15-.2.3-.77.97-.94 1.17-.17.2-.35.22-.64.07-.3-.15-1.26-.46-2.39-1.48-.88-.79-1.48-1.76-1.65-2.06-.17-.3-.02-.46.13-.6.13-.13.3-.35.45-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.02-.52-.08-.15-.67-1.61-.92-2.21-.24-.58-.49-.5-.67-.51h-.57c-.2 0-.52.07-.79.37-.27.3-1.04 1.02-1.04 2.48 0 1.46 1.07 2.88 1.21 3.08.15.2 2.1 3.2 5.08 4.49.71.31 1.26.49 1.69.63.71.23 1.36.2 1.87.12.57-.08 1.76-.72 2.01-1.42.25-.7.25-1.29.17-1.42-.07-.12-.27-.2-.57-.34M12.05 21.5h-.01a9.4 9.4 0 0 1-4.8-1.32l-.34-.2-3.57.94.95-3.48-.22-.36a9.4 9.4 0 0 1-1.44-5.01c0-5.2 4.23-9.43 9.44-9.43 2.52 0 4.89.98 6.67 2.77a9.36 9.36 0 0 1 2.76 6.67c0 5.2-4.23 9.43-9.44 9.43m8.03-17.46A11.3 11.3 0 0 0 12.05.7C5.79.7.7 5.79.7 12.04c0 2 .52 3.95 1.51 5.67L.6 23.6l6.02-1.58a11.33 11.33 0 0 0 5.42 1.38h.01c6.25 0 11.34-5.09 11.35-11.34 0-3.03-1.18-5.88-3.32-8.02" />
      </svg>
    </a>
  );
}
