"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { useAuth } from "@/lib/auth";
import { useHotelDoc } from "@/lib/db";
import { useProfile } from "@/lib/profile";
import { useGuests, useLeads, useStays } from "@/lib/store";
import { stayFromLead } from "@/lib/journey";
import { LOST_REASONS, STAGES, TYPE_LABEL, type Lead, type Stage } from "@/lib/inbox/analyze";
import { Results } from "@/components/inbox/Results";
import { Notice } from "@/components/Notice";
import { useBilling } from "@/lib/useBilling";
import { accessFor, type Access } from "@/lib/plan";
import { ackText, autoAnswer, draftFollowUp, draftReply } from "@/lib/inbox/draft";
import { aiSupported, polishReply } from "@/lib/inbox/localAI";

type Automation = { briefing?: boolean; monthlyReport?: boolean; briefingTo?: string; briefingHour?: number; timezone?: string; autoAck?: boolean; ackMode?: "ack" | "answer"; ackWithin?: string; autoFollowUp?: boolean; followUpDays?: number };
type Meta = { email: string; imapHost: string; connectedAt: number; lastScanAt?: number; lastScanDays?: number; scanned?: number; found?: number; error?: string; automation?: Automation; lastAutoAt?: number; forwardTo?: string; sendVia?: "google" | "ms" | null; lastInboundAt?: number; forwardConfirm?: { code?: string; link?: string; at: number } };
type Box = { email: string; direct: boolean };

const PROVIDERS = [
  { id: "imap.gmail.com", label: "Gmail or Google Workspace" },
  { id: "outlook", label: "Outlook or Microsoft 365" },
];

/** Gmail's compose window, signed in as the hotel's address, with the reply filled in. */
const gmailCompose = (from: string, to: string, su: string, body: string) =>
  `https://mail.google.com/mail/?authuser=${encodeURIComponent(from)}&view=cm&fs=1&to=${encodeURIComponent(to)}&su=${encodeURIComponent(su)}&body=${encodeURIComponent(body)}`;

const money = (n: number) => `$${Math.round(n).toLocaleString("en-US")}`;
const ago = (t: number) => {
  const h = (Date.now() - t) / 36e5;
  if (h < 1) return "under an hour";
  if (h < 48) return `${Math.round(h)} hour${Math.round(h) === 1 ? "" : "s"}`;
  return `${Math.round(h / 24)} days`;
};
const shortDate = (iso: string | null) => (iso ? new Date(iso + "T12:00:00").toLocaleDateString("en-US", { month: "short", day: "numeric" }) : "");
const typeTint: Record<Lead["type"], string> = { wedding: "#fbe3ef", corporate: "#e3ecfb", group: "#efe6fb", booking: "var(--mint)", cancellation: "#fbe9ec", general: "#f0eee8" };

export default function InboxPage() {
  const { user, getToken } = useAuth();
  const { profile, save: saveProfile } = useProfile(user?.uid);
  const [allLeads, saveLeads] = useLeads(user?.uid);
  const leads = useMemo(() => allLeads.filter((l) => !l.ignored), [allLeads]);
  const { billing } = useBilling();
  const plan = billing?.enabled ? billing.plan : "pro";
  const can = accessFor(plan);
  const { value: meta, ready: metaReady } = useHotelDoc<Meta>(user?.uid, { sub: ["meta", "inbox"], localName: "inbox" });
  const [busy, setBusy] = useState("");
  const [msg, setMsg] = useState<{ t: string; bad?: boolean } | null>(null);
  const [tab, setTab] = useState<"todo" | "pipeline" | "all" | "results">("todo");
  const [open, setOpen] = useState<string | null>(null);

  const api = async (action: string, extra: object = {}) => {
    const r = await fetch("/api/inbox", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action, idToken: await getToken(), ...extra }) });
    const d = (await r.json().catch(() => ({}))) as { error?: string; found?: number; scanned?: number };
    if (!r.ok) throw new Error(d.error || "Something went wrong.");
    return d;
  };
  const rate = profile?.avgRate || 0;
  const scan = async (days = meta?.lastScanDays || 30, quiet = false) => {
    setBusy("scan"); if (!quiet) setMsg(null);
    try { const d = await api("scan", { days, rate }); if (!quiet) setMsg({ t: `Checked ${d.scanned} emails from the last ${days} days: ${d.found} booking ${d.found === 1 ? "enquiry" : "enquiries"}.` }); }
    catch (e) { setMsg({ t: (e as Error).message, bad: true }); }
    setBusy("");
  };

  // A guest who wrote last always needs attention, even a booked one asking a question.
  const todo = useMemo(() => leads.filter((l) => l.state === "needs-reply" || l.state === "cancellation" || (l.state === "follow-up" && l.stage !== "confirmed" && l.stage !== "lost")), [leads]);
  const sorted = useMemo(() => {
    const rank = { "needs-reply": 0, "follow-up": 1, cancellation: 2, replied: 3 } as const, pri = { high: 0, medium: 1, low: 2 } as const;
    return [...leads].sort((a, b) => rank[a.state] - rank[b.state] || pri[a.priority] - pri[b.priority] || b.lastInAt - a.lastInAt);
  }, [leads]);
  const stats = useMemo(() => {
    const open = (l: Lead) => l.stage !== "confirmed" && l.stage !== "lost";
    // Booked guests with a question still count as unanswered, but their money isn't "waiting": it's already booked.
    const unanswered = leads.filter((l) => l.state === "needs-reply");
    const follow = leads.filter((l) => l.state === "follow-up" && open(l));
    const waiting = [...unanswered.filter(open), ...follow].reduce((s, l) => s + (l.value || 0), 0);
    const high = leads.filter((l) => l.priority === "high" && open(l) && (l.state === "needs-reply" || l.state === "follow-up"));
    const confirmed = leads.filter((l) => l.stage === "confirmed").reduce((s, l) => s + (l.value || 0), 0);
    return { unanswered: unanswered.length, follow: follow.length, waiting, high: high.length, confirmed };
  }, [leads]);

  useEffect(() => { const q0 = new URLSearchParams(window.location.search), g0 = q0.get("g");
    if (g0 && g0 !== "connected") { setMsg({ t: g0 === "other" ? `You signed in as ${q0.get("email")}. Please sign in with the hotel's own address.` : g0 === "denied" ? "Google sign-in was cancelled. Reply in Gmail still works." : "Couldn't turn on sending. Please try again.", bad: true }); window.history.replaceState(null, "", "/inbox"); }
    if (g0 === "connected") { setMsg({ t: "Done. Replies and automatic emails now go straight from your Gmail." }); window.history.replaceState(null, "", "/inbox"); } if (q0.get("ms") === "connected") { setMsg({ t: "Outlook connected. Reading your recent emails…" }); window.history.replaceState(null, "", "/inbox"); } }, []);
  // Refresh quietly when the last check is more than 30 minutes old.
  const auto = useRef(false);
  useEffect(() => {
    if (auto.current || !metaReady || !meta?.email || busy) return;
    auto.current = true;
    if (!meta.lastScanAt || Date.now() - meta.lastScanAt > 30 * 60_000) scan(meta.lastScanDays && meta.lastScanDays <= 30 ? meta.lastScanDays : 30, true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [metaReady, meta?.email]);

  const [stays, saveStays] = useStays(user?.uid);
  const [guests, saveGuests] = useGuests(user?.uid);
  const update = (id: string, patch: Partial<Lead>) => {
    saveLeads(allLeads.map((l) => (l.id === id ? { ...l, ...patch } : l)));
    // A confirmed enquiry becomes a stay (for automatic guest emails) and a guest on the list.
    const l = allLeads.find((x) => x.id === id);
    if (l && patch.stage === "confirmed" && l.stage !== "confirmed") {
      const st = stayFromLead(l);
      if (!stays.some((x) => x.id === st.id)) saveStays([...stays, st]);
      if (!guests.some((g) => g.email === l.guestEmail.toLowerCase())) saveGuests([...guests, { email: l.guestEmail.toLowerCase(), name: l.guestName, tag: "Booked", added: new Date().toISOString() }]);
      setMsg({ t: `${l.guestName} is booked. They're on your guest list and will get your automatic guest emails${l.arrival ? "" : " once you add their dates in Campaigns → Automatic guest emails"}.` });
    }
  };

  if (!profile || !metaReady) return <p className="muted" style={{ padding: 40 }}>Loading…</p>;
  if (!meta?.email) return <Connect api={api} profileRate={rate} onRate={(n) => saveProfile({ ...profile, avgRate: n })} onConnected={(days) => scan(days)} />;

  const forward = meta.imapHost === "forward";
  const box: Box = { email: meta.email, direct: !forward || !!meta.sendVia };
  const list = tab === "todo" ? sorted.filter((l) => todo.includes(l)) : sorted;
  return (
    <div className="container" style={{ padding: "32px 24px 80px", display: "flex", flexDirection: "column", gap: 22 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", gap: 16, flexWrap: "wrap" }}>
        <div>
          <h1 style={{ fontSize: 40, lineHeight: 1 }}>Inbox</h1>
          <p className="muted" style={{ marginTop: 8 }}><b style={{ color: "var(--ink)", fontWeight: 500 }}>{meta.email}</b> · {busy === "scan" ? "checking now…" : meta.lastScanAt ? `checked ${ago(meta.lastScanAt)} ago` : "not checked yet"}</p>
        </div>
        <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
          <button type="button" className="btn btn-o btn-sm" disabled={!!busy} onClick={() => scan(meta.lastScanDays && meta.lastScanDays <= 30 ? meta.lastScanDays : 30)}>{busy === "scan" ? "Checking…" : "Refresh"}</button>
          <button type="button" className="auth-link" style={{ fontSize: 13 }} disabled={!!busy} onClick={() => scan(90)} title="Look through the last 90 days">Look back 90 days</button>
        </div>
      </div>
      {plan === "trial" && <Notice tone="info" action={{ href: "/billing", label: "See plans" }}>Trial: 5 enquiries open, 3 replies and 1 proposal.</Notice>}
      {plan === "expired" && <Notice tone="danger" action={{ href: "/billing", label: "Choose a plan" }}>Your trial has ended. New enquiries are still found.</Notice>}
      {busy === "scan" && !meta.lastScanAt && <p className="notice">Reading your recent emails. This can take up to a minute the first time.</p>}
      {msg && <p className={msg.bad ? "error" : "notice"} role="status">{msg.t}</p>}
      {meta.error && !msg && <p className="error">{meta.error}</p>}
      {forward && <ForwardSetup meta={meta} api={api} />}

      <section className="card" style={{ padding: 24, display: "flex", flexDirection: "column", gap: 16 }}>
        <div style={{ display: "flex", justifyContent: "space-between", gap: 12, flexWrap: "wrap", alignItems: "baseline" }}>
          <h2 style={{ fontSize: 22 }}>What's waiting</h2>
          <RateEdit rate={rate} onSave={(n) => saveProfile({ ...profile, avgRate: n })} />
        </div>
        <div className="grid-4" style={{ gap: 12 }}>
          <Stat big={rate ? money(stats.waiting) : "–"} label="Waiting for a reply" sub={rate ? "Guests who haven't booked yet" : "Add your average rate"} tint="var(--meadow)" />
          <Stat big={String(stats.unanswered)} label="Need a reply" sub="The guest wrote last" />
          <Stat big={String(stats.follow)} label="Quotes gone quiet" sub="You sent a price, no answer" />
          <Stat big={String(stats.high)} label="High priority" sub="Weddings, groups, long waits" />
        </div>
        {!profile.kb?.rooms && !profile.kb?.checkIn && <Notice tone="info" action={{ href: "/settings#answers", label: "Add answers" }}>Add your rooms, check-in times and policies so replies can answer guests&apos; questions.</Notice>}
        <p className="muted" style={{ fontSize: 13 }}>Estimate: your average rate × rooms × nights. Booked stays are not counted.</p>
      </section>

      <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
        {([["todo", `Needs attention (${todo.length})`], ["pipeline", "Pipeline"], ["all", `All enquiries (${leads.length})`], ["results", "Results"]] as const).map(([id, label]) => (
          <button key={id} className="chip-btn" aria-pressed={tab === id} onClick={() => setTab(id)}>{label}</button>
        ))}
      </div>

      {!leads.length ? (
        <div className="card" style={{ padding: 32, textAlign: "center" }}>
          <p style={{ fontSize: 18 }}>{meta.lastScanAt ? "No booking enquiries found yet." : "Check your inbox to find booking enquiries."}</p>
          <p className="muted" style={{ marginTop: 8 }}>We look for emails from guests asking about rooms, dates, weddings, groups or corporate stays, and skip newsletters and booking-site notices.</p>
        </div>
      ) : tab === "results" ? (
        <Results leads={leads} rate={rate} />
      ) : tab === "pipeline" ? (
        <Pipeline leads={leads} onStage={(id, stage) => update(id, { stage, stageByHand: true, stageAt: Date.now(), ...(stage === "confirmed" || stage === "lost" ? { state: "replied" } : {}) })} onOpen={(id) => { setOpen(id); setTab("all"); }} />
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          {list.length ? list.map((l) => {
            const locked = sorted.indexOf(l) >= can.inboxVisible;
            return locked ? <LockedCard key={l.id} l={l} /> : (
              <LeadCard key={l.id} l={l} open={open === l.id} onToggle={() => setOpen(open === l.id ? null : l.id)} profile={profile} api={api} can={can} box={box}
                onUpdate={(p) => update(l.id, p)} />
            );
          }) : <p className="muted card" style={{ padding: 24 }}>Nothing waiting on you. Nice work.</p>}
        </div>
      )}

      <Automations a={meta.automation || {}} lastRun={meta.lastAutoAt} profile={profile} defaultTo={profile.replyEmail || user?.email || ""} api={api} can={can} />

      <Disconnect email={meta.email} api={api} />
    </div>
  );
}

function Stat({ big, label, sub, tint }: { big: string; label: string; sub: string; tint?: string }) {
  return (
    <div style={{ background: tint || "#faf9f5", borderRadius: 18, padding: 18, display: "flex", flexDirection: "column", gap: 4 }}>
      <span style={{ fontSize: 34, fontWeight: 500, letterSpacing: "-0.02em" }}>{big}</span>
      <span style={{ fontWeight: 500, fontSize: 14 }}>{label}</span>
      <span className="muted" style={{ fontSize: 13 }}>{sub}</span>
    </div>
  );
}

function RateEdit({ rate, onSave }: { rate: number; onSave: (n: number) => void }) {
  const [v, setV] = useState(rate ? String(rate) : "");
  useEffect(() => setV(rate ? String(rate) : ""), [rate]);
  return (
    <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 14 }}>
      <span className="muted">Average nightly rate</span>
      <span style={{ display: "flex", alignItems: "center", border: "1px solid #d9d5ca", borderRadius: 10, padding: "0 10px", background: "#fff" }}>$
        <input value={v} inputMode="numeric" onChange={(e) => setV(e.target.value.replace(/\D/g, "").slice(0, 5))} onBlur={() => { const n = Number(v); if (n !== rate) onSave(n); }}
          style={{ width: 64, border: 0, outline: "none", padding: "8px 4px", font: "inherit", background: "transparent" }} placeholder="220" aria-label="Average nightly rate in dollars" />
      </span>
    </label>
  );
}

function LockedCard({ l }: { l: Lead }) {
  return (
    <a href="/billing" className="card" style={{ padding: "18px 20px", display: "flex", gap: 14, alignItems: "center", textDecoration: "none", borderLeft: "4px solid transparent" }}>
      <span style={{ width: 40, height: 40, borderRadius: "50%", background: "#f0eee8", flex: "none" }} />
      <span style={{ flex: 1, display: "flex", flexDirection: "column", gap: 4, filter: "blur(5px)", userSelect: "none" }} aria-hidden="true">
        <b style={{ fontWeight: 500 }}>Guest enquiry</b><span className="muted" style={{ fontSize: 14 }}>{TYPE_LABEL[l.type]} · {l.rooms || 1} room · {l.nights || 2} nights</span>
      </span>
      <span style={{ textAlign: "right" }}>{l.value ? <b style={{ fontWeight: 500, fontSize: 18 }}>${Math.round(l.value).toLocaleString("en-US")}</b> : null}<span className="pill" style={{ display: "block", marginTop: 4, background: "var(--lav)", color: "var(--iris)", fontSize: 12 }}>Upgrade to open</span></span>
    </a>
  );
}

function LeadCard({ l, open, onToggle, profile, api, onUpdate, can, box }: {
  l: Lead; open: boolean; onToggle: () => void; profile: NonNullable<ReturnType<typeof useProfile>["profile"]>;
  api: (a: string, e?: object) => Promise<unknown>; onUpdate: (p: Partial<Lead>) => void; can: Access; box: Box;
}) {
  const status = l.state === "needs-reply" && l.stage === "confirmed" ? { t: `Booked guest asked something ${ago(l.lastInAt)} ago`, c: "#2a8a7f" }
    : l.state === "needs-reply" ? { t: `No reply for ${ago(l.lastInAt)}`, c: l.priority === "high" ? "#b4232f" : "#8a5a00" }
    : l.state === "follow-up" ? { t: `Quote sent ${ago(l.lastOutAt || l.lastInAt)} ago, no answer`, c: "#8a5a00" }
    : l.state === "cancellation" ? { t: "Cancellation request", c: "#b4232f" } : { t: "Replied", c: "var(--lichen)" };
  const facts = [l.rooms && `${l.rooms} room${l.rooms === 1 ? "" : "s"}`, l.nights && `${l.nights} night${l.nights === 1 ? "" : "s"}`, l.guests && `${l.guests} guests`,
    l.arrival && `${shortDate(l.arrival)}${l.departure ? ` – ${shortDate(l.departure)}` : ""}`].filter(Boolean) as string[];
  return (
    <article className="card" style={{ padding: 0, overflow: "hidden", borderLeft: `4px solid ${l.priority === "high" && l.state !== "replied" ? "#e0566a" : "transparent"}` }}>
      <button onClick={onToggle} aria-expanded={open} style={{ all: "unset", cursor: "pointer", display: "flex", gap: 14, padding: "18px 20px", width: "100%", boxSizing: "border-box", alignItems: "flex-start" }}>
        <span style={{ width: 40, height: 40, borderRadius: "50%", background: typeTint[l.type], display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 500, flex: "none" }}>{l.guestName.charAt(0).toUpperCase()}</span>
        <span style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", gap: 5 }}>
          <span style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
            <b style={{ fontWeight: 500, fontSize: 17 }}>{l.guestName}</b>
            <span className="pill" style={{ background: typeTint[l.type], fontSize: 12 }}>{TYPE_LABEL[l.type]}</span>
            {l.priority === "high" && l.state !== "replied" && <span className="pill" style={{ background: "#fbe9ec", fontSize: 12, color: "#b4232f" }}>High priority</span>}
          </span>
          <span style={{ fontSize: 14, color: "var(--ink)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{l.subject}</span>
          <span style={{ display: "flex", gap: 10, flexWrap: "wrap", fontSize: 13 }}>
            <span style={{ color: status.c, fontWeight: 500 }}>{status.t}</span>
            {facts.map((f) => <span key={f} className="muted">· {f}</span>)}
            {l.ackSentAt && l.state === "needs-reply" && <span style={{ color: "var(--forest)" }}>· ✓ Instant reply sent</span>}
            {l.followUpSentAt && <span style={{ color: "var(--forest)" }}>· ✓ Follow-up sent automatically</span>}
          </span>
        </span>
        <span style={{ textAlign: "right", flex: "none" }}>
          {l.value ? <span style={{ fontSize: 20, fontWeight: 500 }}>{money(l.value)}</span> : <span className="muted" style={{ fontSize: 13 }}>Value unknown</span>}
          <span className="muted" style={{ display: "block", fontSize: 12 }}>{STAGES.find((s) => s.id === l.stage)?.label}</span>
        </span>
      </button>
      {open && <Reply l={l} profile={profile} api={api} onUpdate={onUpdate} can={can} box={box} />}
    </article>
  );
}

function Reply({ l, profile, api, onUpdate, can, box: mbox }: { l: Lead; profile: NonNullable<ReturnType<typeof useProfile>["profile"]>; api: (a: string, e?: object) => Promise<unknown>; onUpdate: (p: Partial<Lead>) => void; can: Access; box: Box }) {
  const hotel = { name: profile.name, signer: profile.signer, signerRole: profile.signerRole, voice: profile.voice, bookingUrl: profile.bookingUrl, loves: profile.loves, kb: profile.kb };
  const make = (v: number) => (l.state === "follow-up" ? draftFollowUp(l, hotel) : draftReply(l, hotel, v));
  const [v, setV] = useState(0);
  const [body, setBody] = useState(() => make(0).body);
  const [subject, setSubject] = useState(() => make(0).subject);
  const [busy, setBusy] = useState("");
  const [note, setNote] = useState<{ t: string; bad?: boolean } | null>(null);
  const [ai, setAi] = useState<boolean | null>(null);
  const [prog, setProg] = useState<{ pct: number; text: string } | null>(null);
  const [confirm, setConfirm] = useState(false);
  const box = useRef<HTMLTextAreaElement>(null);
  useEffect(() => { aiSupported().then(setAi); }, []);
  useEffect(() => { const t = box.current; if (t) { t.style.height = "auto"; t.style.height = `${Math.max(200, t.scrollHeight + 4)}px`; } }, [body]);

  const polish = async () => {
    setBusy("ai"); setNote(null);
    try {
      const r = await polishReply(body, l.snippet, profile.voice, setProg);
      setProg(null);
      if (r.kept) setNote({ t: "The AI's version added details that weren't in your draft, so we kept your draft." });
      else { setBody(r.text); setNote({ t: "Rewritten on this computer. Check it before sending." }); }
    } catch (e) { setProg(null); setNote({ t: `On-device AI couldn't start: ${(e as Error).message.slice(0, 120)}`, bad: true }); }
    setBusy("");
  };
  const send = async () => {
    setBusy("send"); setNote(null);
    try { await api("send", { leadId: l.id, subject, body }); setConfirm(false); setNote({ t: `Sent to ${l.guestEmail} from your mailbox.` }); }
    catch (e) { setNote({ t: (e as Error).message, bad: true }); }
    setBusy("");
  };

  return (
    <div style={{ borderTop: "1px solid #f0eee8", padding: 20 }} className="lead-grid">
      <div style={{ display: "flex", flexDirection: "column", gap: 10, minWidth: 0 }}>
        <span className="muted" style={{ fontSize: 13 }}>{l.guestName} &lt;{l.guestEmail}&gt; wrote, {new Date(l.lastInAt).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}</span>
        <p style={{ whiteSpace: "pre-wrap", background: "#faf9f5", borderRadius: 14, padding: 16, fontSize: 15, lineHeight: 1.5, maxHeight: 320, overflow: "auto" }}>{l.snippet || "(no text)"}</p>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
          <label className="muted" style={{ fontSize: 13 }}>Stage</label>
          <select className="input" style={{ width: "auto", minHeight: 38 }} value={l.stage} onChange={(e) => onUpdate({ stage: e.target.value as Stage, stageByHand: true, stageAt: Date.now(), ...(e.target.value === "confirmed" || e.target.value === "lost" ? { state: "replied" } : {}) })}>
            {STAGES.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
          </select>
          {l.stage === "lost" && <select className="input" style={{ width: "auto", minHeight: 38 }} value={l.lostReason || ""} onChange={(e) => onUpdate({ lostReason: e.target.value })} aria-label="Why was it lost?">
            <option value="">Why was it lost?</option>
            {LOST_REASONS.map((r) => <option key={r}>{r}</option>)}
          </select>}
          <label className="muted" style={{ fontSize: 13, marginLeft: 6 }}>Value $</label>
          <input className="input" style={{ width: 96, minHeight: 38 }} inputMode="numeric" defaultValue={l.value ?? ""} onBlur={(e) => { const n = Number(e.target.value.replace(/\D/g, "")); if (n !== (l.value ?? 0)) onUpdate({ value: n || null, valueByHand: true }); }} />
          {l.state !== "replied" && <button className="btn btn-o btn-sm" onClick={() => onUpdate({ state: "replied" })}>Mark as handled</button>}
          <button className="btn btn-o btn-sm" onClick={() => onUpdate({ ignored: true })} title="Hide this and keep it hidden on future checks">Not a booking</button>
          {l.type !== "cancellation" && (can.proposals > 0 || l.proposalId
            ? <a className="btn btn-sm" href={`/inbox/proposal?lead=${encodeURIComponent(l.id)}`}>{l.proposalId ? "Open proposal" : "Create proposal"}</a>
            : <a className="btn btn-o btn-sm" href="/billing" title="Proposals are part of Pro">Create proposal · Pro</a>)}
        </div>
        <textarea className="input" placeholder="Notes for your team" defaultValue={l.notes || ""} onBlur={(e) => e.target.value !== (l.notes || "") && onUpdate({ notes: e.target.value })} style={{ minHeight: 70 }} />
      </div>

      <div style={{ display: "flex", flexDirection: "column", gap: 10, minWidth: 0 }}>
        <input className="input" value={subject} onChange={(e) => setSubject(e.target.value)} aria-label="Subject" />
        <textarea ref={box} className="input" value={body} onChange={(e) => setBody(e.target.value)} aria-label="Reply" style={{ lineHeight: 1.5, fontSize: 15 }} />
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          {!mbox.direct ? <a className="btn" href={gmailCompose(mbox.email, l.guestEmail, subject, body)} target="_blank" rel="noopener noreferrer"
              onClick={() => { api("markReplied", { leadId: l.id }).catch(() => undefined); onUpdate({ state: "replied" }); setNote({ t: "Opened in Gmail with your reply filled in. Press Send there." }); }}>Reply in Gmail</a>
          : !confirm ? <button className="btn" disabled={!!busy} onClick={() => setConfirm(true)}>Send reply</button>
            : <><button className="btn" disabled={!!busy} onClick={send}>{busy === "send" ? "Sending…" : `Send to ${l.guestEmail}`}</button><button className="btn btn-o" onClick={() => setConfirm(false)}>Cancel</button></>}
          <button className="btn btn-o" disabled={!!busy} onClick={() => { navigator.clipboard?.writeText(body); setNote({ t: "Copied. Paste it into your email." }); }}>Copy</button>
          {l.state !== "follow-up" && <button className="btn btn-o" disabled={!!busy} onClick={() => { const nv = v + 1; setV(nv); setBody(make(nv).body); }}>Another version</button>}
          {ai && <button className="btn btn-o" disabled={!!busy} onClick={polish} title="Runs a small AI model in this browser. Nothing is sent anywhere.">{busy === "ai" ? (prog && prog.pct < 100 ? `Loading AI ${prog.pct}%` : "Writing…") : "✨ Improve with on-device AI"}</button>}
        </div>
        {busy === "ai" && prog && prog.pct < 100 && <p className="muted" style={{ fontSize: 13 }}>First time only: downloading a free AI model (about 1 GB) into this browser. After that it starts in seconds.</p>}
        {ai === false && <p className="muted" style={{ fontSize: 12 }}>On-device AI needs Chrome or Edge on a computer. The draft above works everywhere.</p>}
        {note && <p className={note.bad ? "error" : "notice"} role="status">{note.t}</p>}
        <p className="muted" style={{ fontSize: 12 }}>{mbox.direct ? "Sent from your own mailbox, in the guest's email thread." : `Opens Gmail as ${mbox.email} with this reply ready, so it goes from your own address.`} Check prices and availability before sending.</p>
      </div>
    </div>
  );
}

function Pipeline({ leads, onStage, onOpen }: { leads: Lead[]; onStage: (id: string, s: Stage) => void; onOpen: (id: string) => void }) {
  return (
    <div style={{ display: "grid", gridTemplateColumns: "repeat(5, minmax(200px, 1fr))", gap: 12, overflowX: "auto", paddingBottom: 8 }} data-lenis-prevent>
      {STAGES.map((s) => {
        const col = leads.filter((l) => l.stage === s.id).sort((a, b) => (b.value || 0) - (a.value || 0));
        const total = col.reduce((t, l) => t + (l.value || 0), 0);
        return (
          <div key={s.id} style={{ background: "#faf9f5", borderRadius: 18, padding: 12, display: "flex", flexDirection: "column", gap: 8, minHeight: 160 }}>
            <div style={{ display: "flex", justifyContent: "space-between", padding: "2px 4px" }}><b style={{ fontWeight: 500 }}>{s.label} <span className="muted">{col.length}</span></b><span className="muted" style={{ fontSize: 13 }}>{total ? money(total) : ""}</span></div>
            {col.map((l) => (
              <div key={l.id} style={{ background: "#fff", borderRadius: 12, padding: 12, display: "flex", flexDirection: "column", gap: 6, boxShadow: "0 1px 2px rgba(0,31,31,.06)" }}>
                <button onClick={() => onOpen(l.id)} style={{ all: "unset", cursor: "pointer", fontWeight: 500 }}>{l.guestName}</button>
                <span className="muted" style={{ fontSize: 12 }}>{TYPE_LABEL[l.type]}{l.value ? ` · ${money(l.value)}` : ""}</span>
                <select className="input" style={{ minHeight: 32, fontSize: 13, padding: "4px 8px" }} value={l.stage} onChange={(e) => onStage(l.id, e.target.value as Stage)} aria-label={`Stage for ${l.guestName}`}>
                  {STAGES.map((x) => <option key={x.id} value={x.id}>{x.label}</option>)}
                </select>
              </div>
            ))}
          </div>
        );
      })}
    </div>
  );
}

function Connect({ api, profileRate, onRate, onConnected }: { api: (a: string, e?: object) => Promise<unknown>; profileRate: number; onRate: (n: number) => void; onConnected: (days: number) => void }) {
  const [provider, setProvider] = useState("imap.gmail.com");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [host, setHost] = useState("");
  const [smtp, setSmtp] = useState("");
  const [rate, setRate] = useState(profileRate ? String(profileRate) : "");
  const [days, setDays] = useState(30);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [outlook, setOutlook] = useState<boolean | null>(null);
  const [appPw, setAppPw] = useState(false);
  useEffect(() => { fetch("/api/inbox", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action: "providers" }) }).then((r) => r.json()).then((d) => { setOutlook(!!d.outlook); }).catch(() => setOutlook(false)); }, []);
  const gmail = provider === "imap.gmail.com";
  const viaForward = gmail && !appPw;
  const viaGoogle = false;
  useEffect(() => {
    const q = new URLSearchParams(window.location.search), m = q.get("ms"), why = q.get("why") || "";
    const hint = /invalid_client|AADSTS7000215/.test(why) ? " The app's Microsoft secret looks wrong (use the secret Value, not its ID)."
      : /AADSTS65001|consent_required|AADSTS90094/.test(why) ? " Your Microsoft 365 admin needs to approve this app first."
      : /AADSTS50020|AADSTS50194/.test(why) ? " This kind of Microsoft account isn't allowed by the app settings." : "";
    const g = q.get("g");
    if (g && g !== "connected") setErr(g === "denied" ? "Google sign-in was cancelled. If Google said this app isn't verified yet, use an app password below for now."
      : g === "expired" ? "That sign-in took too long. Please try again."
      : g === "scopes" ? "Please allow both reading and sending email on Google's screen, then try again."
      : "We couldn't connect your Google mailbox." + (why ? ` (code: ${why})` : ""));
    if (m && m !== "connected") setErr((m === "denied" ? "Microsoft sign-in was cancelled." : m === "expired" ? "That sign-in took too long. Please try again." : "We couldn't connect your Outlook mailbox." + hint) + (why ? ` (code: ${why})` : ""));
  }, []);
  const msSignIn = async () => {
    setBusy(true); setErr("");
    try { if (Number(rate) && Number(rate) !== profileRate) onRate(Number(rate)); const d = (await api("msStart")) as { url: string }; window.location.href = d.url; }
    catch (e2) { setErr((e2 as Error).message); setBusy(false); }
  };
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (provider === "outlook") return msSignIn();
    if (viaForward) {
      setBusy(true); setErr("");
      try { if (Number(rate) && Number(rate) !== profileRate) onRate(Number(rate)); await api("forward", { email }); location.reload(); }
      catch (e2) { setErr((e2 as Error).message); setBusy(false); }
      return;
    }
    setBusy(true); setErr("");
    try {
      if (Number(rate) && Number(rate) !== profileRate) onRate(Number(rate));
      await api("connect", { email, password, imapHost: provider === "other" ? host : provider, smtpHost: provider === "other" ? smtp : undefined });
      setPassword("");
      onConnected(days);
    } catch (e2) { setErr((e2 as Error).message); }
    setBusy(false);
  };
  return (
    <div className="container connect-grid" style={{ padding: "40px 24px 80px" }}>
      <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
        <span className="badge" style={{ paddingRight: 12 }}>Booking recovery</span>
        <h1 style={{ fontSize: "clamp(36px,4vw,52px)", lineHeight: 1 }}>How many bookings are waiting in your inbox?</h1>
        <p className="lead">Connect your reservations inbox and we&apos;ll find guest enquiries from the last 30 to 90 days, show which ones never got a reply or a follow-up, and draft the replies for you.</p>
        <ul style={{ display: "grid", gap: 10, padding: 0, listStyle: "none", fontSize: 15 }}>
          {["Finds room, wedding, group and corporate enquiries", "Flags guests still waiting and quotes that went quiet", "Estimates what each enquiry is worth at your rate", "Drafts replies you check and send from your own address"].map((t) => <li key={t}>✓ {t}</li>)}
        </ul>
        <p className="muted" style={{ fontSize: 13, lineHeight: 1.5 }}>We read your inbox only when you press Check inbox. We keep the enquiries we find (guest name, email, dates and a short excerpt), not your mailbox. Nothing is ever sent unless you press Send. Your password is stored encrypted, and you can disconnect at any time.</p>
      </div>
      <form onSubmit={submit} className="card" style={{ padding: 26, display: "flex", flexDirection: "column", gap: 14 }}>
        <h2 style={{ fontSize: 22 }}>Connect your inbox</h2>
        <label className="field"><span>Email provider</span>
          <select className="input" value={provider} onChange={(e) => setProvider(e.target.value)}>{PROVIDERS.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}</select>
        </label>
        {provider === "outlook" ? (
          outlook === false
            ? <p className="notice">Outlook and Microsoft 365 sign-in is being switched on. Please use a Gmail or Google Workspace mailbox for now.</p>
            : <p className="muted" style={{ fontSize: 13, lineHeight: 1.5, background: "#faf9f5", padding: 12, borderRadius: 12 }}>You&apos;ll sign in with Microsoft and approve reading and sending mail for this mailbox. No password is shared with us, and you can remove access any time.</p>
        ) : viaForward ? (
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            <label className="field"><span>Reservations email address</span><input className="input" type="email" required autoComplete="off" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="reservations@yourhotel.com" /></label>
            <p className="muted" style={{ fontSize: 13, lineHeight: 1.5, background: "#faf9f5", padding: 12, borderRadius: 12, margin: 0 }}>Works with Gmail and Google Workspace. No password and no Google sign-in: you turn on forwarding in Gmail (about 2 minutes, we show you how). Guests still write to your address, and your replies still go from your address.</p>
            <button type="button" className="auth-link" style={{ fontSize: 13, alignSelf: "flex-start" }} onClick={() => setAppPw(true)}>Also check past emails? Use an app password instead</button>
          </div>
        ) : <>
        <label className="field"><span>Reservations email address</span><input className="input" type="email" required autoComplete="off" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="reservations@yourhotel.com" /></label>
        <label className="field"><span>{provider === "imap.gmail.com" || provider === "imap.mail.yahoo.com" || provider === "imap.mail.me.com" ? "App password" : "Email password"}</span>
          <input className="input" type="password" required autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder={provider === "imap.gmail.com" ? "16-letter app password" : ""} />
        </label>
        </>}
        {gmail && !viaForward && (
          <div className="muted" style={{ fontSize: 13, lineHeight: 1.55, background: "#faf9f5", padding: 12, borderRadius: 12, display: "flex", flexDirection: "column", gap: 6 }}>
            <span>Gmail needs an <b>app password</b>, not your normal password:</span>
            <span>1. Turn on 2-Step Verification in your Google account.</span>
            <span>2. Create a password at <a href="https://myaccount.google.com/apppasswords" target="_blank" rel="noopener noreferrer">myaccount.google.com/apppasswords</a> and paste it above.</span>
            <AdminHelp kind="apppw" />
            <button type="button" className="auth-link" style={{ fontSize: 13, alignSelf: "flex-start" }} onClick={() => setAppPw(false)}>Use forwarding instead (no password)</button>
          </div>
        )}
        {provider === "other" && <>
          <label className="field"><span>IMAP server</span><input className="input" required value={host} onChange={(e) => setHost(e.target.value)} placeholder="imap.yourhost.com" /></label>
          <label className="field"><span>SMTP server (for sending)</span><input className="input" value={smtp} onChange={(e) => setSmtp(e.target.value)} placeholder="smtp.yourhost.com" /></label>
        </>}
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
          <label className="field"><span>Average nightly rate ($)</span><input className="input" inputMode="numeric" value={rate} onChange={(e) => setRate(e.target.value.replace(/\D/g, "").slice(0, 5))} placeholder="220" /></label>
          <label className="field"><span>Look back</span><select className="input" value={days} onChange={(e) => setDays(Number(e.target.value))}><option value={30}>30 days</option><option value={60}>60 days</option><option value={90}>90 days</option></select></label>
        </div>
        <button className="btn" disabled={busy || (provider === "outlook" && outlook === false)} style={{ minHeight: 50 }}>{busy ? "Connecting…" : provider === "outlook" ? "Sign in with Microsoft" : viaForward ? "Continue" : "Connect and check inbox"}</button>
        {err && <p className="error" role="alert">{err}</p>}
      </form>
    </div>
  );
}

function ForwardSetup({ meta, api }: { meta: Meta; api: (a: string, e?: object) => Promise<unknown> }) {
  const [copied, setCopied] = useState("");
  const [canSend, setCanSend] = useState(false);
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState(false);
  useEffect(() => { fetch("/api/inbox", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action: "providers" }) }).then((r) => r.json()).then((d) => setCanSend(!!d.google)).catch(() => undefined); }, []);
  const addr = meta.forwardTo || "";
  const confirmAt = meta.forwardConfirm?.at || 0;
  const working = !!meta.lastInboundAt && meta.lastInboundAt > confirmAt + 2000;
  const copy = (t: string, k: string) => { navigator.clipboard?.writeText(t); setCopied(k); setTimeout(() => setCopied(""), 1600); };
  // Older private addresses were random letters: swap them for the readable kind once.
  const swapped = useRef(false);
  useEffect(() => { if (!swapped.current && /^h[0-9a-f]{14}@/.test(addr)) { swapped.current = true; api("forward", { email: meta.email }).catch(() => undefined); } }, [addr, api, meta.email]);
  const [since] = useState(() => Date.now());
  const [now, setNow] = useState(since);
  useEffect(() => { if (confirmAt) return; const t = setInterval(() => setNow(Date.now()), 15_000); return () => clearInterval(t); }, [confirmAt]);
  const slow = !confirmAt && now - since > 90_000;
  const allowSend = async () => { setBusy(true); try { const d = (await api("gStart", { email: meta.email })) as { url: string }; window.location.href = d.url; } catch { setBusy(false); } };
  const step = (n: number, done: boolean, body: React.ReactNode) => (
    <li style={{ display: "grid", gridTemplateColumns: "28px 1fr", gap: 12, alignItems: "start" }}>
      <span style={{ width: 26, height: 26, borderRadius: 99, display: "grid", placeItems: "center", fontSize: 13, fontWeight: 600, background: done ? "var(--meadow)" : "var(--surface-2)", color: done ? "#fff" : "var(--ink)" }}>{done ? "✓" : n}</span>
      <div style={{ fontSize: 14, lineHeight: 1.55 }}>{body}</div>
    </li>
  );
  const chip = (t: string, k: string) => (
    <span style={{ display: "inline-flex", alignItems: "center", gap: 8, background: "var(--surface-2)", border: "1px solid var(--line)", borderRadius: 10, padding: "6px 6px 6px 12px", margin: "6px 0", maxWidth: "100%" }}>
      <code style={{ fontSize: 13, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{t}</code>
      <button type="button" className="btn btn-o btn-sm" onClick={() => copy(t, k)}>{copied === k ? "Copied" : "Copy"}</button>
    </span>
  );

  return (
    <section className="card" style={{ padding: 22, display: "flex", flexDirection: "column", gap: 14 }}>
      {working && !open ? (
        <div style={{ display: "flex", justifyContent: "space-between", gap: 12, flexWrap: "wrap", alignItems: "center" }}>
          <div style={{ display: "flex", gap: 10, alignItems: "center" }}><span style={{ width: 8, height: 8, borderRadius: 99, background: "var(--meadow)" }} /><span style={{ fontSize: 14 }}><b style={{ fontWeight: 600 }}>Forwarding is on.</b> <span className="muted">Last email {ago(meta.lastInboundAt!)} ago. New enquiries show up here within a minute.</span></span></div>
          <button type="button" className="auth-link" style={{ fontSize: 13 }} onClick={() => setOpen(true)}>Setup steps</button>
        </div>
      ) : <>
        <div>
          <h2 style={{ fontSize: 20 }}>Turn on forwarding in Gmail</h2>
          <p className="muted" style={{ fontSize: 14, marginTop: 4 }}>About 2 minutes, once. Guests keep writing to {meta.email}; a copy of each email comes here so we can spot enquiries.</p>
        </div>
        <ol style={{ listStyle: "none", padding: 0, margin: 0, display: "grid", gap: 14 }}>
          {step(1, !!meta.forwardConfirm?.code || working, <>Open <a href="https://mail.google.com/mail/u/0/#settings/fwdandpop" target="_blank" rel="noopener noreferrer">Gmail → Settings → Forwarding and POP/IMAP</a> as {meta.email}, click <b>Add a forwarding address</b> and paste:<br />{chip(addr, "addr")}</>)}
          {step(2, working, meta.forwardConfirm?.code
            ? <>Google sent a confirmation code. Back in Gmail, enter it and click <b>Verify</b>:<br />{chip(meta.forwardConfirm.code, "code")}</>
            : <>After you click <b>Next → Proceed → OK</b> in Gmail, Google emails a confirmation code to that address. It appears right here, usually within a minute. <span className="muted">(Waiting for Google…)</span>
              {slow && <span style={{ display: "block", marginTop: 6, fontSize: 13, color: "var(--warn-fg)", background: "var(--warn-bg)", borderRadius: 10, padding: "8px 10px" }}>Nothing yet? Check that you clicked <b>Proceed</b> in Gmail&apos;s pop-up (it opens a small window — allow pop-ups). Then, next to the address in Gmail, click <b>Resend email</b>. Still nothing after 5 minutes? <a href="/contact">Tell us</a> and we&apos;ll sort it out.</span>}</>)}
          {step(3, working, <>Choose <b>Forward a copy of incoming mail to</b> {addr ? <code style={{ fontSize: 12 }}>{addr}</code> : "the address above"}, keep <b>Gmail&apos;s copy in the Inbox</b>, and click <b>Save Changes</b> at the bottom.</>)}
        </ol>
        <AdminHelp kind="forward" />
        <p className="muted" style={{ fontSize: 12.5, lineHeight: 1.5 }}>Other email is ignored and never stored; only guest enquiries are kept.{working && <> <button type="button" className="auth-link" style={{ fontSize: 12.5 }} onClick={() => setOpen(false)}>Hide steps</button></>}</p>
      </>}

      <div style={{ borderTop: "1px solid var(--line)", paddingTop: 14, display: "flex", justifyContent: "space-between", gap: 12, flexWrap: "wrap", alignItems: "center" }}>
        {meta.sendVia ? <>
          <span style={{ fontSize: 14 }}><b style={{ fontWeight: 600 }}>Sending from {meta.email} is on.</b> <span className="muted">Replies and automatic emails go out from your Gmail, in the guest&apos;s thread.</span></span>
          <button type="button" className="auth-link" style={{ fontSize: 13 }} onClick={() => api("dropSend").then(() => location.reload())}>Turn off</button>
        </> : <>
          <span style={{ fontSize: 14, flex: "1 1 320px" }}><b style={{ fontWeight: 600 }}>Replies open in Gmail</b> <span className="muted">with the text ready, so they always come from {meta.email}.{canSend ? " For one-click sending and automatic replies, let us send (we can't read your mail)." : ""}</span></span>
          {canSend && <button type="button" className="btn btn-o btn-sm" disabled={busy} onClick={allowSend}>{busy ? "Opening Google…" : "Allow sending"}</button>}
        </>}
      </div>
    </section>
  );
}

const ADMIN_STEPS = {
  forward: {
    q: "Using Google Workspace and can't add a forwarding address?",
    why: "Some Workspace accounts block forwarding until the admin allows it. If you are the admin, it takes about a minute:",
    steps: [
      <>Go to <a href="https://admin.google.com/ac/apps/gmail/enduseraccess" target="_blank" rel="noopener noreferrer">admin.google.com</a> and sign in with the admin account.</>,
      <>Open <b>Apps → Google Workspace → Gmail → End User Access</b>.</>,
      <>Under <b>Automatic forwarding</b>, tick <b>Allow users to automatically forward incoming email to another address</b> and click <b>Save</b>.</>,
      <>Wait a few minutes (Google says up to 24 hours), then go back to step 1 above.</>,
    ],
    msg: "Hi, could you allow automatic email forwarding for our reservations mailbox? Google Admin console (admin.google.com) → Apps → Google Workspace → Gmail → End User Access → Automatic forwarding → tick \"Allow users to automatically forward incoming email to another address\" → Save. We need it for our booking enquiry tool. Thanks!",
  },
  apppw: {
    q: "Google Workspace: app passwords page says the setting isn't available?",
    why: "Your admin needs to allow two things first. If you are the admin:",
    steps: [
      <>Go to <a href="https://admin.google.com/ac/security/2sv" target="_blank" rel="noopener noreferrer">admin.google.com → Security → Authentication → 2-Step Verification</a>, tick <b>Allow users to turn on 2-Step Verification</b>, click <b>Save</b>.</>,
      <>Go to <a href="https://admin.google.com/ac/apps/gmail/enduseraccess" target="_blank" rel="noopener noreferrer">Apps → Google Workspace → Gmail → End User Access</a>, set <b>POP and IMAP access</b> to <b>Enable IMAP access for all mail clients</b>, click <b>Save</b>.</>,
      <>Sign in as the reservations mailbox, turn on 2-Step Verification at <a href="https://myaccount.google.com/signinoptions/twosv" target="_blank" rel="noopener noreferrer">myaccount.google.com</a>, then create the app password.</>,
    ],
    msg: "Hi, could you allow 2-Step Verification and IMAP for our reservations mailbox? Google Admin console (admin.google.com): 1) Security → Authentication → 2-Step Verification → tick \"Allow users to turn on 2-Step Verification\" → Save. 2) Apps → Google Workspace → Gmail → End User Access → POP and IMAP access → \"Enable IMAP access for all mail clients\" → Save. Thanks!",
  },
};

/** Workspace admin steps, inline, with a ready message for when someone else is the admin. */
function AdminHelp({ kind }: { kind: keyof typeof ADMIN_STEPS }) {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const d = ADMIN_STEPS[kind];
  return (
    <div style={{ border: "1px solid var(--line)", borderRadius: 12, background: "#fff", fontSize: 13, lineHeight: 1.55 }}>
      <button type="button" onClick={() => setOpen(!open)} aria-expanded={open}
        style={{ all: "unset", cursor: "pointer", display: "flex", justifyContent: "space-between", gap: 10, width: "100%", boxSizing: "border-box", padding: "10px 12px", color: "var(--ink)", fontWeight: 500 }}>
        <span>{d.q}</span><span aria-hidden style={{ transition: "transform .2s", transform: open ? "rotate(45deg)" : "none" }}>+</span>
      </button>
      {open && <div style={{ padding: "0 12px 12px", display: "flex", flexDirection: "column", gap: 8, color: "var(--ink)" }}>
        <span className="muted">{d.why}</span>
        <ol style={{ margin: 0, paddingLeft: 20, display: "grid", gap: 6 }}>{d.steps.map((x, i) => <li key={i}>{x}</li>)}</ol>
        <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap", marginTop: 4 }}>
          <span className="muted">Someone else manages your Google account?</span>
          <button type="button" className="btn btn-o btn-sm" onClick={() => { navigator.clipboard?.writeText(d.msg); setCopied(true); setTimeout(() => setCopied(false), 1800); }}>{copied ? "Copied" : "Copy a message for your admin"}</button>
        </div>
      </div>}
    </div>
  );
}

function Disconnect({ email, api }: { email: string; api: (a: string) => Promise<unknown> }) {
  const [sure, setSure] = useState(false);
  return (
    <div style={{ display: "flex", gap: 10, alignItems: "center", justifyContent: "center", fontSize: 13, marginTop: 20 }} className="muted">
      {!sure ? <button className="auth-link" style={{ fontSize: 13 }} onClick={() => setSure(true)}>Disconnect {email}</button>
        : <>Disconnect and forget the password? <button className="auth-link" style={{ fontSize: 13 }} onClick={() => api("disconnect").then(() => location.reload())}>Yes, disconnect</button><button className="auth-link" style={{ fontSize: 13 }} onClick={() => setSure(false)}>Cancel</button></>}
    </div>
  );
}

function Automations({ a, lastRun, profile, defaultTo, api, can }: { a: Automation; lastRun?: number; profile: NonNullable<ReturnType<typeof useProfile>["profile"]>; defaultTo: string; api: (x: string, e?: object) => Promise<unknown>; can: Access }) {
  const [v, setV] = useState<Automation>({ briefing: false, monthlyReport: false, briefingTo: defaultTo, briefingHour: 8, autoAck: false, ackMode: "ack", ackWithin: "as soon as possible", autoFollowUp: false, followUpDays: 3, ...a });
  const [state, setState] = useState<{ t: string; bad?: boolean } | null>(null);
  const [preview, setPreview] = useState<"" | "ack" | "follow">("");
  const set = (p: Partial<Automation>) => setV((x) => ({ ...x, ...p }));
  const save = async () => {
    setState(null);
    try { await api("automation", { automation: { ...v, timezone: Intl.DateTimeFormat().resolvedOptions().timeZone } }); setState({ t: "Saved. Automations run every hour." }); }
    catch (e) { setState({ t: (e as Error).message, bad: true }); }
  };
  const sample: Lead = { id: "x", guestEmail: "", guestName: "Sarah Miles", type: "wedding", subject: "Wedding enquiry", firstAt: 0, lastInAt: 0, lastOutAt: null, state: "needs-reply", stage: "new", quoted: false, rooms: 15, nights: 2, guests: null, arrival: "2027-06-12", departure: "2027-06-14", datesText: "", budget: null, value: null, priority: "high", snippet: "Hi, we're planning our wedding for 15 rooms, June 12-14. Is there parking for guests, and can we bring our dog?", lastInMessageId: null, references: [], messages: 1, updatedAt: 0 };
  const hotel = { name: profile.name, signer: profile.signer, signerRole: profile.signerRole, voice: profile.voice };
  const row = (on: boolean, toggle: (b: boolean) => void, title: string, desc: string, extra?: React.ReactNode, allowed = true) => (
    <div style={{ display: "flex", gap: 14, alignItems: "flex-start", padding: "16px 0", borderTop: "1px solid #f0eee8", opacity: allowed ? 1 : 0.6 }}>
      <button type="button" role="switch" aria-checked={on && allowed} aria-label={title} disabled={!allowed} onClick={() => toggle(!on)} style={{ flex: "none", width: 46, height: 28, borderRadius: 20, border: 0, background: on ? "var(--forest)" : "#d9d5ca", position: "relative", cursor: "pointer", transition: "background .2s" }}>
        <span style={{ position: "absolute", top: 3, left: on ? 21 : 3, width: 22, height: 22, borderRadius: "50%", background: "#fff", transition: "left .2s" }} />
      </button>
      <div style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", gap: 6 }}>
        <b style={{ fontWeight: 500 }}>{title}{!allowed && <a href="/billing" className="pill" style={{ marginLeft: 8, background: "var(--lav)", color: "var(--iris)", fontSize: 11, textDecoration: "none" }}>Pro</a>}</b>
        <span className="muted" style={{ fontSize: 14, lineHeight: 1.45 }}>{desc}</span>
        {extra}
      </div>
    </div>
  );
  return (
    <section className="card" style={{ padding: 24 }} id="automations">
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 12, flexWrap: "wrap" }}>
        <h2 style={{ fontSize: 22 }}>Automations</h2>
        <span className="muted" style={{ fontSize: 13 }}>{lastRun ? `Last run ${new Date(lastRun).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}` : "Runs every hour once switched on"}</span>
      </div>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center", padding: "14px 0 4px" }}>
        <span style={{ fontSize: 14, fontWeight: 500 }}>Owner emails go to</span>
        <input className="input" type="email" value={v.briefingTo || ""} onChange={(e) => set({ briefingTo: e.target.value })} placeholder="owner@yourhotel.com" style={{ maxWidth: 280, minHeight: 40 }} aria-label="Owner email address" />
        <select className="input" value={v.briefingHour} onChange={(e) => set({ briefingHour: Number(e.target.value) })} style={{ width: "auto", minHeight: 40 }} aria-label="Time">{[6, 7, 8, 9, 10].map((h) => <option key={h} value={h}>at {h}:00 am</option>)}</select>
      </div>
      {row(!!v.briefing, (b) => set({ briefing: b }), "Morning briefing", "An email each morning with the guests still waiting. Only on days someone is.", undefined, can.briefing)}
      {row(!!v.monthlyReport, (b) => set({ monthlyReport: b }), "Monthly results", "On the 1st: last month's enquiries, bookings, reply time and lost reasons.", undefined, can.monthly)}
      {row(!!v.autoAck, (b) => set({ autoAck: b }), "Instant reply to new enquiries", "New guests get a reply from your address within the hour. It never promises a room. You still answer them yourself.",
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
          {v.autoAck && <select className="input" value={v.ackMode} onChange={(e) => set({ ackMode: e.target.value as "ack" | "answer" })} style={{ width: "auto", minHeight: 40 }} aria-label="What to send">
            <option value="answer">Answer their questions from my saved answers</option>
            <option value="ack">Just say we received it</option>
          </select>}
          {v.autoAck && <><span className="muted" style={{ fontSize: 13 }}>We&apos;ll reply</span><select className="input" value={v.ackWithin} onChange={(e) => set({ ackWithin: e.target.value })} style={{ width: "auto", minHeight: 40 }}>{["as soon as possible", "within a few hours", "within one business day", "by tomorrow morning"].map((x) => <option key={x}>{x}</option>)}</select></>}
          <button type="button" className="auth-link" style={{ fontSize: 13 }} onClick={() => setPreview(preview === "ack" ? "" : "ack")}>{preview === "ack" ? "Hide example" : "See an example"}</button>
        </div>, can.autoReplies)}
      {preview === "ack" && <pre style={{ whiteSpace: "pre-wrap", font: "14px/1.5 var(--sans)", background: "#faf9f5", borderRadius: 12, padding: 14, margin: "0 0 8px 60px" }}>{v.ackMode === "answer" ? autoAnswer(sample, { ...hotel, bookingUrl: profile.bookingUrl, kb: profile.kb }, v.ackWithin) : ackText(sample, hotel, v.ackWithin)}</pre>}
      {v.autoAck && v.ackMode === "answer" && !profile.kb?.rooms && !profile.kb?.parking && !profile.kb?.checkIn && !profile.kb?.pets && <p className="notice" style={{ margin: "0 0 8px 60px" }}>Add your answers in <a href="/settings#answers" style={{ color: "inherit", fontWeight: 600 }}>Hotel profile → Answers for guest emails</a>. Until then, guests get the short &quot;we received it&quot; note.</p>}
      {row(!!v.autoFollowUp, (b) => set({ autoFollowUp: b }), "Follow up quiet quotes", "One friendly nudge when a guest goes quiet after your quote. Once per guest, never after Confirmed or Lost.",
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
          {v.autoFollowUp && <><span className="muted" style={{ fontSize: 13 }}>After</span><select className="input" value={v.followUpDays} onChange={(e) => set({ followUpDays: Number(e.target.value) })} style={{ width: "auto", minHeight: 40 }}>{[2, 3, 4, 5, 7].map((d) => <option key={d} value={d}>{d} days</option>)}</select></>}
          <button type="button" className="auth-link" style={{ fontSize: 13 }} onClick={() => setPreview(preview === "follow" ? "" : "follow")}>{preview === "follow" ? "Hide example" : "See an example"}</button>
        </div>, can.autoReplies)}
      {preview === "follow" && <pre style={{ whiteSpace: "pre-wrap", font: "14px/1.5 var(--sans)", background: "#faf9f5", borderRadius: 12, padding: 14, margin: "0 0 8px 60px" }}>{draftFollowUp(sample, hotel).body}</pre>}
      <div style={{ display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap", paddingTop: 12, borderTop: "1px solid #f0eee8" }}>
        <button className="btn" onClick={save}>Save automations</button>
        {state && <span className={state.bad ? "error" : "notice"} role="status">{state.t}</span>}
      </div>
    </section>
  );
}
