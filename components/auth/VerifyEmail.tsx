"use client";
import { useEffect, useRef, useState } from "react";
import { useAuth } from "@/lib/auth";

type Mode = "loading" | "code" | "link";

/** Email/password accounts confirm their email with a 6-digit code (or Firebase's link if codes are off). */
export function VerifyEmail({ compact, onDone }: { compact?: boolean; onDone?: () => void }) {
  const { user, getToken, resendVerification, checkVerified, signOut } = useAuth();
  const [mode, setMode] = useState<Mode>("loading");
  const [digits, setDigits] = useState<string[]>(Array(6).fill(""));
  const [msg, setMsg] = useState<{ t: string; bad?: boolean } | null>(null);
  const [busy, setBusy] = useState("");
  const [wait, setWait] = useState(0);
  const boxes = useRef<(HTMLInputElement | null)[]>([]);
  const started = useRef(false);

  const api = async (action: string, extra: object = {}) => {
    const r = await fetch("/api/auth/otp", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action, idToken: await getToken(), ...extra }) });
    return { ok: r.ok, ...((await r.json().catch(() => ({}))) as { error?: string; verified?: boolean; enabled?: boolean }) };
  };

  const send = async (first = false) => {
    setBusy("send"); if (!first) setMsg(null);
    const d = await api("send");
    if (d.verified) { await checkVerified(); return; }
    if (d.ok) { setWait(45); setMsg(first ? null : { t: "New code sent. Check your inbox." }); try { sessionStorage.setItem(`bhcmo-otp-${user?.uid}`, String(Date.now())); } catch {} }
    else setMsg({ t: d.error || "Couldn't send the code.", bad: true });
    setBusy("");
  };

  // Pick the method once, and send the first code (or link) automatically.
  useEffect(() => {
    if (started.current || !user) return;
    started.current = true;
    (async () => {
      const s = await api("status").catch(() => ({ enabled: false }));
      if (s.enabled) {
        setMode("code");
        let recent = false;
        try { recent = Date.now() - Number(sessionStorage.getItem(`bhcmo-otp-${user.uid}`) || 0) < 45_000; } catch {}
        if (!recent) send(true); else setWait(45);
        setTimeout(() => boxes.current[0]?.focus(), 50);
      } else {
        setMode("link");
        resendVerification().catch(() => undefined);
        setWait(60);
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  useEffect(() => { const t = setInterval(() => setWait((w) => (w > 0 ? w - 1 : 0)), 1000); return () => clearInterval(t); }, []);
  // Link mode: notice when they come back after clicking the link.
  useEffect(() => {
    if (mode !== "link") return;
    const t = setInterval(() => { if (document.visibilityState === "visible") checkVerified().catch(() => undefined); }, 4000);
    return () => clearInterval(t);
  }, [mode, checkVerified]);

  const verify = async (code: string) => {
    setBusy("verify"); setMsg(null);
    const d = await api("verify", { code });
    if (d.ok) { setMsg({ t: "Email confirmed. You're all set." }); await checkVerified(); onDone?.(); }
    else { setMsg({ t: d.error || "That code didn't work.", bad: true }); setDigits(Array(6).fill("")); boxes.current[0]?.focus(); }
    setBusy("");
  };
  const setDigit = (i: number, v: string) => {
    const clean = v.replace(/\D/g, "");
    if (clean.length > 1) { // pasted the whole code
      const next = clean.slice(0, 6).split("").concat(Array(6).fill("")).slice(0, 6);
      setDigits(next);
      if (clean.length >= 6) verify(clean.slice(0, 6)); else boxes.current[Math.min(clean.length, 5)]?.focus();
      return;
    }
    const next = [...digits]; next[i] = clean; setDigits(next);
    if (clean && i < 5) boxes.current[i + 1]?.focus();
    if (next.every((d) => d)) verify(next.join(""));
  };

  const wrap = { maxWidth: 480, margin: compact ? 0 : "48px auto", padding: compact ? 0 : "36px 32px", display: "flex", flexDirection: "column" as const, gap: 16, textAlign: "center" as const, alignItems: "center" };
  return (
    <div className={compact ? "" : "card"} style={wrap}>
      <span style={{ width: 64, height: 64, borderRadius: "50%", background: "var(--meadow)", display: "flex", alignItems: "center", justifyContent: "center" }}>
        <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#2a4e1c" strokeWidth="1.8" aria-hidden><rect x="3" y="5" width="18" height="14" rx="2" /><path d="M3 7l9 6 9-6" /></svg>
      </span>
      <h1 style={{ fontSize: 32, lineHeight: 1.05 }}>Confirm your email</h1>
      {mode === "loading" && <p className="muted">One moment…</p>}

      {mode === "code" && <>
        <p className="muted" style={{ lineHeight: 1.5 }}>We sent a 6-digit code to <b style={{ color: "var(--ink)", fontWeight: 500 }}>{user?.email}</b>. Enter it below. It expires in 10 minutes.</p>
        <div style={{ display: "flex", gap: 8, justifyContent: "center" }} onPaste={(e) => { const t = e.clipboardData.getData("text"); if (/\d{6}/.test(t)) { e.preventDefault(); setDigit(0, t); } }}>
          {digits.map((d, i) => (
            <input key={i} ref={(el) => { boxes.current[i] = el; }} value={d} inputMode="numeric" autoComplete={i === 0 ? "one-time-code" : "off"} maxLength={6} aria-label={`Digit ${i + 1}`}
              onChange={(e) => setDigit(i, e.target.value)}
              onKeyDown={(e) => { if (e.key === "Backspace" && !digits[i] && i > 0) boxes.current[i - 1]?.focus(); }}
              disabled={busy === "verify"}
              style={{ width: 48, height: 58, borderRadius: 12, border: "1.5px solid #d9d5ca", background: "#fff", textAlign: "center", font: "500 26px var(--sans)", color: "var(--ink)", outline: "none" }} className="otp-box" />
          ))}
        </div>
        <button type="button" className="btn" style={{ minHeight: 50, width: "100%" }} disabled={!!busy || digits.some((d) => !d)} onClick={() => verify(digits.join(""))}>{busy === "verify" ? "Checking…" : "Confirm"}</button>
        <button type="button" className="auth-link" disabled={!!busy || wait > 0} onClick={() => send()}>{wait > 0 ? `Send a new code in ${wait}s` : busy === "send" ? "Sending…" : "Send a new code"}</button>
        <details className="vf-help">
          <summary>Code not arriving?</summary>
          <ul>
            <li>Check spam, junk or promotions for an email from <b>boutiquehotelscmo</b>.</li>
            <li>On Microsoft 365, Outlook or a company mail server, look in <b>Quarantine</b>, or ask whoever runs your email to allow boutiquehotelscmo.com.</li>
            <li>Or get a one-click confirmation link from our sign-in provider instead: <button type="button" className="auth-link" style={{ padding: 0, fontSize: 13 }} disabled={!!busy} onClick={async () => { try { await resendVerification(); setMode("link"); setWait(60); setMsg({ t: "Link sent. Open it, then come back here." }); } catch { setMsg({ t: "Too many tries. Please wait a few minutes.", bad: true }); } }}>send me a link</button>.</li>
          </ul>
        </details>
      </>}

      {mode === "link" && <>
        <p className="muted" style={{ lineHeight: 1.5 }}>We sent a link to <b style={{ color: "var(--ink)", fontWeight: 500 }}>{user?.email}</b>. Click it to confirm it&apos;s you, then come back here. This page updates by itself.</p>
        <button type="button" className="btn" style={{ minHeight: 50, width: "100%" }} disabled={!!busy} onClick={async () => { setBusy("check"); if (!(await checkVerified())) setMsg({ t: "Not confirmed yet. Open the email and click the link.", bad: true }); else { api("publish").catch(() => undefined); onDone?.(); } setBusy(""); }}>{busy === "check" ? "Checking…" : "I've confirmed my email"}</button>
        <button type="button" className="auth-link" disabled={!!busy || wait > 0} onClick={async () => { try { await resendVerification(); setMsg({ t: "Sent again." }); setWait(60); } catch { setMsg({ t: "Too many tries. Please wait a few minutes.", bad: true }); } }}>{wait > 0 ? `Send the email again in ${wait}s` : "Send the email again"}</button>
      </>}

      {msg && <p className={msg.bad ? "error" : "notice"} role="status" style={{ width: "100%", ...(msg.bad ? { background: "#fbe9ec", padding: "10px 14px", borderRadius: 12 } : {}) }}>{msg.t}</p>}
      <span className="muted" style={{ fontSize: 13 }}>Wrong email? <button type="button" className="auth-link" style={{ fontSize: 13, padding: 0 }} onClick={() => signOut().then(() => location.replace("/signup"))}>Sign up again</button></span>
    </div>
  );
}
