"use client";

import { useEffect, useRef, useState } from "react";
import { Mail, Smartphone, X } from "lucide-react";
import { useStore } from "./context";
import { Spinner } from "./ui";

const SEEN_KEY = "rr_has_account"; // this device has logged in before: open on "Log in"

// Log in or sign up with a one-time code sent to an email (or mobile number when SMS is set up).
export default function Login({ reason, onClose, onDone }) {
  const { channels: known, setCustomer, notify } = useStore();
  const [channels, setChannels] = useState(known);
  const [checking, setChecking] = useState(true);
  const modes = [channels.email && "email", channels.sms && "sms"].filter(Boolean);
  const [tab, setTab] = useState("signup"); // signup | login
  const [mode, setMode] = useState(modes[0] || "email");
  const [name, setName] = useState("");
  const [target, setTarget] = useState("");
  const [code, setCode] = useState("");
  const [step, setStep] = useState("ask"); // ask -> code
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [wait, setWait] = useState(0);
  const codeRef = useRef(null);

  // Ask the server again: the admin may have set up email after this page was opened.
  useEffect(() => {
    try {
      if (localStorage.getItem(SEEN_KEY)) setTab("login");
    } catch {}
    fetch("/api/account/me", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => d.channels && setChannels(d.channels))
      .catch(() => {})
      .finally(() => setChecking(false));
  }, []);

  useEffect(() => {
    if (modes.length && !modes.includes(mode)) setMode(modes[0]);
  }, [modes, mode]);

  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [onClose]);

  useEffect(() => {
    if (wait <= 0) return;
    const t = setTimeout(() => setWait((w) => w - 1), 1000);
    return () => clearTimeout(t);
  }, [wait]);

  const cleanTarget = () => (mode === "sms" ? target.replace(/\D/g, "") : target.trim().toLowerCase());

  async function send(e) {
    e?.preventDefault();
    setError("");
    const t = cleanTarget();
    if (tab === "signup" && name.trim().length < 2) return setError("Please enter your name");
    if (mode === "sms" && !/^[6-9]\d{9}$/.test(t)) return setError("Enter a valid 10-digit mobile number");
    if (mode === "email" && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(t)) return setError("Enter a valid email address");
    setBusy(true);
    try {
      const r = await fetch("/api/account/otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ target: t, mode: tab, name: name.trim() }),
      });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) {
        if (d.noAccount) {
          setTab("signup");
          throw new Error("No account found with this " + (mode === "sms" ? "number" : "email") + ". Enter your name to sign up.");
        }
        throw new Error(d.error || "Could not send the code");
      }
      setStep("code");
      setCode("");
      setWait(60);
      setTimeout(() => codeRef.current?.focus(), 50);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function verify(e) {
    e.preventDefault();
    setError("");
    if (code.length !== 6) return setError("Enter the 6-digit code");
    setBusy(true);
    try {
      const r = await fetch("/api/account/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ target: cleanTarget(), code, name: tab === "signup" ? name.trim() : "" }),
      });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(d.error || "Could not log in");
      try {
        localStorage.setItem(SEEN_KEY, "1");
      } catch {}
      setCustomer(d.customer);
      notify(tab === "signup" ? "Your account is ready" : "You are logged in");
      onClose();
      onDone?.(d.customer);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  const switchTab = (t) => {
    setTab(t);
    setError("");
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-end justify-center sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-labelledby="login-title">
      <button type="button" className="anim-fade absolute inset-0 bg-ink/50" onClick={onClose} aria-label="Close" />
      <div className="relative max-h-[94vh] w-full overflow-y-auto rounded-t-2xl bg-white shadow-2xl sm:max-w-sm sm:rounded-2xl">
        <div className="flex items-center justify-between gap-3 border-b border-line px-4 py-3">
          <h2 id="login-title" className="font-semibold">
            {step === "code" ? "Enter your code" : tab === "signup" ? "Create your account" : "Welcome back"}
          </h2>
          <button type="button" onClick={onClose} className="flex h-9 w-9 items-center justify-center rounded-lg hover:bg-line/60" aria-label="Close">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="p-4 sm:p-5">
          {reason && step === "ask" && <p className="mb-4 rounded-lg bg-brand-50 px-3 py-2 text-sm">{reason}</p>}

          {!modes.length ? (
            checking ? (
              <p className="flex justify-center py-6">
                <Spinner />
              </p>
            ) : (
              <p className="text-sm text-muted">Login is not available right now. Please try again later.</p>
            )
          ) : step === "ask" ? (
            <form onSubmit={send} noValidate>
              <div className="mb-4 grid grid-cols-2 gap-1 rounded-lg bg-paper p-1" role="tablist" aria-label="Log in or sign up">
                {[
                  ["login", "Log in"],
                  ["signup", "Sign up"],
                ].map(([t, label]) => (
                  <button
                    key={t}
                    type="button"
                    role="tab"
                    aria-selected={tab === t}
                    onClick={() => switchTab(t)}
                    className={`rounded-md py-2 text-sm font-semibold ${tab === t ? "bg-white shadow-sm" : "text-muted"}`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              {modes.length > 1 && (
                <div className="mb-4 flex gap-2 text-sm">
                  {modes.map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => {
                        setMode(m);
                        setTarget("");
                        setError("");
                      }}
                      aria-pressed={mode === m}
                      className={`flex items-center gap-1.5 rounded-full border px-3 py-1.5 ${mode === m ? "border-ink font-semibold" : "border-line text-muted"}`}
                    >
                      {m === "sms" ? <Smartphone className="h-4 w-4" /> : <Mail className="h-4 w-4" />}
                      {m === "sms" ? "Mobile" : "Email"}
                    </button>
                  ))}
                </div>
              )}

              {tab === "signup" && (
                <div className="mb-3">
                  <label htmlFor="lg-name" className="label">Your name</label>
                  <input id="lg-name" autoComplete="name" value={name} maxLength={60} onChange={(e) => setName(e.target.value)} className="input" autoFocus />
                </div>
              )}

              <label htmlFor="lg-target" className="label">{mode === "sms" ? "Mobile number" : "Email address"}</label>
              {mode === "sms" ? (
                <div className="flex">
                  <span className="flex items-center rounded-l-lg border border-r-0 border-line bg-paper px-3 text-sm text-muted">+91</span>
                  <input id="lg-target" inputMode="numeric" autoComplete="tel-national" value={target} onChange={(e) => setTarget(e.target.value.replace(/\D/g, "").slice(0, 10))} className="input rounded-l-none" autoFocus={tab === "login"} />
                </div>
              ) : (
                <input id="lg-target" type="email" autoComplete="email" value={target} onChange={(e) => setTarget(e.target.value)} className="input" autoFocus={tab === "login"} />
              )}
              {error && <p className="mt-2 text-xs text-err" role="alert">{error}</p>}
              <button type="submit" disabled={busy} className="btn-primary mt-4 w-full py-3">
                {busy ? <Spinner /> : tab === "signup" ? "Sign up – send code" : "Log in – send code"}
              </button>
              <p className="mt-3 text-center text-xs text-muted">
                {tab === "signup" ? (
                  <>
                    Already have an account?{" "}
                    <button type="button" onClick={() => switchTab("login")} className="font-semibold text-ink underline-offset-2 hover:underline">
                      Log in
                    </button>
                  </>
                ) : (
                  <>
                    New here?{" "}
                    <button type="button" onClick={() => switchTab("signup")} className="font-semibold text-ink underline-offset-2 hover:underline">
                      Create an account
                    </button>
                  </>
                )}
              </p>
            </form>
          ) : (
            <form onSubmit={verify} noValidate>
              <p className="text-sm">
                Enter the 6-digit code sent to <b className={mode === "sms" ? "whitespace-nowrap" : "break-all"}>{mode === "sms" ? `+91 ${target}` : cleanTarget()}</b>{" "}
                <button type="button" onClick={() => setStep("ask")} className="text-sm font-semibold underline-offset-2 hover:underline">
                  Change
                </button>
              </p>
              {mode === "email" && (
                <p className="mt-2 rounded-lg bg-brand-50 px-3 py-2 text-xs leading-relaxed">
                  Didn&apos;t get the email? Please check your <b>Spam</b> or <b>Promotions</b> folder. It can take up to a minute to arrive.
                </p>
              )}
              <input
                ref={codeRef}
                inputMode="numeric"
                autoComplete="one-time-code"
                aria-label="6-digit code"
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                className="input mt-3 text-center font-mono text-2xl tracking-[0.5em]"
                placeholder="••••••"
              />
              {error && <p className="mt-2 text-xs text-err" role="alert">{error}</p>}
              <button type="submit" disabled={busy} className="btn-primary mt-4 w-full py-3">
                {busy ? <Spinner /> : tab === "signup" ? "Verify & create account" : "Verify & log in"}
              </button>
              <p className="mt-3 text-center text-xs text-muted">
                {wait > 0 ? (
                  `Resend code in ${wait}s`
                ) : (
                  <button type="button" onClick={send} disabled={busy} className="font-semibold text-ink underline-offset-2 hover:underline">
                    Resend code
                  </button>
                )}
              </p>
              <p className="mt-2 text-center text-xs text-muted">You stay logged in on this device until you log out.</p>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
