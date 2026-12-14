"use client";

import { useEffect, useRef, useState } from "react";
import { Mail, Smartphone, X } from "lucide-react";
import { useStore } from "./context";
import { Spinner } from "./ui";

// Log in or sign up with a one-time code sent to a mobile number or email.
export default function Login({ reason, onClose, onDone }) {
  const { channels, setCustomer, notify } = useStore();
  const modes = [channels.sms && "sms", channels.email && "email"].filter(Boolean);
  const [mode, setMode] = useState(modes[0] || "sms");
  const [target, setTarget] = useState("");
  const [code, setCode] = useState("");
  const [step, setStep] = useState("ask"); // ask -> code
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [wait, setWait] = useState(0);
  const codeRef = useRef(null);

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

  async function send(e) {
    e?.preventDefault();
    setError("");
    const t = mode === "sms" ? target.replace(/\D/g, "") : target.trim();
    if (mode === "sms" && !/^[6-9]\d{9}$/.test(t)) return setError("Enter a valid 10-digit mobile number");
    if (mode === "email" && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(t)) return setError("Enter a valid email");
    setBusy(true);
    try {
      const r = await fetch("/api/account/otp", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ target: t }) });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(d.error || "Could not send the code");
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
      const t = mode === "sms" ? target.replace(/\D/g, "") : target.trim();
      const r = await fetch("/api/account/verify", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ target: t, code }) });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(d.error || "Could not log in");
      setCustomer(d.customer);
      notify("You are logged in");
      onClose();
      onDone?.(d.customer);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="fixed inset-0 z-[60] flex items-end justify-center sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-labelledby="login-title">
      <button type="button" className="anim-fade absolute inset-0 bg-ink/50" onClick={onClose} aria-label="Close" />
      <div className="relative w-full rounded-t-2xl bg-white shadow-2xl sm:max-w-sm sm:rounded-2xl">
        <div className="flex items-center justify-between gap-3 border-b border-line px-4 py-3">
          <h2 id="login-title" className="font-semibold">Log in or sign up</h2>
          <button type="button" onClick={onClose} className="flex h-9 w-9 items-center justify-center rounded-lg hover:bg-line/60" aria-label="Close">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="p-4 sm:p-5">
          {reason && <p className="mb-4 rounded-lg bg-brand-50 px-3 py-2 text-sm">{reason}</p>}

          {!modes.length ? (
            <p className="text-sm text-muted">Login is not available right now. Please try again later.</p>
          ) : step === "ask" ? (
            <form onSubmit={send} noValidate>
              {modes.length > 1 && (
                <div className="mb-4 grid grid-cols-2 gap-1 rounded-lg bg-paper p-1" role="tablist">
                  {modes.map((m) => (
                    <button
                      key={m}
                      type="button"
                      role="tab"
                      aria-selected={mode === m}
                      onClick={() => {
                        setMode(m);
                        setTarget("");
                        setError("");
                      }}
                      className={`flex items-center justify-center gap-1.5 rounded-md py-2 text-sm font-medium ${mode === m ? "bg-white shadow-sm" : "text-muted"}`}
                    >
                      {m === "sms" ? <Smartphone className="h-4 w-4" /> : <Mail className="h-4 w-4" />}
                      {m === "sms" ? "Mobile" : "Email"}
                    </button>
                  ))}
                </div>
              )}
              <label htmlFor="lg-target" className="label">{mode === "sms" ? "Mobile number" : "Email"}</label>
              {mode === "sms" ? (
                <div className="flex">
                  <span className="flex items-center rounded-l-lg border border-r-0 border-line bg-paper px-3 text-sm text-muted">+91</span>
                  <input id="lg-target" inputMode="numeric" autoComplete="tel-national" value={target} onChange={(e) => setTarget(e.target.value.replace(/\D/g, "").slice(0, 10))} className="input rounded-l-none" autoFocus />
                </div>
              ) : (
                <input id="lg-target" type="email" autoComplete="email" value={target} onChange={(e) => setTarget(e.target.value)} className="input" autoFocus />
              )}
              {error && <p className="mt-2 text-xs text-err" role="alert">{error}</p>}
              <button type="submit" disabled={busy} className="btn-primary mt-4 w-full py-3">
                {busy ? <Spinner /> : "Send code"}
              </button>
              <p className="mt-3 text-center text-xs text-muted">New here? Your account is created automatically.</p>
            </form>
          ) : (
            <form onSubmit={verify} noValidate>
              <p className="text-sm">
                Enter the 6-digit code sent to <b className={mode === "sms" ? "whitespace-nowrap" : "break-all"}>{mode === "sms" ? `+91 ${target}` : target}</b>{" "}
                <button type="button" onClick={() => setStep("ask")} className="text-sm font-semibold underline-offset-2 hover:underline">
                  Change
                </button>
              </p>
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
                {busy ? <Spinner /> : "Verify & continue"}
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
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
