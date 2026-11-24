"use client";
import { useState } from "react";

const eyeOpen = <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z" /><circle cx="12" cy="12" r="3" /></svg>;
const eyeOff = <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden><path d="M3 3l18 18M10.6 5.1A10.7 10.7 0 0 1 12 5c6.5 0 10 7 10 7a17 17 0 0 1-3.2 4.1M6.6 6.6C3.8 8.4 2 12 2 12s3.5 7 10 7a9.8 9.8 0 0 0 5.4-1.6M9.9 9.9a3 3 0 0 0 4.2 4.2" /></svg>;
const lock = <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#889494" strokeWidth="1.8" aria-hidden style={{ flex: "none", marginLeft: 14 }}><rect x="5" y="11" width="14" height="10" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></svg>;

export function strength(pw: string) {
  const ok = [pw.length >= 8, /[A-Z]/.test(pw) && /[a-z]/.test(pw), /[0-9]/.test(pw), /[^A-Za-z0-9]/.test(pw)];
  return { ok, score: ok.filter(Boolean).length };
}

export function PasswordField({ value, onChange, label = "Password", placeholder = "At least 8 characters", meter = false, autoComplete = "current-password", extra }: { value: string; onChange: (v: string) => void; label?: string; placeholder?: string; meter?: boolean; autoComplete?: string; extra?: React.ReactNode }) {
  const [show, setShow] = useState(false);
  const { ok, score } = strength(value);
  const cols = ["#e57373", "#e8b96a", "#a9c23f", "#2a4e1c"];
  const labels = ["Too short", "Weak", "Fair", "Good", "Strong"];
  return (
    <div className="field">
      <span style={{ display: "flex", justifyContent: "space-between" }}><label htmlFor="pw">{label}</label>{extra}</span>
      <span className="input-wrap">
        {lock}
        <input id="pw" type={show ? "text" : "password"} value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} autoComplete={autoComplete} required />
        <button type="button" className="icon-btn" onClick={() => setShow((s) => !s)} aria-label={show ? "Hide password" : "Show password"}>{show ? eyeOff : eyeOpen}</button>
      </span>
      {meter && (
        <>
          <span style={{ display: "flex", gap: 4, marginTop: 4 }}>{[0, 1, 2, 3].map((i) => <span key={i} style={{ flex: 1, height: 4, borderRadius: 2, background: value && score > i ? cols[Math.max(0, score - 1)] : "#e6e2d8", transition: "background-color .3s" }} />)}</span>
          <span style={{ display: "flex", justifyContent: "space-between", fontSize: 12 }}><span className="muted" style={{ fontWeight: 400 }}>Password strength</span><span style={{ color: score >= 3 ? "var(--forest)" : score === 2 ? "var(--saffron)" : "#c0392b" }}>{value ? labels[score] : ""}</span></span>
          <span className="grid-2" style={{ gap: "6px 12px", marginTop: 2 }}>
            {["8+ characters", "Upper and lower case", "A number", "A symbol"].map((t, i) => (
              <span key={t} style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13, fontWeight: 400, color: ok[i] ? "var(--forest)" : "var(--lichen)" }}>
                <span style={{ flex: "none", width: 18, height: 18, borderRadius: "50%", background: ok[i] ? "var(--forest)" : "#e6e2d8", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 10, transition: "background-color .3s" }}>{ok[i] ? "✓" : ""}</span>{t}
              </span>
            ))}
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
