"use client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef, useState } from "react";
import { AuthHeader } from "@/components/auth/AuthHeader";
import { EmailActionIntro } from "@/components/auth/EmailActionIntro";
import { Divider, GoogleButton, PasswordField } from "@/components/auth/PasswordField";
import { isLoginEmailLink, rememberedLinkEmail, useAuth } from "@/lib/auth";
import { loginDestination } from "@/lib/authLinks";
import { authMessage } from "@/lib/firebase";
import { useProfile } from "@/lib/profile";
import { useUiFlags } from "@/lib/ui";

type View = "signin" | "forgot" | "request-link" | "sent" | "confirm" | "link-expired";

function LoginInner() {
  const router = useRouter();
  const params = useSearchParams();
  const { user, needsVerification, demo, signIn, signInWithGoogle, resetPassword, sendLoginLink, completeLinkSignIn, googleRedirectError, googleRedirectPending } = useAuth();
  const { profile, ready } = useProfile(user?.uid);
  const ui = useUiFlags(user?.uid);
  const requestView = params.get("view");
  const [view, setView] = useState<View>(requestView === "forgot" ? "forgot" : requestView === "magic" ? "request-link" : requestView === "link" ? "confirm" : "signin");
  const [kind, setKind] = useState<"reset" | "magic">("reset");
  const [email, setEmail] = useState("");
  const [pw, setPw] = useState("");
  const [remember, setRemember] = useState(true);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  const [linkChecked, setLinkChecked] = useState(false);
  const [linkAccepted, setLinkAccepted] = useState(false);
  const [failed, setFailed] = useState(false);
  const next = loginDestination(params.get("next"));
  const newLinkHref = "/login?" + new URLSearchParams({ view: "magic", ...(next !== "/dashboard" ? { next } : {}) });
  useEffect(() => {
    if (!user || !linkChecked || (view !== "signin" && !linkAccepted)) return;
    if (!needsVerification && (!ready || (profile?.onboarding && !ui.ready))) return;
    if (needsVerification || !profile) {
      const plan = next.match(/^\/billing\?start=(essential|pro)$/)?.[1];
      const params = new URLSearchParams(plan ? { plan } : next === "/dashboard" ? {} : { next });
      router.replace(params.size ? "/signup?" + params : "/signup");
      return;
    }
    router.replace(profile.onboarding && !ui.flags.welcomeDone ? "/welcome" : next);
  }, [user, linkChecked, linkAccepted, view, needsVerification, ready, profile, ui.ready, ui.flags.welcomeDone, router, next]);
  useEffect(() => {
    if (isLoginEmailLink(window.location.href)) {
      setEmail(rememberedLinkEmail());
      setView("confirm");
    } else {
      const e = params.get("email");
      if (e) setEmail(e);
      if (requestView === "link") setView("link-expired");
      if (requestView === "magic") { setView("request-link"); setErr(""); }
      if (requestView === "forgot") setView("forgot");
    }
    setLinkChecked(true);
  }, [params, requestView]);

  const run = async (fn: () => Promise<void>) => {
    setErr(""); setBusy(true);
    try { await fn(); } catch (x) { const code = (x as { code?: string }).code || ""; setFailed(code === "auth/invalid-credential" || code === "auth/wrong-password" || code === "auth/user-not-found"); setErr(authMessage(x)); } finally { setBusy(false); }
  };
  const emailInput = useRef<HTMLInputElement>(null);
  const sentTitle = useRef<HTMLDivElement>(null);
  useEffect(() => { if (view === "sent") sentTitle.current?.focus(); }, [view]);
  const startLink = () => {
    setErr("");
    setFailed(false);
    if (!email.trim() || !emailInput.current?.validity.valid) {
      setView("request-link");
      return;
    }
    void run(async () => { await sendLoginLink(email.trim(), next); setKind("magic"); setView("sent"); });
  };

  const signupQuery = new URLSearchParams({
    ...(email.trim() ? { email: email.trim() } : {}),
    ...(next !== "/dashboard" ? { next } : {}),
  }).toString();

  return (
    <div className="auth-shell" data-clarity-mask="true">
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
              <div className="li-password">
                <PasswordField value={pw} onChange={(v) => { setPw(v); setFailed(false); }} placeholder="Your password" />
                <button type="button" className="auth-link li-forgot" onClick={() => { setErr(""); setView("forgot"); }}>Forgot password?</button>
              </div>
              <label className="li-remember">
                <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} />
                Keep me logged in
              </label>
              {(err || googleRedirectError) && <div className="error" role="alert" style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                <span>{err || googleRedirectError}</span>
                {failed && <span className="li-fix">
                  <button type="button" disabled={busy} onClick={startLink}>Email me a sign-in link</button>
                  <button type="button" onClick={() => { setErr(""); setFailed(false); setView("forgot"); }}>Reset password</button>
                </span>}
              </div>}
              <button type="submit" className="btn" disabled={busy || googleRedirectPending}>{busy ? "Logging in…" : "Log in"}</button>
              <Divider />
              <GoogleButton onClick={() => run(signInWithGoogle)} busy={busy || googleRedirectPending} label={googleRedirectPending ? "Finishing Google sign-in…" : "Sign in with Google"} />
              <div className="li-alternative">
                <button type="button" disabled={busy} onClick={startLink} className="auth-link">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden><rect x="3" y="5" width="18" height="14" rx="2" /><path d="M3 7l9 6 9-6" /></svg>Email me a sign-in link instead
                </button>
              </div>
            </form>
          )}
          {(view === "forgot" || view === "request-link") && (
            <form key={view} className="su-stack" onSubmit={(e) => {
              e.preventDefault();
              const mode = view === "forgot" ? "reset" : "magic";
              void run(async () => {
                if (mode === "magic") await sendLoginLink(email.trim(), next);
                else await resetPassword(email.trim());
                setKind(mode);
                setView("sent");
              });
            }}>
              <EmailActionIntro icon={view === "forgot" ? "lock" : "mail"} title={view === "forgot" ? "Reset your password" : "Get a sign-in link"}>
                {view === "forgot" ? "Enter the email you use for your studio." : "Enter your studio email to sign in without typing your password."}
              </EmailActionIntro>
              <label className="field">Email<input autoFocus autoComplete="username" className="input" type="email" inputMode="email" required placeholder="you@yourhotel.com" value={email} onChange={(e) => setEmail(e.target.value)} /></label>
              {err && <p className="error" role="alert">{err}</p>}
              <button type="submit" className="btn" disabled={busy}>{busy ? "Sending…" : view === "forgot" ? "Send reset link" : "Send sign-in link"}</button>
              <button type="button" onClick={() => { setErr(""); setView("signin"); }} className="auth-link" style={{ alignSelf: "center" }}>← Back to log in</button>
            </form>
          )}
          {view === "confirm" && (
            <form key="cf" className="su-stack" onSubmit={(e) => { e.preventDefault(); void run(async () => {
              if (!(await completeLinkSignIn(window.location.href, email.trim()))) {
                setView("link-expired");
                return;
              }
              setLinkAccepted(true);
            }); }}>
              <EmailActionIntro icon="mail" title="Sign in to your studio">Use the email address that received this link.</EmailActionIntro>
              <label className="field" htmlFor="cf-email">Email<input id="cf-email" className="input" type="email" autoComplete="username" autoCapitalize="none" spellCheck={false} required autoFocus placeholder="you@yourhotel.com" value={email} onChange={(e) => setEmail(e.target.value)} /></label>
              {err && <p className="error" role="alert">{err}</p>}
              <button type="submit" className="btn" disabled={busy}>{busy ? "Signing in…" : "Sign in to studio"}</button>
              <Link className="auth-action-back" href={newLinkHref} replace>Request a new link</Link>
            </form>
          )}
          {view === "link-expired" && (
            <div className="su-stack">
              <EmailActionIntro icon="mail" title="Request a new sign-in link">This link is incomplete, expired or already used.</EmailActionIntro>
              <Link href={newLinkHref} replace className="btn">Get a new sign-in link</Link>
            </div>
          )}
          {view === "sent" && (
            <div key="st" className="su-stack li-sent">
              <div ref={sentTitle} tabIndex={-1}>
                <EmailActionIntro icon="mail" title={kind === "magic" ? "Check your inbox" : "Check for your reset email"}>
                  If this address is linked to a studio, you’ll receive {kind === "magic" ? "a one-time sign-in link." : "a link to choose a new password."}
                </EmailActionIntro>
              </div>
              <p className="auth-action-recipient">{email.trim()}</p>
              <p className="auth-action-hint">Give it a minute, then check spam or junk. For a work inbox, check quarantine too.</p>
              <button type="button" className="btn btn-o" onClick={() => setView(kind === "magic" ? "request-link" : "forgot")}>Use a different email or resend</button>
              <button type="button" className="auth-action-back" onClick={() => setView("signin")}>Back to log in</button>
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
