"use client";
import { useEffect, useRef, useState } from "react";
import { useAuth } from "@/lib/auth";
import { VerifyEmail } from "./VerifyEmail";

/**
 * New email/password accounts use the studio right away. This slim bar asks them to confirm their email,
 * which is only needed before sending to guests, putting the hotel page live or paying.
 * The first code is sent automatically, once.
 */
export function VerifyBanner() {
  const { user, needsVerification, getToken } = useAuth();
  const [open, setOpen] = useState(false);
  const sent = useRef(false);
  useEffect(() => {
    if (!needsVerification || !user || sent.current) return;
    sent.current = true;
    let recent = false;
    try { recent = Date.now() - Number(sessionStorage.getItem(`bhcmo-otp-${user.uid}`) || 0) < 45_000; } catch {}
    if (recent) return;
    (async () => {
      const r = await fetch("/api/auth/otp", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action: "status" }) }).then((x) => x.json()).catch(() => ({ enabled: false }));
      if (!r.enabled) return; // link mode sends when the dialog opens
      const s = await fetch("/api/auth/otp", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action: "send", idToken: await getToken() }) }).catch(() => null);
      if (s?.ok) try { sessionStorage.setItem(`bhcmo-otp-${user.uid}`, String(Date.now())); } catch {}
    })();
  }, [needsVerification, user, getToken]);
  useEffect(() => {
    if (!open) return;
    const k = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("keydown", k);
    return () => document.removeEventListener("keydown", k);
  }, [open]);
  if (!needsVerification || !user) return null;
  return (
    <>
      <div className="vb" role="status">
        <span className="vb-ic" aria-hidden><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="5" width="18" height="14" rx="2" /><path d="M3 7l9 6 9-6" /></svg></span>
        <span className="vb-t"><b>Confirm {user.email}</b> to send emails to guests and put your hotel page live. Everything else works now.</span>
        <button type="button" className="vb-btn" onClick={() => setOpen(true)}>Confirm email</button>
      </div>
      {open && (
        <div className="vb-modal" role="dialog" aria-modal="true" aria-label="Confirm your email" onMouseDown={(e) => { if (e.target === e.currentTarget) setOpen(false); }}>
          <div className="vb-card">
            <button type="button" className="vb-x" aria-label="Close" onClick={() => setOpen(false)}>×</button>
            <VerifyEmail compact onDone={() => setTimeout(() => setOpen(false), 900)} />
          </div>
        </div>
      )}
    </>
  );
}
