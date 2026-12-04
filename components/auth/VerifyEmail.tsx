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
        setTimeout(() => boxes.current[0]?.focus({ preventScroll: true }), 50);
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
    if (d.ok) { if (!compact) setMsg({ t: "Email confirmed." }); await checkVerified(); onDone?.(); }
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

  const [help, setHelp] = useState(false);
  const full = digits.every((d) => d);
  const submit = () => { if (!full) { setMsg({ t: "Enter all 6 digits from the email.", bad: true }); boxes.current[digits.findIndex((d) => !d)]?.focus(); return; } verify(digits.join("")); };
  const sendLink = async () => { try { await resendVerification(); setMode("link"); setWait(60); setMsg({ t: "Link sent. Open it, then come back here." }); } catch { setMsg({ t: "Too many tries. Please wait a few minutes.", bad: true }); } };

  return (
    <div className={compact ? "vf" : "card vf vf-page"}>
      <span className="vf-ic" aria-hidden><svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="5" width="18" height="14" rx="2.5" /><path d="m3.5 7 8.5 6 8.5-6" /></svg></span>
      <div className="vf-head">
        <h1>{mode === "link" ? "Check your inbox" : "Enter your code"}</h1>
        {mode === "loading" && <p>One moment…</p>}
        {mode === "code" && <p>We sent a 6-digit code to <b>{user?.email}</b>. It expires in 10 minutes.</p>}
        {mode === "link" && <p>We sent a confirmation link to <b>{user?.email}</b>. Click it, then come back here. This page updates by itself.</p>}
      </div>

      {mode === "code" && <>
        <form className="vf-form" onSubmit={(e) => { e.preventDefault(); submit(); }}>
          <div className="vf-otp" onPaste={(e) => { const t = e.clipboardData.getData("text").replace(/\D/g, ""); if (t.length >= 6) { e.preventDefault(); setDigit(0, t); } }}>
            {digits.map((d, i) => (
              <input key={i} ref={(el) => { boxes.current[i] = el; }} value={d} inputMode="numeric" pattern="[0-9]*" autoComplete={i === 0 ? "one-time-code" : "off"} maxLength={6} aria-label={`Digit ${i + 1} of 6`}
                className={`vf-box${d ? " on" : ""}${msg?.bad ? " bad" : ""}`}
                onChange={(e) => { setMsg(null); setDigit(i, e.target.value); }}
                onFocus={(e) => e.currentTarget.select()}
                onKeyDown={(e) => {
                  if (e.key === "Backspace" && !digits[i] && i > 0) boxes.current[i - 1]?.focus();
                  if (e.key === "ArrowLeft" && i > 0) boxes.current[i - 1]?.focus();
                  if (e.key === "ArrowRight" && i < 5) boxes.current[i + 1]?.focus();
                }}
                disabled={busy === "verify"} />
            ))}
          </div>
          {msg && <p className={msg.bad ? "vf-msg bad" : "vf-msg"} role={msg.bad ? "alert" : "status"}>{msg.t}</p>}
          <button type="submit" className="btn vf-btn" aria-busy={busy === "verify"}>{busy === "verify" ? <><span className="vf-spin" aria-hidden />Checking…</> : "Confirm email"}</button>
        </form>
        <p className="vf-resend">Didn&apos;t get it?{" "}{wait > 0 ? <span>Send a new code in <b>0:{String(wait).padStart(2, "0")}</b></span> : <button type="button" disabled={!!busy} onClick={() => send()}>{busy === "send" ? "Sending…" : "Send a new code"}</button>}</p>
        <div className={`vf-help${help ? " open" : ""}`}>
          <button type="button" className="vf-help-t" aria-expanded={help} onClick={() => setHelp((h) => !h)}><span>Code not arriving?</span><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden><path d="m6 9 6 6 6-6" /></svg></button>
          {help && <ul>
            <li>Look in spam, junk or promotions for <b>boutiquehotelscmo</b>.</li>
            <li>On Microsoft 365, Outlook or a company mail server, check <b>Quarantine</b>, or ask whoever runs your email to allow boutiquehotelscmo.com.</li>
            <li>Still nothing? <button type="button" disabled={!!busy} onClick={sendLink}>Email me a confirmation link instead</button></li>
          </ul>}
        </div>
      </>}

      {mode === "link" && <>
        {msg && <p className={msg.bad ? "vf-msg bad" : "vf-msg"} role="status">{msg.t}</p>}
        <button type="button" className="btn vf-btn" onClick={async () => { setBusy("check"); if (!(await checkVerified())) setMsg({ t: "Not confirmed yet. Open the email and click the link.", bad: true }); else { api("publish").catch(() => undefined); onDone?.(); } setBusy(""); }}>{busy === "check" ? <><span className="vf-spin" aria-hidden />Checking…</> : "I've clicked the link"}</button>
        <p className="vf-resend">Didn&apos;t get it?{" "}{wait > 0 ? <span>Send again in <b>0:{String(wait).padStart(2, "0")}</b></span> : <button type="button" onClick={async () => { try { await resendVerification(); setMsg({ t: "Sent again." }); setWait(60); } catch { setMsg({ t: "Too many tries. Please wait a few minutes.", bad: true }); } }}>Send the email again</button>}</p>
      </>}

      <p className="vf-foot">Wrong email? <button type="button" onClick={() => signOut().then(() => location.replace("/signup"))}>Start again with a different one</button></p>
    </div>
  );
}
