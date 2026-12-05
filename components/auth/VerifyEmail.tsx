"use client";
import Link from "next/link";
import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { useAuth } from "@/lib/auth";
import { LogoMark } from "@/components/Logo";

type Mode = "code" | "link";
type Phase = "starting" | "ready" | "sending" | "checking" | "continuing" | "retry-session";
const connectionError = "Couldn’t connect. Try again in a moment.";

type PendingSignup = {
  email: string;
  password: string;
  continue: () => Promise<void>;
  changeEmail: () => void;
  loginHref: string;
};

export function VerifyEmail({ compact, onDone, signup }: { compact?: boolean; onDone?: () => void; signup?: PendingSignup }) {
  const { user, getToken, resendVerification, checkVerified, signOut } = useAuth();
  const [mode, setMode] = useState<Mode>("code");
  const [phase, setPhase] = useState<Phase>("starting");
  const [code, setCode] = useState("");
  const [codeRequested, setCodeRequested] = useState(false);
  const [message, setMessage] = useState<{ text: string; error?: boolean; codeField?: boolean; login?: boolean }>();
  const [wait, setWait] = useState(0);
  const [help, setHelp] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const started = useRef<string | undefined>(undefined);
  const inFlight = useRef(false);
  const inputId = useId();
  const helpId = useId();
  const statusId = useId();

  useLayoutEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: "auto" });
    heading.current?.focus({ preventScroll: true });
  }, []);

  async function api(action: string, extra: { code?: string } = {}) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 20_000);
    try {
      const payload = signup
        ? { action, email: signup.email, ...extra, ...(action === "verify" ? { password: signup.password } : {}) }
        : { action, idToken: await getToken(), ...extra };
      const response = await fetch(signup ? "/api/auth/signup" : "/api/auth/otp", {
        method: "POST", headers: { "content-type": "application/json" },
        signal: controller.signal, body: JSON.stringify(payload),
      });
      const body = await response.json().catch(() => ({})) as {
        error?: string; verified?: boolean; mode?: Mode; retryAfter?: number;
      };
      if (!response.ok) throw Object.assign(new Error(body.error || connectionError), { status: response.status });
      return body;
    } finally {
      clearTimeout(timeout);
    }
  }

  async function refreshSession() {
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      return await Promise.race([
        checkVerified(),
        new Promise<boolean>((resolve) => { timer = setTimeout(() => resolve(false), 10_000); }),
      ]);
    } catch {
      return false;
    } finally {
      clearTimeout(timer);
    }
  }

  async function continueToStudio() {
    setPhase("continuing");
    setMessage(undefined);
    const resumed = signup ? await signup.continue().then(() => true, () => false) : await refreshSession();
    if (resumed) {
      onDone?.();
      return;
    }
    setPhase("retry-session");
    setMessage({ text: signup ? "Your account is ready. Select Continue to finish signing in." : "Your code was accepted. Continue to refresh your session." });
  }

  async function send(action: "start" | "send" | "link") {
    if (inFlight.current) return;
    inFlight.current = true;
    setPhase(action === "start" ? "starting" : "sending");
    setMessage(undefined);
    try {
      const result = action === "link" ? { mode: "link" as const } : await api(action);
      if (result.verified) { await continueToStudio(); return; }
      if (result.mode === "link") {
        await resendVerification();
        setMode("link");
        setWait(60);
      } else {
        setCodeRequested(true);
        setWait(result.retryAfter ?? 45);
        if (action === "send") setMessage({ text: "New code sent." });
      }
      setPhase("ready");
    } catch (error) {
      setMessage({ text: error instanceof Error && error.name === "Error" ? error.message : connectionError, error: true });
      setPhase("ready");
    } finally {
      inFlight.current = false;
    }
  }

  const verificationKey = signup?.email ?? user?.uid;
  useEffect(() => {
    if (!verificationKey || started.current === verificationKey) return;
    started.current = verificationKey;
    void send("start");
    // Run once per signed-in account, including when the auth context refreshes its token.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [verificationKey]);

  const waiting = wait > 0;
  useEffect(() => {
    if (!waiting) return;
    const timer = setInterval(() => setWait((seconds) => Math.max(0, seconds - 1)), 1000);
    return () => clearInterval(timer);
  }, [waiting]);

  useEffect(() => {
    if (mode !== "link") return;
    const timer = setInterval(() => {
      if (document.visibilityState !== "visible" || inFlight.current) return;
      inFlight.current = true;
      void refreshSession().then((verified) => {
        if (!verified) return;
        void api("publish").catch(() => undefined);
        onDone?.();
      }).finally(() => { inFlight.current = false; });
    }, 4000);
    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, checkVerified, onDone]);

  async function verify(value: string) {
    if (inFlight.current || phase !== "ready" || value.length !== 6) return;
    inFlight.current = true;
    setPhase("checking");
    setMessage(undefined);
    try {
      await api("verify", { code: value });
      await continueToStudio();
    } catch (error) {
      setPhase("ready");
      const login = !!signup && (error as { status?: number })?.status === 409;
      setMessage({ text: error instanceof Error && error.name === "Error" ? error.message : connectionError, error: true, codeField: !login, login });
    } finally {
      inFlight.current = false;
    }
  }

  async function checkLink() {
    if (inFlight.current) return;
    inFlight.current = true;
    setPhase("checking");
    setMessage(undefined);
    try {
      if (await refreshSession()) {
        setPhase("continuing");
        void api("publish").catch(() => undefined);
        onDone?.();
      } else {
        setPhase("ready");
        setMessage({ text: "Open the link in your email, then try again.", error: true });
      }
    } finally {
      inFlight.current = false;
    }
  }

  const busy = phase !== "ready" && phase !== "retry-session";
  const status = message?.text || (phase === "starting" ? "Preparing your verification email…" : phase === "sending" ? "Sending a new email…" : "");
  const buttonLabel = phase === "checking" ? "Checking…" : phase === "continuing" ? "Continuing…" : phase === "retry-session" ? "Continue" : mode === "code" ? "Verify email" : "I’ve opened the link";
  const resend = (method: "send" | "link") => (
    <button type="button" onClick={() => void send(method)} disabled={busy || wait > 0}>
      {wait > 0 ? `Resend in 0:${String(wait).padStart(2, "0")}` : "Resend email"}
    </button>
  );

  return (
    <div className={compact ? "vf" : "card vf vf-page"}>
      {!compact && <LogoMark size={28} />}
      <header className="vf-head">
        <h1 ref={heading} tabIndex={-1}>Verify your email</h1>
      <p>{mode === "link" ? "Open the verification link sent to" : codeRequested ? "Enter the six-digit code sent to" : "Verify the address"} <strong>{signup?.email ?? user?.email}</strong>.</p>
      </header>
      <form className="vf-form" onSubmit={(event) => {
        event.preventDefault();
        if (inFlight.current) return;
        if (phase === "retry-session") {
          inFlight.current = true;
          void continueToStudio().finally(() => { inFlight.current = false; });
          return;
        }
        if (mode === "link") { void checkLink(); return; }
        if (code.length !== 6) {
          setMessage({ text: "Enter all six digits.", error: true, codeField: true });
          input.current?.focus({ preventScroll: true });
          return;
        }
        void verify(code);
      }}>
        {mode === "code" && <label htmlFor={inputId} className="vf-code-label">
          Verification code
          <input id={inputId} ref={input} className="vf-code" inputMode="numeric" autoComplete="one-time-code" spellCheck={false}
            placeholder="000000" value={code} aria-describedby={statusId} aria-invalid={!!message?.codeField}
            readOnly={phase === "checking" || phase === "continuing" || phase === "retry-session"}
            onChange={(event) => {
              const value = event.target.value.replace(/\D/g, "").slice(0, 6);
              setCode(value);
              setMessage(undefined);
              if (value.length === 6) void verify(value);
            }} />
        </label>}
        <p id={statusId} className={`vf-status${message?.error ? " vf-status-error" : ""}`} role={message?.error ? "alert" : "status"}>{status}{message?.login && signup && <> <Link href={signup.loginHref}>Log in</Link></>}</p>
        <button type="submit" className="btn vf-btn" disabled={busy} aria-busy={phase === "checking" || phase === "continuing"}>
          {(phase === "checking" || phase === "continuing") && <span className="vf-spin" aria-hidden="true" />}{buttonLabel}
        </button>
      </form>
      <div className="vf-actions">
        {phase !== "retry-session" && resend(mode === "code" ? "send" : "link")}
        <button type="button" disabled={phase === "checking" || phase === "continuing"} onClick={signup?.changeEmail ?? (() => void signOut().then(() => location.replace("/signup")))}>Use a different email</button>
      </div>
      {mode === "code" && phase !== "retry-session" && <div className="vf-help">
        <button type="button" className="vf-help-t" aria-expanded={help} aria-controls={helpId} onClick={() => setHelp(!help)}>
          Didn’t get the code?
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg>
        </button>
        <div id={helpId} className="vf-help-content" hidden={!help}>
          <p>{signup ? "Check your spam or junk folder. If the code hasn’t arrived, resend it or use a different email." : "Check spam or junk, or try a verification link."}</p>
          {!signup && <button type="button" disabled={busy} onClick={() => void send("link")}>Send a verification link</button>}
        </div>
      </div>}
    </div>
  );
}
