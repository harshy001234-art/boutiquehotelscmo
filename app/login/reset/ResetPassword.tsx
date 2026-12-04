"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { confirmPasswordReset, verifyPasswordResetCode } from "firebase/auth";
import { AuthHeader } from "@/components/auth/AuthHeader";
import { EmailActionIntro } from "@/components/auth/EmailActionIntro";
import { PasswordField, strength } from "@/components/auth/PasswordField";
import { emailLinkCode } from "@/lib/authLinks";
import { authMessage, getFirebaseAuth } from "@/lib/firebase";

type View = "checking" | "ready" | "invalid" | "unavailable" | "saved";

const invalidCode = (error: unknown) => ["auth/invalid-action-code", "auth/expired-action-code", "auth/user-disabled", "auth/user-not-found"]
  .includes((error as { code?: string })?.code || "");

export function ResetPassword() {
  const [view, setView] = useState<View>("checking");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);
  const code = useRef("");
  const saving = useRef(false);

  useEffect(() => {
    const auth = getFirebaseAuth();
    const url = new URL(window.location.href);
    code.current = emailLinkCode(url.href) || (url.searchParams.get("mode") === "resetPassword" ? url.searchParams.get("oobCode") || "" : "");
    if (!auth) { setView("unavailable"); return; }
    if (!code.current) { setView("invalid"); return; }
    let cancelled = false;
    verifyPasswordResetCode(auth, code.current).then((address) => {
      if (!cancelled) { setEmail(address); setView("ready"); }
    }).catch((failure) => {
      if (!cancelled) setView(invalidCode(failure) ? "invalid" : "unavailable");
    });
    return () => { cancelled = true; };
  }, [retry]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving.current) return;
    const auth = getFirebaseAuth();
    if (!auth || !code.current || view !== "ready") return;
    if (!strength(password).ok) { setError("Use at least 8 characters."); return; }
    saving.current = true;
    setBusy(true);
    setError("");
    try {
      await confirmPasswordReset(auth, code.current, password);
      code.current = "";
      setPassword("");
      window.history.replaceState(null, "", "/login/reset");
      setView("saved");
    } catch (failure) {
      if (invalidCode(failure)) setView("invalid");
      else setError(authMessage(failure));
    } finally {
      saving.current = false;
      setBusy(false);
    }
  }

  return (
    <div className="auth-shell" data-clarity-mask="true">
      <AuthHeader prompt="Remember your password?" href="/login" action="Log in" />
      <main className="auth-login">
        <div className="li-card">
          {view === "checking" && <div role="status"><EmailActionIntro icon="lock" title="Checking your reset link">This should only take a moment.</EmailActionIntro></div>}
          {view === "ready" && (
            <form onSubmit={submit} className="su-stack">
              <EmailActionIntro icon="lock" title="Choose a new password">Set a new password for your studio account.</EmailActionIntro>
              <p className="auth-action-recipient">{email}</p>
              <input type="hidden" autoComplete="username" value={email} readOnly />
              <PasswordField id="reset-password" label="New password" value={password} onChange={setPassword} autoComplete="new-password" meter />
              {error && <p className="error" role="alert">{error}</p>}
              <button type="submit" className="btn" disabled={busy}>{busy ? "Saving password…" : "Save new password"}</button>
            </form>
          )}
          {view === "saved" && (
            <div className="su-stack">
              <EmailActionIntro icon="check" title="Password updated">You can now log in with your new password.</EmailActionIntro>
              <Link className="btn" href="/login" replace>Back to log in</Link>
            </div>
          )}
          {view === "invalid" && (
            <div className="su-stack">
              <EmailActionIntro icon="lock" title="Request a new reset link">This link is incomplete, expired or already used.</EmailActionIntro>
              <Link className="btn" href="/login?view=forgot" replace>Get a new reset link</Link>
            </div>
          )}
          {view === "unavailable" && (
            <div className="su-stack">
              <EmailActionIntro icon="lock" title="Couldn’t check your link">Check your connection and try again.</EmailActionIntro>
              <button type="button" className="btn" onClick={() => { setView("checking"); setRetry((count) => count + 1); }}>Try again</button>
            </div>
          )}
        </div>
        <p className="li-support">Need help? <Link href="/contact">Contact support</Link></p>
      </main>
    </div>
  );
}
