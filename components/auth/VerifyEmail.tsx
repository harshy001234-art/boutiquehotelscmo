"use client";
import { useEffect, useState } from "react";
import { useAuth } from "@/lib/auth";

/** Shown to email/password accounts until they click the link in their inbox. */
export function VerifyEmail({ compact }: { compact?: boolean }) {
  const { user, resendVerification, checkVerified, signOut } = useAuth();
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState("");
  const [wait, setWait] = useState(60);

  // Count down before "send again", and quietly check every few seconds whether they've verified.
  useEffect(() => { const t = setInterval(() => setWait((w) => (w > 0 ? w - 1 : 0)), 1000); return () => clearInterval(t); }, []);
  useEffect(() => {
    const t = setInterval(() => { if (document.visibilityState === "visible") checkVerified().catch(() => undefined); }, 4000);
    const onFocus = () => checkVerified().catch(() => undefined);
    window.addEventListener("focus", onFocus);
    return () => { clearInterval(t); window.removeEventListener("focus", onFocus); };
  }, [checkVerified]);

  const check = async () => {
    setBusy("check"); setMsg("");
    try { if (!(await checkVerified())) setMsg("Not verified yet. Open the email and click the link, then try again."); }
    catch { setMsg("Couldn't check right now. Please try again."); }
    setBusy("");
  };
  const resend = async () => {
    setBusy("resend"); setMsg("");
    try { await resendVerification(); setMsg("Sent again. Check your inbox and spam folder."); setWait(60); }
    catch { setMsg("Too many tries. Please wait a few minutes and try again."); }
    setBusy("");
  };

  return (
    <div className={compact ? "" : "card"} style={{ maxWidth: 480, margin: compact ? 0 : "48px auto", padding: compact ? 0 : "36px 32px", display: "flex", flexDirection: "column", gap: 16, textAlign: "center", alignItems: "center" }}>
      <span style={{ width: 64, height: 64, borderRadius: "50%", background: "var(--meadow)", display: "flex", alignItems: "center", justifyContent: "center" }}>
        <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#2a4e1c" strokeWidth="1.8" aria-hidden><rect x="3" y="5" width="18" height="14" rx="2" /><path d="M3 7l9 6 9-6" /></svg>
      </span>
      <h1 style={{ fontSize: 32, lineHeight: 1.05 }}>Confirm your email</h1>
      <p className="muted" style={{ lineHeight: 1.5 }}>We sent a link to <b style={{ color: "var(--ink)", fontWeight: 500 }}>{user?.email}</b>. Click it to confirm it&apos;s you, then come back here. This page updates by itself.</p>
      <button type="button" className="btn" style={{ minHeight: 50, width: "100%" }} disabled={!!busy} onClick={check}>{busy === "check" ? "Checking…" : "I've confirmed my email"}</button>
      <button type="button" className="auth-link" disabled={!!busy || wait > 0} onClick={resend}>{wait > 0 ? `Send the email again in ${wait}s` : busy === "resend" ? "Sending…" : "Send the email again"}</button>
      {msg && <p className="notice" role="status" style={{ width: "100%" }}>{msg}</p>}
      <span className="muted" style={{ fontSize: 13 }}>Wrong email? <button type="button" className="auth-link" style={{ fontSize: 13, padding: 0 }} onClick={() => signOut().then(() => location.replace("/signup"))}>Sign up again</button></span>
    </div>
  );
}
