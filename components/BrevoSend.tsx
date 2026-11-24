"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import type { Guest } from "@/lib/store";

export type BrevoSettings = { apiKey: string; senderName: string; senderEmail: string; replyTo?: string; account?: string };
type Sender = { name: string; email: string; active: boolean };

/** Brevo connection for this hotel, kept in this browser for now. */
export function useBrevo(uid?: string) {
  const k = uid ? `bhcmo-brevo-${uid}` : "";
  const [s, setS] = useState<BrevoSettings | null>(null);
  useEffect(() => { if (!k) return; try { const raw = localStorage.getItem(k); setS(raw ? JSON.parse(raw) : null); } catch {} }, [k]);
  const save = useCallback((v: BrevoSettings | null) => { setS(v); if (!k) return; try { if (v) localStorage.setItem(k, JSON.stringify(v)); else localStorage.removeItem(k); } catch {} }, [k]);
  return [s, save] as const;
}

async function call<T>(body: object): Promise<T> {
  const r = await fetch("/api/brevo", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.error || "Something went wrong talking to Brevo.");
  return d as T;
}

/** Connect a Brevo account: API key + a verified sender. Used in the send window and in Settings. */
export function BrevoConnect({ value, onSave, defaultName }: { value: BrevoSettings | null; onSave: (v: BrevoSettings | null) => void; defaultName: string }) {
  const [key, setKey] = useState(value?.apiKey ?? "");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [senders, setSenders] = useState<Sender[] | null>(null);
  const [acct, setAcct] = useState<string>("");
  const [pick, setPick] = useState("");
  const [name, setName] = useState(value?.senderName ?? defaultName);
  const [reply, setReply] = useState(value?.replyTo ?? "");

  const check = async () => {
    setErr(""); setBusy(true);
    try {
      const d = await call<{ email: string; company?: string; senders: Sender[] }>({ action: "check", mode: "own", apiKey: key });
      const active = d.senders.filter((x) => x.active);
      setSenders(d.senders); setAcct(d.company || d.email);
      setPick(active[0]?.email ?? "");
      if (active[0] && !value) setName(active[0].name || defaultName);
    } catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  };

  if (value && !senders) {
    return (
      <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        <p className="notice" style={{ background: "var(--meadow)", color: "var(--forest)" }}>✓ Connected to Brevo{value.account ? ` (${value.account})` : ""}. Sending as <b style={{ fontWeight: 600 }}>{value.senderName} &lt;{value.senderEmail}&gt;</b>.</p>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <button type="button" className="btn btn-o btn-sm" onClick={check} disabled={busy}>{busy ? "Checking…" : "Change sender"}</button>
          <button type="button" className="btn btn-o btn-sm" onClick={() => { onSave(null); setKey(""); }}>Disconnect</button>
        </div>
        {err && <p className="error" role="alert">{err}</p>}
      </div>
    );
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
      <ol className="muted" style={{ fontSize: 14, paddingLeft: 18, lineHeight: 1.55, margin: 0 }}>
        <li>Open Brevo, go to <b style={{ fontWeight: 600 }}>SMTP &amp; API → API keys</b> and create a key.</li>
        <li>Make sure your hotel email is added and verified under <b style={{ fontWeight: 600 }}>Senders, domains &amp; dedicated IPs</b>.</li>
        <li>Paste the key here.</li>
      </ol>
      <label className="field">Brevo API key
        <span className="input-wrap" style={{ paddingRight: 6 }}>
          <input type={show ? "text" : "password"} value={key} onChange={(e) => setKey(e.target.value)} placeholder="xkeysib-…" autoComplete="off" spellCheck={false} />
          <button type="button" className="icon-btn" onClick={() => setShow((x) => !x)} aria-label={show ? "Hide key" : "Show key"} style={{ fontSize: 12 }}>{show ? "Hide" : "Show"}</button>
        </span>
      </label>
      {!senders && <button type="button" className="btn" onClick={check} disabled={busy || key.trim().length < 10}>{busy ? "Connecting…" : "Connect Brevo"}</button>}
      {senders && (
        <div className="fade-up" style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          <p className="notice" style={{ background: "var(--meadow)", color: "var(--forest)" }}>✓ Key works. Account: {acct}</p>
          {senders.filter((x) => x.active).length === 0 ? (
            <p className="error">No verified sender in this Brevo account yet. Add and verify your hotel email in Brevo, then connect again.</p>
          ) : (
            <>
              <label className="field">Send from<select className="input" value={pick} onChange={(e) => setPick(e.target.value)}>{senders.filter((x) => x.active).map((x) => <option key={x.email} value={x.email}>{x.name} &lt;{x.email}&gt;</option>)}</select></label>
              <label className="field">Sender name guests see<input className="input" value={name} onChange={(e) => setName(e.target.value)} /></label>
              <label className="field">Replies go to <span className="muted" style={{ fontWeight: 400, fontSize: 12 }}>optional</span><input className="input" type="email" value={reply} onChange={(e) => setReply(e.target.value)} placeholder={pick} /></label>
              <button type="button" className="btn" onClick={() => onSave({ apiKey: key.trim(), senderEmail: pick, senderName: name.trim() || defaultName, replyTo: reply.trim() || undefined, account: acct })}>Save connection</button>
            </>
          )}
        </div>
      )}
      {err && <p className="error" role="alert">{err}</p>}
      <p className="muted" style={{ fontSize: 12 }}>Your key is stored in this browser and only used to talk to Brevo.</p>
    </div>
  );
}

export type SendResult = { campaignId: number; count: number; scheduled: boolean; at?: string; mode: "platform" | "own" };
type Status = { platform: boolean; maxPerSend: number; accounts: boolean };

type Props = {
  uid: string; userEmail: string; hotelName: string; replyTo: string; guests: Guest[];
  subject: string; preheader: string; campaignName: string;
  prepareHtml: () => Promise<string>;
  getToken: () => Promise<string | null>;
  blocker?: string;
  onClose: () => void; onSent: (r: SendResult) => void;
};

export function BrevoSend({ uid, userEmail, hotelName, replyTo, guests, subject, preheader, campaignName, prepareHtml, getToken, blocker, onClose, onSent }: Props) {
  const [own, saveOwn] = useBrevo(uid);
  const [status, setStatus] = useState<Status | null>(null);
  const [useOwn, setUseOwn] = useState(false);
  const tags = useMemo(() => ["All guests", ...Array.from(new Set(guests.map((g) => g.tag)))], [guests]);
  const [seg, setSeg] = useState("All guests");
  const [testTo, setTestTo] = useState(replyTo || userEmail);
  const [when, setWhen] = useState<"now" | "later">("now");
  const [at, setAt] = useState(() => { const d = new Date(Date.now() + 86400000); d.setHours(10, 0, 0, 0); return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16); });
  const [consent, setConsent] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState<"" | "test" | "send">("");
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");
  const list = seg === "All guests" ? guests : guests.filter((g) => g.tag === seg);

  useEffect(() => { fetch("/api/brevo").then((r) => r.json()).then(setStatus).catch(() => setStatus({ platform: false, maxPerSend: 2000, accounts: false })); }, []);
  useEffect(() => { if (own) setUseOwn(true); }, [own]);
  useEffect(() => { const k = (e: KeyboardEvent) => e.key === "Escape" && !busy && onClose(); window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k); }, [busy, onClose]);

  const mode: "platform" | "own" = useOwn || !status?.platform ? "own" : "platform";
  const canSend = mode === "own" ? !!own : !!status?.platform;
  const base = async () => mode === "own"
    ? { mode, apiKey: own!.apiKey, sender: { name: own!.senderName, email: own!.senderEmail }, replyTo: own!.replyTo || replyTo, hotelName, subject, preheader }
    : { mode, idToken: await getToken(), hotelName, replyTo, subject, preheader };

  const test = async () => {
    setErr(""); setMsg(""); setBusy("test");
    try { const html = await prepareHtml(); await call({ action: "test", ...(await base()), to: testTo, html }); setMsg(`Test sent to ${testTo}. Check your inbox (and spam) in a minute.`); }
    catch (e) { setErr((e as Error).message); } finally { setBusy(""); }
  };
  const send = async () => {
    setErr(""); setMsg(""); setBusy("send");
    try {
      const html = await prepareHtml();
      const scheduledAt = when === "later" ? new Date(at).toISOString() : undefined;
      const r = await call<{ count: number; campaignId: number }>({ action: "send", ...(await base()), html, consent, name: campaignName, contacts: list.map((g) => ({ email: g.email, name: g.name })), scheduledAt });
      onSent({ campaignId: r.campaignId, count: r.count, scheduled: !!scheduledAt, at: scheduledAt, mode });
      onClose();
    } catch (e) { setErr((e as Error).message); setConfirm(false); } finally { setBusy(""); }
  };

  return (
    <div className="gallery-overlay" role="dialog" aria-modal="true" aria-label="Send email" style={{ background: "rgba(0,31,31,.45)", display: "flex", alignItems: "flex-start", justifyContent: "center", padding: "40px 16px" }} onClick={(e) => e.target === e.currentTarget && !busy && onClose()}>
      <div className="card" style={{ width: "100%", maxWidth: 520, padding: 28, display: "flex", flexDirection: "column", gap: 18, background: "#fff" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
          <h2 style={{ fontSize: 26 }}>Send to your guests</h2>
          <button type="button" className="icon-btn" aria-label="Close" onClick={onClose} disabled={!!busy} style={{ fontSize: 22 }}>×</button>
        </div>
        {!status ? <p className="muted">Checking sending…</p> : (
          <>
            {mode === "platform" ? (
              <div style={{ background: "#f6f4ee", borderRadius: 14, padding: "14px 16px", fontSize: 14, lineHeight: 1.5 }}>
                <div>From: <b style={{ fontWeight: 600 }}>{hotelName}</b></div>
                <div>Replies go to: <b style={{ fontWeight: 600 }}>{replyTo || "not set"}</b> · <a href="/settings">change</a></div>
                <div className="muted" style={{ fontSize: 13, marginTop: 4 }}>A copy of every send is emailed to you.</div>
                <button type="button" onClick={() => setUseOwn(true)} style={{ border: 0, background: "none", padding: 0, marginTop: 8, textDecoration: "underline", cursor: "pointer", fontSize: 13, color: "var(--lichen)" }}>Use my own Brevo account instead</button>
              </div>
            ) : (
              <>
                <BrevoConnect value={own} onSave={saveOwn} defaultName={hotelName} />
                {status.platform && <button type="button" onClick={() => { setUseOwn(false); }} style={{ border: 0, background: "none", padding: 0, textDecoration: "underline", cursor: "pointer", fontSize: 13, color: "var(--lichen)", alignSelf: "flex-start" }}>Back to simple sending (no Brevo account needed)</button>}
              </>
            )}

            {canSend && (
              <div style={{ borderTop: "1px solid #f0eee8", paddingTop: 16, display: "flex", flexDirection: "column", gap: 14 }}>
                <div className="field"><span>Send to</span>
                  <div className="chips">{tags.map((t) => { const n = t === "All guests" ? guests.length : guests.filter((g) => g.tag === t).length; return <button key={t} type="button" className="chip-btn chip-dark" aria-pressed={seg === t} onClick={() => setSeg(t)}>{t} <span style={{ opacity: 0.6 }}>{n}</span></button>; })}</div>
                </div>
                {guests.length === 0 && <p className="error">No guests yet. <a href="/guests">Import your guest list</a> first.</p>}
                <div style={{ display: "flex", gap: 8, alignItems: "flex-end" }}>
                  <label className="field" style={{ flex: 1 }}>Send a test to<input className="input" type="email" value={testTo} onChange={(e) => setTestTo(e.target.value)} /></label>
                  <button type="button" className="btn btn-o" onClick={test} disabled={!!busy || !/.+@.+\..+/.test(testTo)} style={{ minHeight: 52 }}>{busy === "test" ? "Sending…" : "Send test"}</button>
                </div>
                <div className="field"><span>When</span>
                  <div className="chips">
                    <button type="button" className="chip-btn chip-dark" aria-pressed={when === "now"} onClick={() => setWhen("now")}>Now</button>
                    <button type="button" className="chip-btn chip-dark" aria-pressed={when === "later"} onClick={() => setWhen("later")}>Schedule</button>
                  </div>
                  {when === "later" && <input className="input" type="datetime-local" value={at} min={new Date().toISOString().slice(0, 16)} onChange={(e) => setAt(e.target.value)} />}
                </div>
                {mode === "platform" && (
                  <label style={{ display: "flex", gap: 10, alignItems: "flex-start", fontSize: 14, cursor: "pointer", lineHeight: 1.4 }}>
                    <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} style={{ width: 18, height: 18, marginTop: 1, accentColor: "#001f1f" }} />
                    These guests stayed with us or asked to hear from us. No bought or scraped lists.
                  </label>
                )}
                {msg && <p className="notice" role="status" style={{ background: "var(--meadow)", color: "var(--forest)" }}>{msg}</p>}
                {err && <p className="error" role="alert">{err}</p>}
                {blocker && <p className="error" role="alert">{blocker} <a href="/settings">Open hotel profile →</a></p>}
                {list.length > status.maxPerSend && mode === "platform" && <p className="error">One send can go to up to {status.maxPerSend.toLocaleString("en-US")} guests. Pick a smaller group.</p>}
                {!confirm ? (
                  <button type="button" className="btn" style={{ minHeight: 54 }} disabled={!!busy || list.length === 0 || !!blocker || (mode === "platform" && (!consent || list.length > status.maxPerSend))} onClick={() => setConfirm(true)}>{when === "now" ? `Send to ${list.length.toLocaleString("en-US")} guest${list.length === 1 ? "" : "s"}` : "Schedule send"}</button>
                ) : (
                  <div className="fade-up" style={{ background: "var(--butter)", borderRadius: 16, padding: 16, display: "flex", flexDirection: "column", gap: 12 }}>
                    <p style={{ fontSize: 15, color: "#6b4a0f" }}><b style={{ fontWeight: 600 }}>{when === "now" ? "Send now?" : "Schedule this send?"}</b> &ldquo;{subject}&rdquo; will go to {list.length.toLocaleString("en-US")} guest{list.length === 1 ? "" : "s"}{when === "later" ? ` on ${new Date(at).toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" })}` : ""}. Once sent, it can&apos;t be recalled.</p>
                    <div style={{ display: "flex", gap: 8 }}>
                      <button type="button" className="btn" onClick={send} disabled={!!busy} style={{ flex: 1 }}>{busy === "send" ? "Sending… this can take a minute" : "Yes, send it"}</button>
                      <button type="button" className="btn btn-o" onClick={() => setConfirm(false)} disabled={!!busy}>Cancel</button>
                    </div>
                  </div>
                )}
                <p className="muted" style={{ fontSize: 12 }}>Every email has an unsubscribe link, and unsubscribed guests are never emailed again. Opens and clicks show on your Campaigns page.</p>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
