"use client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef, useState } from "react";
import { Logo } from "@/components/Logo";
import { Divider, GoogleButton, PasswordField } from "@/components/auth/PasswordField";
import { useAuth } from "@/lib/auth";
import { authMessage } from "@/lib/firebase";

type View = "signin" | "forgot" | "sent" | "confirm";

function LoginInner() {
  const router = useRouter();
  const { user, demo, signIn, signInWithGoogle, resetPassword, sendLoginLink, completeLinkSignIn } = useAuth();
  const [view, setView] = useState<View>("signin");
  const [kind, setKind] = useState<"reset" | "magic">("reset");
  const [email, setEmail] = useState("");
  const [pw, setPw] = useState("");
  const [remember, setRemember] = useState(true);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  const params = useSearchParams();
  const nextParam = params.get("next");
  const [failed, setFailed] = useState(false);
  useEffect(() => { const e = params.get("email"); if (e) setEmail(e); }, [params]);
  const next = nextParam && /^\/[a-z0-9/_-]*(\?[a-z0-9=&_-]*)?$/i.test(nextParam) && !nextParam.startsWith("//") ? nextParam : "/dashboard";
  useEffect(() => { if (user) router.replace(next); }, [user, router, next]);
  const linkTried = useRef(false);
  useEffect(() => {
    if (linkTried.current) return;
    linkTried.current = true;
    completeLinkSignIn(window.location.href).catch((x) => {
      // Opened on another device or browser: ask for the email here instead of a browser prompt.
      if ((x as { code?: string }).code === "needs-email") { setView("confirm"); return; }
      setErr(authMessage(x));
    });
  }, [completeLinkSignIn]);

  const run = async (fn: () => Promise<void>) => {
    setErr(""); setBusy(true);
    try { await fn(); } catch (x) { const code = (x as { code?: string }).code || ""; setFailed(code === "auth/invalid-credential" || code === "auth/wrong-password" || code === "auth/user-not-found"); setErr(authMessage(x)); } finally { setBusy(false); }
  };
  const needEmail = () => { if (!email.trim()) { setErr("Enter your email first."); return false; } return true; };

  return (
    <div style={{ position: "relative", overflow: "hidden", minHeight: "100vh", display: "flex", flexDirection: "column" }}>
      <div aria-hidden style={{ position: "absolute", width: 640, height: 640, left: -200, top: -160, borderRadius: "50%", background: "radial-gradient(circle,rgba(251,213,239,.9),rgba(251,213,239,0) 65%)", animation: "blobA 16s ease-in-out infinite" }} />
      <div aria-hidden style={{ position: "absolute", width: 700, height: 700, right: -220, bottom: -260, borderRadius: "50%", background: "radial-gradient(circle,rgba(159,233,228,.8),rgba(159,233,228,0) 65%)", animation: "blobB 18s ease-in-out infinite" }} />
      <header className="container" style={{ position: "relative", width: "100%", padding: "28px 24px", display: "flex", justifyContent: "space-between", alignItems: "center", gap: 16, flexWrap: "wrap" }}>
        <Logo />
        <span className="muted" style={{ fontSize: 14 }}>New here? <Link href={`/signup?${new URLSearchParams({ ...(email.trim() ? { email: email.trim() } : {}), ...(next !== "/dashboard" ? { next } : {}) })}`} style={{ fontWeight: 500, color: "var(--ink)" }}>Start free trial</Link></span>
      </header>
      <main style={{ position: "relative", flex: 1, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 20, padding: "24px 24px 72px" }}>
        <div className="card li-card" style={{ width: "100%", maxWidth: 440, borderRadius: 29, padding: "40px 36px", animation: "rise .8s cubic-bezier(.2,.8,.2,1) both" }}>
          {demo && <p className="notice" style={{ marginBottom: 16 }}>Demo mode: Firebase keys aren&apos;t set, so any email and password will sign you in.</p>}
          {view === "signin" && (
            <form key="in" className="fade-up" onSubmit={(e) => { e.preventDefault(); run(() => signIn(email.trim(), pw, remember)); }} style={{ display: "flex", flexDirection: "column", gap: 18 }}>
              <div style={{ display: "flex", flexDirection: "column", gap: 10, textAlign: "center", alignItems: "center" }}>
                <h1 style={{ fontSize: 36, lineHeight: 1 }}>Welcome back</h1>
                <p className="muted">Log in to your hotel&apos;s studio.</p>
              </div>
              <GoogleButton onClick={() => run(signInWithGoogle)} busy={busy} />
              <Divider />
              <label className="field" htmlFor="li-email">Email<input id="li-email" className="input" type="email" inputMode="email" autoComplete="username" autoCapitalize="none" spellCheck={false} required placeholder="maya@yourhotel.com" value={email} onChange={(e) => { setEmail(e.target.value); setFailed(false); }} /></label>
              <PasswordField value={pw} onChange={(v) => { setPw(v); setFailed(false); }} placeholder="Your password" />
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap", marginTop: -6 }}><label style={{ display: "flex", alignItems: "center", gap: 10, fontSize: 14, color: "var(--slate)", cursor: "pointer" }}><input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} style={{ width: 18, height: 18, accentColor: "#001f1f" }} />Keep me logged in</label><button type="button" onClick={() => { setErr(""); setView("forgot"); }} className="auth-link" style={{ padding: 0, fontWeight: 500 }}>Forgot password?</button></div>
              {err && <div className="error" role="alert" style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                <span>{err}</span>
                {failed && <span className="li-fix">
                  <button type="button" onClick={() => needEmail() && run(async () => { await sendLoginLink(email.trim()); setKind("magic"); setView("sent"); })}>Email me a sign-in link</button>
                  <button type="button" onClick={() => { setErr(""); setFailed(false); setView("forgot"); }}>Reset password</button>
                </span>}
              </div>}
              <button type="submit" className="btn" disabled={busy} style={{ minHeight: 52 }}>{busy ? "Logging in…" : "Log in"}</button>
              <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 12, paddingTop: 4, borderTop: "1px solid #f0eee8" }}>
                <button type="button" disabled={busy} onClick={() => needEmail() && run(async () => { await sendLoginLink(email.trim()); setKind("magic"); setView("sent"); })} className="auth-link" style={{ marginTop: 12 }}>
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden><rect x="3" y="5" width="18" height="14" rx="2" /><path d="M3 7l9 6 9-6" /></svg>Email me a sign-in link instead
                </button>
              </div>
            </form>
          )}
          {view === "forgot" && (
            <form key="fg" className="fade-up" onSubmit={(e) => { e.preventDefault(); run(async () => { await resetPassword(email.trim()); setKind("reset"); setView("sent"); }); }} style={{ display: "flex", flexDirection: "column", gap: 18 }}>
              <div style={{ display: "flex", flexDirection: "column", gap: 10, textAlign: "center" }}>
                <span style={{ alignSelf: "center", width: 56, height: 56, borderRadius: "50%", background: "var(--lav)", display: "flex", alignItems: "center", justifyContent: "center" }}><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="var(--iris)" strokeWidth="1.8" aria-hidden><rect x="5" y="11" width="14" height="10" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></svg></span>
                <h1 style={{ fontSize: 36, lineHeight: 1 }}>Reset your password</h1>
                <p className="muted">We&apos;ll email you a link to choose a new one.</p>
              </div>
              <label className="field">Email<input className="input" type="email" required placeholder="maya@yourhotel.com" value={email} onChange={(e) => setEmail(e.target.value)} /></label>
              {err && <p className="error" role="alert">{err}</p>}
              <button type="submit" className="btn" disabled={busy} style={{ minHeight: 52 }}>{busy ? "Sending…" : "Send reset link"}</button>
              <button type="button" onClick={() => { setErr(""); setView("signin"); }} className="auth-link" style={{ alignSelf: "center" }}>← Back to log in</button>
            </form>
          )}
          {view === "confirm" && (
            <form key="cf" className="fade-up" onSubmit={(e) => { e.preventDefault(); run(async () => { await completeLinkSignIn(window.location.href, email.trim()); }); }} style={{ display: "flex", flexDirection: "column", gap: 18 }}>
              <div style={{ display: "flex", flexDirection: "column", gap: 10, textAlign: "center" }}>
                <h1 style={{ fontSize: 32, lineHeight: 1.05 }}>Confirm your email</h1>
                <p className="muted" style={{ lineHeight: 1.45 }}>You opened the sign-in link on a different device or browser. Enter the email it was sent to, and you&apos;re in.</p>
              </div>
              <label className="field" htmlFor="cf-email">Email<input id="cf-email" className="input" type="email" autoComplete="username" autoCapitalize="none" spellCheck={false} required autoFocus placeholder="maya@yourhotel.com" value={email} onChange={(e) => setEmail(e.target.value)} /></label>
              {err && <p className="error" role="alert">{err}</p>}
              <button type="submit" className="btn" disabled={busy} style={{ minHeight: 52 }}>{busy ? "Signing in…" : "Continue"}</button>
            </form>
          )}
          {view === "sent" && (
            <div key="st" className="fade-up" style={{ display: "flex", flexDirection: "column", gap: 18, textAlign: "center", alignItems: "center" }}>
              <span style={{ width: 64, height: 64, borderRadius: "50%", background: "var(--meadow)", display: "flex", alignItems: "center", justifyContent: "center" }}><svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#2a4e1c" strokeWidth="1.8" aria-hidden><rect x="3" y="5" width="18" height="14" rx="2" /><path d="M3 7l9 6 9-6" /></svg></span>
              <h1 style={{ fontSize: 36, lineHeight: 1 }}>Check your inbox</h1>
              <p className="muted" style={{ lineHeight: 1.45 }}>{kind === "magic" ? `We sent a sign-in link to ${email}. It works once.` : `If ${email} has an account, a reset link is on its way.`}</p>
              <span style={{ background: "var(--parch)", borderRadius: 12, padding: "10px 14px", fontSize: 13, color: "var(--slate)", lineHeight: 1.5, textAlign: "left" }}>Not there in a minute? Check spam or junk. On Microsoft 365 or a company mail server, also check <b style={{ fontWeight: 600 }}>Quarantine</b>. Or <button type="button" onClick={() => setView("signin")} style={{ border: 0, background: "none", padding: 0, font: "500 13px var(--sans)", cursor: "pointer", textDecoration: "underline" }}>try again</button>.</span>
            </div>
          )}
        </div>
        <p className="muted" style={{ position: "relative", fontSize: 13, textAlign: "center", maxWidth: 420 }}>Trouble logging in? <Link href="/contact" style={{ color: "var(--ink)", fontWeight: 500 }}>Tell us</Link> and we&apos;ll sort it out the same day.</p>
      </main>
    </div>
  );
}

export default function LoginPage() {
  return <Suspense fallback={<div style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center" }}><span className="muted">Loading…</span></div>}><LoginInner /></Suspense>;
}
