"use client";
import { useState } from "react";

const eyeOpen = <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z" /><circle cx="12" cy="12" r="3" /></svg>;
const eyeOff = <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden><path d="M3 3l18 18M10.6 5.1A10.7 10.7 0 0 1 12 5c6.5 0 10 7 10 7a17 17 0 0 1-3.2 4.1M6.6 6.6C3.8 8.4 2 12 2 12s3.5 7 10 7a9.8 9.8 0 0 0 5.4-1.6M9.9 9.9a3 3 0 0 0 4.2 4.2" /></svg>;
const lock = <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#889494" strokeWidth="1.8" aria-hidden style={{ flex: "none", marginLeft: 14 }}><rect x="5" y="11" width="14" height="10" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></svg>;

/** Length is what makes a password strong (NIST SP 800-63B); no rules about symbols or case. */
export function strength(pw: string) {
  const n = [...pw].length;
  const score = n === 0 ? 0 : n < 8 ? 1 : n < 12 ? 2 : n < 16 ? 3 : 4;
  return { ok: n >= 8, score };
}

export function PasswordField({ value, onChange, label = "Password", placeholder = "At least 8 characters", meter = false, autoComplete = "current-password", extra, id = "pw" }: { value: string; onChange: (v: string) => void; label?: string; placeholder?: string; meter?: boolean; autoComplete?: string; extra?: React.ReactNode; id?: string }) {
  const [show, setShow] = useState(false);
  const [caps, setCaps] = useState(false);
  const { score } = strength(value);
  const cols = ["#e6e2d8", "#e57373", "#a9c23f", "#4f8a3a", "#2a4e1c"];
  const labels = ["", "Too short", "Good", "Strong", "Very strong"];
  return (
    <div className="field">
      <span style={{ display: "flex", justifyContent: "space-between" }}><label htmlFor={id}>{label}</label>{extra}</span>
      <span className="input-wrap">
        {lock}
        <input id={id} type={show ? "text" : "password"} value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} autoComplete={autoComplete} required minLength={meter ? 8 : undefined} maxLength={128}
          onKeyUp={(e) => setCaps(e.getModifierState?.("CapsLock") ?? false)} onBlur={() => setCaps(false)} aria-describedby={meter ? `${id}-hint` : undefined} />
        <button type="button" className="icon-btn" onClick={() => setShow((s) => !s)} aria-label={show ? "Hide password" : "Show password"} aria-pressed={show}>{show ? eyeOff : eyeOpen}</button>
      </span>
      {caps && <span style={{ fontSize: 12.5, fontWeight: 400, color: "#a36a14" }}>Caps Lock is on.</span>}
      {meter && (
        <>
          <span style={{ display: "flex", gap: 4, marginTop: 2 }} aria-hidden>{[1, 2, 3, 4].map((i) => <span key={i} style={{ flex: 1, height: 4, borderRadius: 2, background: score >= i ? cols[score] : "#e6e2d8", transition: "background-color .3s" }} />)}</span>
          <span id={`${id}-hint`} style={{ display: "flex", justifyContent: "space-between", gap: 10, fontSize: 12.5, fontWeight: 400 }}>
            <span className="muted">Use 8 or more characters. A short phrase is easiest to remember.</span>
            <span style={{ flex: "none", color: score >= 2 ? "var(--forest)" : "#c0392b", fontWeight: 500 }}>{labels[score]}</span>
          </span>
        </>
      )}
    </div>
  );
}

export function GoogleButton({ onClick, busy }: { onClick: () => void; busy?: boolean }) {
  return (
    <button type="button" className="btn btn-o" onClick={onClick} disabled={busy} style={{ minHeight: 50 }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/logos/google.png" alt="" width={20} height={20} style={{ borderRadius: 4 }} />
      Continue with Google
    </button>
  );
}

export function Divider({ text = "or" }: { text?: string }) {
  return <div style={{ display: "flex", alignItems: "center", gap: 12, fontSize: 13, color: "var(--mist)" }}><span style={{ flex: 1, height: 1, background: "var(--line)" }} />{text}<span style={{ flex: 1, height: 1, background: "var(--line)" }} /></div>;
}
