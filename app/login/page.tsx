"use client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef, useState } from "react";
import { AuthHeader } from "@/components/auth/AuthHeader";
import { Divider, GoogleButton, PasswordField } from "@/components/auth/PasswordField";
import { useAuth } from "@/lib/auth";
import { authMessage } from "@/lib/firebase";
import { useProfile } from "@/lib/profile";
import { useUiFlags } from "@/lib/ui";

type View = "signin" | "forgot" | "sent" | "confirm";

function LoginInner() {
  const router = useRouter();
  const { user, needsVerification, demo, signIn, signInWithGoogle, resetPassword, sendLoginLink, completeLinkSignIn } = useAuth();
  const { profile, ready } = useProfile(user?.uid);
  const ui = useUiFlags(user?.uid);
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
  useEffect(() => {
    if (!user) return;
    if (!needsVerification && (!ready || (profile?.onboarding && !ui.ready))) return;
    if (needsVerification || !profile) {
      const plan = next.match(/^\/billing\?start=(essential|pro)$/)?.[1];
      const params = new URLSearchParams(plan ? { plan } : next === "/dashboard" ? {} : { next });
      router.replace(params.size ? "/signup?" + params : "/signup");
      return;
    }
    router.replace(profile.onboarding && !ui.flags.welcomeDone ? "/welcome" : next);
  }, [user, needsVerification, ready, profile, ui.ready, ui.flags.welcomeDone, router, next]);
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
  const emailInput = useRef<HTMLInputElement>(null);
  const needEmail = () => emailInput.current?.reportValidity() ?? false;

  const signupQuery = new URLSearchParams({
    ...(email.trim() ? { email: email.trim() } : {}),
    ...(next !== "/dashboard" ? { next } : {}),
  }).toString();

  return (
    <div className="auth-shell">
      <AuthHeader prompt="New here?" href={signupQuery ? "/signup?" + signupQuery : "/signup"} action="Start free trial" />
      <main className="auth-login">
        <div className="li-card">
          {demo && <p className="notice" style={{ marginBottom: 16 }}>Demo mode: Firebase keys aren&apos;t set, so any email and password will sign you in.</p>}
          {view === "signin" && (
            <form key="in" className="su-stack" onSubmit={(e) => { e.preventDefault(); run(() => signIn(email.trim(), pw, remember)); }}>
              <div className="su-head">
                <h1>Log in</h1>
                <p>Access your hotel’s booking studio.</p>
              </div>
              <label className="field" htmlFor="li-email">Email<input ref={emailInput} id="li-email" className="input" type="email" inputMode="email" autoComplete="username" autoCapitalize="none" spellCheck={false} required placeholder="you@yourhotel.com" value={email} onChange={(e) => { setEmail(e.target.value); setFailed(false); }} /></label>
              <PasswordField value={pw} onChange={(v) => { setPw(v); setFailed(false); }} placeholder="Your password" extra={
                <button type="button" className="auth-link li-forgot" onClick={() => { setErr(""); setView("forgot"); }}>Forgot password?</button>
              } />
              <label className="li-remember">
                <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} />
                Keep me logged in
              </label>
              {err && <div className="error" role="alert" style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                <span>{err}</span>
                {failed && <span className="li-fix">
                  <button type="button" onClick={() => needEmail() && run(async () => { await sendLoginLink(email.trim()); setKind("magic"); setView("sent"); })}>Email me a sign-in link</button>
                  <button type="button" onClick={() => { setErr(""); setFailed(false); setView("forgot"); }}>Reset password</button>
                </span>}
              </div>}
              <button type="submit" className="btn" disabled={busy}>{busy ? "Logging in…" : "Log in"}</button>
              <Divider />
              <GoogleButton onClick={() => run(signInWithGoogle)} busy={busy} label="Sign in with Google" />
              <div className="li-alternative">
                <button type="button" disabled={busy} onClick={() => needEmail() && run(async () => { await sendLoginLink(email.trim()); setKind("magic"); setView("sent"); })} className="auth-link">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden><rect x="3" y="5" width="18" height="14" rx="2" /><path d="M3 7l9 6 9-6" /></svg>Email me a sign-in link instead
                </button>
              </div>
            </form>
          )}
          {view === "forgot" && (
            <form key="fg" className="su-stack" onSubmit={(e) => { e.preventDefault(); run(async () => { await resetPassword(email.trim()); setKind("reset"); setView("sent"); }); }}>
              <div className="su-head">
                <h1>Reset your password</h1>
                <p className="muted">We&apos;ll email you a link to choose a new one.</p>
              </div>
              <label className="field">Email<input autoFocus autoComplete="username" className="input" type="email" inputMode="email" required placeholder="you@yourhotel.com" value={email} onChange={(e) => setEmail(e.target.value)} /></label>
              {err && <p className="error" role="alert">{err}</p>}
              <button type="submit" className="btn" disabled={busy}>{busy ? "Sending…" : "Send reset link"}</button>
              <button type="button" onClick={() => { setErr(""); setView("signin"); }} className="auth-link" style={{ alignSelf: "center" }}>← Back to log in</button>
            </form>
          )}
          {view === "confirm" && (
            <form key="cf" className="su-stack" onSubmit={(e) => { e.preventDefault(); run(async () => { await completeLinkSignIn(window.location.href, email.trim()); }); }}>
              <div className="su-head">
                <h1>Confirm your email</h1>
                <p className="muted" style={{ lineHeight: 1.45 }}>You opened the sign-in link on a different device or browser. Enter the email address where you received the link.</p>
              </div>
              <label className="field" htmlFor="cf-email">Email<input id="cf-email" className="input" type="email" autoComplete="username" autoCapitalize="none" spellCheck={false} required autoFocus placeholder="you@yourhotel.com" value={email} onChange={(e) => setEmail(e.target.value)} /></label>
              {err && <p className="error" role="alert">{err}</p>}
              <button type="submit" className="btn" disabled={busy}>{busy ? "Signing in…" : "Continue"}</button>
            </form>
          )}
          {view === "sent" && (
            <div key="st" className="su-stack li-sent">
              <h1>Check your inbox</h1>
              <p className="muted" style={{ lineHeight: 1.45 }}>{kind === "magic" ? `We sent a sign-in link to ${email}. It works once.` : `If ${email} has an account, a reset link is on its way.`}</p>
              <span style={{ background: "var(--parch)", borderRadius: 12, padding: "10px 14px", fontSize: 13, color: "var(--slate)", lineHeight: 1.5, textAlign: "left" }}>Not there in a minute? Check spam or junk. On Microsoft 365 or a company mail server, also check <b style={{ fontWeight: 600 }}>Quarantine</b>. Or <button type="button" onClick={() => setView("signin")} style={{ border: 0, background: "none", padding: 0, font: "500 13px var(--sans)", cursor: "pointer", textDecoration: "underline" }}>try again</button>.</span>
            </div>
          )}
        </div>
        <p className="li-support">Trouble logging in? <Link href="/contact">Contact support</Link></p>
      </main>
    </div>
  );
}

export default function LoginPage() {
  return <Suspense fallback={<div style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center" }}><span className="muted">Loading…</span></div>}><LoginInner /></Suspense>;
}
