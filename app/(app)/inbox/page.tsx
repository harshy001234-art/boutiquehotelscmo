"use client";
import { acked, needsReply, isWaiting } from "@/lib/inbox/waiting";
import { Button } from "@/components/ui/Button";
import { PageHeader } from "@/components/PageHeader";
import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useAuth } from "@/lib/auth";
import { useHotelDoc } from "@/lib/db";
import { useProfile } from "@/lib/profile";
import { useGuests, useLeads, useStays } from "@/lib/store";
import { stayFromLead } from "@/lib/journey";
import { LOST_REASONS, STAGES, TYPE_LABEL, type Lead, type Stage } from "@/lib/inbox/analyze";
import { Results } from "@/components/inbox/Results";
import { Notice } from "@/components/Notice";
import { effectivePlan, useBilling } from "@/lib/useBilling";
import { inSetupFocus, leaveSetupFocus } from "@/lib/setupFocus";
import { accessFor, type Access } from "@/lib/plan";
import { ackText, autoAnswer, draftFollowUp, draftReply } from "@/lib/inbox/draft";
import { aiSupported, polishReply } from "@/lib/inbox/localAI";
import { INTENT_LABEL, MISSING_LABEL, type Intent } from "@/lib/inbox/understand";
import { fmtMoney, fromPrice, roomList } from "@/lib/rooms";

type Automation = { briefing?: boolean; monthlyReport?: boolean; briefingTo?: string; briefingHour?: number; timezone?: string; autoAck?: boolean; ackMode?: "ack" | "answer"; ackWithin?: string; autoFollowUp?: boolean; followUpDays?: number };
type Meta = { email: string; imapHost: string; connectedAt: number; lastScanAt?: number; lastScanDays?: number; scanned?: number; found?: number; error?: string; automation?: Automation; lastAutoAt?: number; forwardTo?: string; sendVia?: "google" | "ms" | null; lastInboundAt?: number; forwardConfirm?: { code?: string; link?: string; at: number } };
type Box = { email: string; direct: boolean };

const PROVIDERS = [
  { id: "imap.gmail.com", label: "Gmail or Google Workspace" },
  { id: "outlook", label: "Outlook or Microsoft 365" },
];

const money = (n: number) => `$${Math.round(n).toLocaleString("en-US")}`;
const ago = (t: number) => {
  const m = (Date.now() - t) / 6e4, h = m / 60;
  if (m < 1) return "less than a minute";
  if (m < 60) return `${Math.round(m)} minute${Math.round(m) === 1 ? "" : "s"}`;
  if (h < 48) return `${Math.round(h)} hour${Math.round(h) === 1 ? "" : "s"}`;
  return `${Math.round(h / 24)} days`;
};
const shortDate = (iso: string | null) => (iso ? new Date(iso + "T12:00:00").toLocaleDateString("en-US", { month: "short", day: "numeric" }) : "");
const typeTint: Record<Lead["type"], string> = { wedding: "#fbe3ef", corporate: "#e3ecfb", group: "#efe6fb", booking: "var(--mint)", cancellation: "#fbe9ec", general: "#f0eee8" };

export default function InboxPage() {
  const { user, getToken } = useAuth();
  const { profile, save: saveProfile } = useProfile(user?.uid);
  const [allLeads, saveLeads, leadsState] = useLeads(user?.uid);
  const { value: meta, ready: metaReady } = useHotelDoc<Meta>(user?.uid, { sub: ["meta", "inbox"], localName: "inbox" });
  const connected = !!meta?.email && meta.imapHost !== "forward";
  const visible = useMemo(() => allLeads.filter((l) => !l.ignored && (connected || l.source === "stays")), [allLeads, connected]);
  // Emails the AI read as not from a guest (vendors, newsletters that slipped through) stay out of counts and lists.
  const leads = useMemo(() => visible.filter((l) => l.intent !== "not_guest"), [visible]);
  const notGuests = useMemo(() => visible.filter((l) => l.intent === "not_guest"), [visible]);
  const { billing } = useBilling();
  const plan = effectivePlan(billing);
  const can = accessFor(plan);
  const [showConnect, setShowConnect] = useState(false);
  // Came here from setup: once the inbox is connected, go back to setup.
  const hadInbox = useRef<boolean | null>(null);
  const [startQ] = useState(() => (typeof window === "undefined" ? "" : window.location.search));
  useEffect(() => {
    if (!metaReady) return;
    if (hadInbox.current === null) { hadInbox.current = !!meta?.email && !/[?&](ms|g)=connected/.test(startQ); if (hadInbox.current) return; }
    if (meta?.email && inSetupFocus()) { const t = setTimeout(() => { leaveSetupFocus(); window.location.assign("/welcome"); }, 1600); return () => clearTimeout(t); }
  }, [metaReady, meta?.email, startQ]);
  const [busy, setBusy] = useState("");
  const [msg, setMsg] = useState<{ t: string; bad?: boolean } | null>(null);
  const [tab, setTab] = useState<"todo" | "pipeline" | "all" | "results">("todo");
  const [open, setOpen] = useState<string | null>(null);
  const [autoOpen, setAutoOpen] = useState(false);
  const [q, setQ] = useState("");
  const [showNG, setShowNG] = useState(false);
  const [toast, setToast] = useState<{ t: string; undo?: () => void } | null>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  useEffect(() => { if (!toast) return; const t = setTimeout(() => setToast(null), 6000); return () => clearTimeout(t); }, [toast]);
  useEffect(() => { if (!msg || msg.bad) return; const t = setTimeout(() => setMsg(null), 8000); return () => clearTimeout(t); }, [msg]);
  // Keyboard: / search, j and k move between enquiries, Enter opens, Esc closes.
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const t = e.target as HTMLElement;
      if (t?.closest?.("input,textarea,select,[contenteditable=true]")) { if (e.key === "Escape" && t === searchRef.current) { setQ(""); t.blur(); } return; }
      if (e.key === "/") { e.preventDefault(); searchRef.current?.focus(); return; }
      if (e.key === "Escape" && open) { setOpen(null); return; }
      if (e.key !== "j" && e.key !== "k") return;
      const heads = [...(listRef.current?.querySelectorAll<HTMLButtonElement>(".ib-head") || [])];
      if (!heads.length) return;
      const i = heads.indexOf(document.activeElement as HTMLButtonElement);
      const n = e.key === "j" ? Math.min(heads.length - 1, i + 1) : Math.max(0, i < 0 ? 0 : i - 1);
      e.preventDefault(); heads[n].focus(); heads[n].scrollIntoView({ block: "nearest", behavior: "smooth" });
    };
    window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k);
  }, [open]);

  const api = async (action: string, extra: object = {}) => {
    const r = await fetch("/api/inbox", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action, idToken: await getToken(), ...extra }) });
    const d = (await r.json().catch(() => ({}))) as { error?: string; found?: number; scanned?: number };
    if (!r.ok) throw new Error(d.error || "Something went wrong.");
    return d;
  };
  const rate = profile?.avgRate || 0;
  const scan = async (days = meta?.lastScanDays || 30, quiet = false) => {
    setBusy("scan"); if (!quiet) setMsg(null);
    try { const d = await api("scan", { days, rate }); if (!quiet) setMsg({ t: `Checked ${d.scanned} emails from the last ${days} days. Your enquiries are up to date.` }); }
    catch (e) { setMsg({ t: (e as Error).message, bad: true }); setBusy(""); return false; }
    setBusy("");
    return true;
  };

  // A guest who wrote last always needs attention, even a booked one asking a question.
  const todo = useMemo(() => leads.filter((l) => needsReply(l) || l.state === "cancellation" || (l.state === "follow-up" && l.stage !== "confirmed" && l.stage !== "lost")), [leads]);
  const sorted = useMemo(() => {
    const rank = { "needs-reply": 0, "follow-up": 1, cancellation: 2, replied: 3 } as const, pri = { high: 0, medium: 1, low: 2 } as const;
    const r = (l: Lead) => (acked(l) ? rank.replied : rank[l.state]);
    return [...leads].sort((a, b) => r(a) - r(b) || pri[a.priority] - pri[b.priority] || b.lastInAt - a.lastInAt);
  }, [leads]);
  const stats = useMemo(() => {
    const open = (l: Lead) => l.stage !== "confirmed" && l.stage !== "lost";
    // Booked guests with a question still count as unanswered, but their money isn't "waiting": it's already booked.
    const unanswered = leads.filter(needsReply);
    const follow = leads.filter((l) => l.state === "follow-up" && open(l));
    const waiting = [...unanswered.filter(open), ...follow].reduce((s, l) => s + (l.value || 0), 0);
    const high = leads.filter((l) => l.priority === "high" && open(l) && isWaiting(l));
    const confirmed = leads.filter((l) => l.stage === "confirmed").reduce((s, l) => s + (l.value || 0), 0);
    return { unanswered: unanswered.length, follow: follow.length, waiting, high: high.length, confirmed };
  }, [leads]);

  useEffect(() => { const q0 = new URLSearchParams(window.location.search); if (q0.get("ms") === "connected") { setMsg({ t: "Outlook connected. Reading your recent emails…" }); window.history.replaceState(null, "", "/inbox"); } }, []);
  // Refresh quietly when the last check is more than 30 minutes old.
  const auto = useRef(false);
  useEffect(() => {
    if (auto.current || !metaReady || !meta?.email || busy) return;
    auto.current = true;
    if (!meta.lastScanAt || Date.now() - meta.lastScanAt > 100_000) scan(meta.lastScanDays && meta.lastScanDays <= 30 ? meta.lastScanDays : 30, true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [metaReady, meta?.email]);

  // Keep checking while the page is open: new enquiries appear on their own, no Refresh needed.
  const scanRef = useRef(scan); scanRef.current = scan;
  const busyRef = useRef(busy); busyRef.current = busy;
  const lastRef = useRef(meta?.lastScanAt || 0); lastRef.current = meta?.lastScanAt || lastRef.current;
  useEffect(() => {
    if (!meta?.email || meta.imapHost === "forward") return;
    const tick = () => { if (document.visibilityState === "visible" && !busyRef.current && Date.now() - lastRef.current > 100_000) scanRef.current(30, true); };
    const t = setInterval(tick, 120_000);
    const onFocus = () => { if (Date.now() - lastRef.current > 100_000) tick(); };
    window.addEventListener("focus", onFocus); document.addEventListener("visibilitychange", onFocus);
    return () => { clearInterval(t); window.removeEventListener("focus", onFocus); document.removeEventListener("visibilitychange", onFocus); };
  }, [meta?.email, meta?.imapHost]);

  const [stays, saveStays] = useStays(user?.uid);
  const [guests, saveGuests] = useGuests(user?.uid);
  const allLeadsRef = useRef(allLeads); allLeadsRef.current = allLeads;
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

  // Quick actions can be taken back for a few seconds.
  const undoable = (l: Lead, patch: Partial<Lead>, text: string) => {
    const before = { ...l };
    update(l.id, patch);
    if (patch.ignored || patch.state === "replied") setOpen(null);
    setToast({ t: text, undo: () => saveLeads(allLeadsRef.current.map((x) => (x.id === before.id ? before : x))) });
  };

  if (!profile || !metaReady || !leadsState.ready) return (
    <div className="ib" aria-busy="true">
      <div className="hp-skh"><span className="ov-sk" style={{ width: 60, height: 12 }} /><span className="ov-sk" style={{ width: 280, height: 36 }} /><span className="ov-sk" style={{ width: 320, height: 16 }} /></div>
      <span className="ov-sk" style={{ height: 112, borderRadius: 16 }} />
      {[0, 1, 2].map((i) => <span key={i} className="ov-sk" style={{ height: 84, borderRadius: 16 }} />)}
    </div>
  );
  if (!connected && (!leads.length || showConnect)) return (
    <div>
      {leads.length > 0 && <button type="button" className="btn btn-o btn-sm" onClick={() => setShowConnect(false)}>Back to guest enquiries</button>}
      <Connect api={api} profileRate={rate} onRate={(n) => saveProfile({ ...profile, avgRate: n })} onConnected={(days) => { setShowConnect(false); void scan(days); }} />
    </div>
  );

  const box: Box = { email: meta?.email || "", direct: connected };
  const needle = q.trim().toLowerCase();
  const hit = (l: Lead) => !needle || [l.guestName, l.guestEmail, l.subject, l.snippet].some((x) => (x || "").toLowerCase().includes(needle));
  const base = tab === "todo" ? sorted.filter((l) => todo.includes(l)) : [...sorted, ...(showNG ? notGuests : [])];
  const list = base.filter(hit);
  const cur = profile.kb?.currency || "USD";
  const priced = fromPrice(profile.kb) > 0;
  const hasRooms = roomList(profile.kb).length > 0;
  const autoOn = !!(meta?.automation?.autoAck || meta?.automation?.autoFollowUp || meta?.automation?.briefing);
  return (
    <div className="ib">
      <PageHeader kicker="Inbox" title="Guest enquiries"
        status={connected && meta ? <span className="ib-status"><span className={busy === "scan" ? "ib-dot on" : "ib-dot"} />{meta.email} · {busy === "scan" ? "checking for new emails…" : meta.lastScanAt ? `updated ${ago(meta.lastScanAt)} ago` : "not checked yet"}</span> : <span className="ib-status">From your hotel page</span>}
        actions={connected && meta ? <>
          <button type="button" className="ib-icon" onClick={() => scan(meta.lastScanDays && meta.lastScanDays <= 30 ? meta.lastScanDays : 30)} disabled={!!busy} aria-label="Check for new emails" data-tip="New emails appear on their own. Check now">
            <svg className={busy === "scan" ? "spin" : undefined} width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M20 12a8 8 0 1 1-2.3-5.7M20 4v4h-4" /></svg>
          </button>
          <button type="button" className="btn btn-o btn-sm" onClick={() => setAutoOpen(true)}><span className={autoOn ? "ib-on on" : "ib-on"} aria-hidden />Automations</button>
        </> : <button type="button" className="btn btn-o btn-sm" onClick={() => setShowConnect(true)}>Connect a mailbox</button>} />
      {plan === "expired" && <Notice tone="danger" action={{ href: "/billing", label: "Choose a plan" }}>Your trial has ended. New enquiries are still found.</Notice>}
      {busy === "scan" && !meta?.lastScanAt && <p className="notice">Reading your recent emails. The first check can take a minute.</p>}
      {msg && <p className={msg.bad ? "error" : "notice"} role="status">{msg.t}</p>}
      {connected && meta?.error && !msg && <p className="error">{meta.error}</p>}

      <section className="ov-card ov-kpis ib-kpis" style={{ gridTemplateColumns: "repeat(4, minmax(0, 1fr))" }} aria-label="What's waiting">
        {([
          priced
            ? { k: "value", label: "Value waiting", n: fmtMoney(stats.waiting, cur), foot: "From your room prices", d: "M12 3v18M17 7.5c0-1.9-2.2-3.5-5-3.5S7 5.6 7 7.5 9.2 11 12 11s5 1.6 5 3.5-2.2 3.5-5 3.5-5-1.6-5-3.5", go: "todo" as const }
            : { k: "open", label: "Open enquiries", n: String(leads.filter((l) => l.stage !== "confirmed" && l.stage !== "lost").length), foot: "Not booked or lost yet", d: "M3 13h5l1.5 3h5L16 13h5M5 5h14l2 8v6H3v-6z", go: "all" as const },
          { k: "reply", label: "Need a reply", n: String(stats.unanswered), foot: "Guest wrote last", d: "M4 5h16v11H8l-4 4z", go: "todo" as const, hot: stats.unanswered > 0 },
          { k: "quiet", label: "Quotes gone quiet", n: String(stats.follow), foot: "No answer to your price", d: "M12 8v5l3 2M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z", go: "todo" as const },
          { k: "high", label: "High priority", n: String(stats.high), foot: "Groups, weddings, long waits", d: "M12 3l9 16H3zM12 10v4M12 17h.01", go: "todo" as const },
        ]).map((x) => (
          <button key={x.k} type="button" className={"hot" in x && x.hot ? "ov-kpi ib-kpi hot" : "ov-kpi ib-kpi"} onClick={() => setTab(x.go)} aria-label={`${x.label}: ${x.n}. Show them`}>
            <span className="ov-kpi-h"><span className="ib-ki" aria-hidden><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round"><path d={x.d} /></svg></span>{x.label}<span className="ib-go" aria-hidden>→</span></span>
            <span className="ov-kpi-v"><span className="ov-num">{x.n}</span></span>
            <span className="ov-kpi-f">{x.foot}</span>
          </button>
        ))}
      </section>
      {!hasRooms && <Notice tone="info" action={{ href: "/settings#rooms", label: "Add rooms" }}>Add your rooms so replies can suggest them.</Notice>}

      <div className="evx-bar">
        <div className="ev-filters evx-kinds" role="tablist" aria-label="View">
          {([["todo", "To reply", todo.length], ["pipeline", "Pipeline", null], ["all", "All", leads.length], ["results", "Results", null]] as const).map(([id, label, n]) => (
            <button key={id} type="button" role="tab" className="ev-filter" aria-selected={tab === id} aria-pressed={tab === id} onClick={() => setTab(id)}>{label}{n != null && <em>{n}</em>}</button>
          ))}
        </div>
        {(tab === "todo" || tab === "all") && leads.length > 0 && (
          <label className="evx-search">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" aria-hidden><circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" /></svg>
            <span className="sr-only">Search enquiries</span>
            <input ref={searchRef} type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search enquiries" autoComplete="off" />
            {q ? <button type="button" className="evx-clear" onClick={() => { setQ(""); searchRef.current?.focus(); }} aria-label="Clear search">×</button> : <kbd aria-hidden>/</kbd>}
          </label>
        )}
      </div>
      {tab === "all" && notGuests.length > 0 && (
        <div className="ib-ng"><span><b>{notGuests.length}</b> email{notGuests.length === 1 ? "" : "s"} didn&apos;t look like {notGuests.length === 1 ? "it was" : "they were"} from a guest, so {notGuests.length === 1 ? "it's" : "they're"} not counted.</span><button type="button" className="ov-ghost" onClick={() => setShowNG((v) => !v)} aria-expanded={showNG}>{showNG ? "Hide" : "Review"}</button></div>
      )}

      {!leads.length ? (
        <div className="card ib-empty">
          <b>{meta?.lastScanAt ? "No booking enquiries yet" : "Checking your inbox…"}</b>
          <span>Guest emails about rooms, dates, weddings and groups show up here on their own. Newsletters and booking-site notices are skipped.</span>
        </div>
      ) : tab === "results" ? (
        <Results leads={leads} cur={cur} priced={priced} />
      ) : tab === "pipeline" ? (
        <Pipeline leads={leads} cur={cur} onStage={(id, stage) => update(id, { stage, stageByHand: true, stageAt: Date.now(), ...(stage === "confirmed" || stage === "lost" ? { state: "replied" } : {}) })} onOpen={(id) => { setOpen(id); setTab("all"); }} />
      ) : (
        <div className="ib-list" ref={listRef}>
          {list.length ? list.map((l) => {
            const locked = sorted.indexOf(l) >= can.inboxVisible;
            return locked ? <LockedCard key={l.id} l={l} cur={cur} /> : (
              <LeadCard key={l.id} l={l} open={open === l.id} onToggle={() => setOpen(open === l.id ? null : l.id)} profile={profile} api={api} can={can} box={box}
                onUpdate={(p) => update(l.id, p)} onQuick={(p, t) => undoable(l, p, t)} />
            );
          }) : needle ? (
            <div className="card ib-empty"><b>No enquiries match “{q.trim()}”</b><span>Try a guest&apos;s name, their email or a word from the subject.</span><button type="button" className="btn btn-o btn-sm" onClick={() => setQ("")}>Clear search</button></div>
          ) : (
            <div className="card ib-empty"><span className="ib-done" aria-hidden>✓</span><b>All caught up</b><span>No guest is waiting on you. New enquiries appear here on their own.</span>{leads.length > 0 && <button type="button" className="btn btn-o btn-sm" onClick={() => setTab("all")}>{leads.length === 1 ? "See your enquiry" : `See all ${leads.length} enquiries`}</button>}</div>
          )}
        </div>
      )}

      {connected && autoOpen && meta && <Automations a={meta.automation || {}} lastRun={meta.lastAutoAt} profile={profile} defaultTo={profile.replyEmail || user?.email || ""} api={api} can={can}
        email={meta.email} onClose={() => setAutoOpen(false)} onLookBack={() => { setAutoOpen(false); scan(90); }} />}
      {toast && <div className="hd-toast" role="status" aria-live="polite"><span>{toast.t}</span>{toast.undo && <button type="button" onClick={() => { toast.undo?.(); setToast(null); }}>Undo</button>}<button type="button" className="hd-toast-x" onClick={() => setToast(null)} aria-label="Dismiss">×</button></div>}
    </div>
  );
}

function LockedCard({ l, cur }: { l: Lead; cur: string }) {
  return (
    <a href="/billing" className="card" style={{ padding: "18px 20px", display: "flex", gap: 14, alignItems: "center", textDecoration: "none", borderLeft: "4px solid transparent" }}>
      <span style={{ width: 40, height: 40, borderRadius: "50%", background: "#f0eee8", flex: "none" }} />
      <span style={{ flex: 1, display: "flex", flexDirection: "column", gap: 4, filter: "blur(5px)", userSelect: "none" }} aria-hidden="true">
        <b style={{ fontWeight: 500 }}>Guest enquiry</b><span className="muted" style={{ fontSize: 14 }}>{TYPE_LABEL[l.type]} · {l.rooms || 1} room · {l.nights || 2} nights</span>
      </span>
      <span style={{ textAlign: "right" }}>{l.value ? <b className="ov-num" style={{ fontWeight: 500, fontSize: 18 }}>{fmtMoney(l.value, cur)}</b> : null}<span className="pill" style={{ display: "block", marginTop: 4, background: "var(--lav)", color: "var(--iris)", fontSize: 12 }}>Upgrade to open</span></span>
    </a>
  );
}

function LeadCard({ l, open, onToggle, profile, api, onUpdate, onQuick, can, box }: {
  l: Lead; open: boolean; onToggle: () => void; profile: NonNullable<ReturnType<typeof useProfile>["profile"]>;
  api: (a: string, e?: object) => Promise<unknown>; onUpdate: (p: Partial<Lead>) => void; onQuick: (p: Partial<Lead>, text: string) => void; can: Access; box: Box;
}) {
  const ref = useRef<HTMLElement>(null);
  // Bring an opened enquiry to the top so the reply is in view.
  useEffect(() => { if (open) requestAnimationFrame(() => ref.current?.scrollIntoView({ behavior: "smooth", block: "start" })); }, [open]);
  const status = l.awaitingBooking && l.stage !== "confirmed" && l.state !== "needs-reply" ? { t: "Accepted · waiting for booking and payment", c: "#6b4fb0" }
    : l.state === "needs-reply" && l.stage === "confirmed" ? { t: `Booked guest asked something ${ago(l.lastInAt)} ago`, c: "#2a8a7f" }
    : acked(l) ? null
    : l.state === "needs-reply" ? { t: `No reply for ${ago(l.lastInAt)}`, c: l.priority === "high" ? "#b4232f" : "#2c4357" }
    : l.state === "follow-up" ? { t: `Quote sent ${ago(l.lastOutAt || l.lastInAt)} ago, no answer`, c: "#2c4357" }
    : l.state === "cancellation" ? { t: "Cancellation request", c: "#b4232f" } : { t: "Replied", c: "var(--lichen)" };
  const facts = [l.rooms && `${l.rooms} room${l.rooms === 1 ? "" : "s"}`, l.nights && `${l.nights} night${l.nights === 1 ? "" : "s"}`, l.guests && `${l.guests} guests`,
    l.arrival && `${shortDate(l.arrival)}${l.departure ? ` – ${shortDate(l.departure)}` : ""}`].filter(Boolean) as string[];
  const hot = l.priority === "high" && l.state !== "replied" && !acked(l);
  return (
    <article ref={ref} className={`card ib-card${hot ? " hot" : ""}${open ? " open" : ""}${l.intent === "not_guest" ? " ng" : ""}`}>
      <button type="button" onClick={onToggle} aria-expanded={open} className="ib-head">
        <span className="ib-av" aria-hidden>{l.guestName.charAt(0).toUpperCase()}</span>
        <span className="ib-main">
          <span className="ib-top"><b>{l.guestName}</b><span className="ib-tag">{l.intent ? INTENT_LABEL[l.intent as Intent] || TYPE_LABEL[l.type] : TYPE_LABEL[l.type]}</span>{hot && <span className="ib-tag hot">High priority</span>}</span>
          <span className="ib-subj" title={l.subject}>{l.subject}</span>
          <span className="ib-meta">{acked(l) && <span className="ib-ack" title={`Sent ${ago(l.ackSentAt || 0)} ago`}><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M20 6 9 17l-5-5" /></svg>Instant reply sent</span>}
            {status && <span style={{ color: status.c, fontWeight: 500 }}>{status.t}</span>}{facts.map((f, i) => <span key={f}>{i || status ? "· " : ""}{f}</span>)}{(l.missing || []).length > 0 && l.state !== "replied" && <span className="ib-miss">· Needs {(l.missing || []).map((m) => MISSING_LABEL[m]?.toLowerCase()).filter(Boolean).join(", ")}</span>}
            {l.followUpSentAt && <span className="ib-ok">· Follow-up sent</span>}</span>
        </span>
        <span className="ib-right">
          {l.value && fromPrice(profile.kb) > 0 ? <b className="ov-num">{fmtMoney(l.value, profile.kb?.currency)}</b> : null}
          <span className="ib-dim">{STAGES.find((s) => s.id === l.stage)?.label}</span>
        </span>
        <span className="ib-chev" aria-hidden>›</span>
      </button>
      {open && <Reply l={l} profile={profile} api={api} onUpdate={onUpdate} onQuick={onQuick} can={can} box={box} />}
    </article>
  );
}

/** Whether the server can write AI replies (GROQ_API_KEY is set). */
let aiFlag: Promise<boolean> | null = null;
function useAiOn() {
  const [on, setOn] = useState(false);
  useEffect(() => {
    aiFlag ||= fetch("/api/inbox", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action: "providers" }) }).then((r) => r.json()).then((d) => !!d.ai).catch(() => false);
    aiFlag.then(setOn);
  }, []);
  return on;
}

/** Copy with the confirmation on the button itself; falls back when the clipboard API is blocked. */
function CopyBtn({ text }: { text: string }) {
  const [done, setDone] = useState<"" | "ok" | "fail">("");
  useEffect(() => { if (!done) return; const t = setTimeout(() => setDone(""), 1800); return () => clearTimeout(t); }, [done]);
  const copy = async () => {
    try { await navigator.clipboard.writeText(text); setDone("ok"); return; } catch {}
    try {
      const ta = document.createElement("textarea"); ta.value = text; ta.setAttribute("readonly", ""); ta.style.position = "fixed"; ta.style.opacity = "0";
      document.body.appendChild(ta); ta.select(); const ok = document.execCommand("copy"); ta.remove(); setDone(ok ? "ok" : "fail");
    } catch { setDone("fail"); }
  };
  return <button type="button" aria-live="polite" onClick={copy} style={{ minWidth: 86 }}>{done === "ok" ? "✓ Copied" : done === "fail" ? "Couldn't copy" : "Copy"}</button>;
}

/** The guest's message with the words behind each detail highlighted. */
function marked(text: string, quotes: string[]) {
  const qs = quotes.map((q) => q.trim()).filter((q) => q.length > 1).sort((a, b) => b.length - a.length);
  if (!qs.length) return text;
  const esc = (x: string) => x.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const re = new RegExp(`(${qs.map(esc).join("|")})`, "gi");
  return text.split(re).map((part, i) => (i % 2 ? <mark key={i} className="rp-mark">{part}</mark> : part));
}

const properName = (n: string) => (n && n === n.toUpperCase() ? n.toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase()) : n);

const draftKey = (id: string) => `ib-draft-${id}`;
const readDraft = (id: string): { subject: string; body: string } | null => { try { const v = localStorage.getItem(draftKey(id)); return v ? JSON.parse(v) : null; } catch { return null; } };

function Reply({ l, profile, api, onUpdate, onQuick, can, box: mbox }: { l: Lead; profile: NonNullable<ReturnType<typeof useProfile>["profile"]>; api: (a: string, e?: object) => Promise<unknown>; onUpdate: (p: Partial<Lead>) => void; onQuick: (p: Partial<Lead>, text: string) => void; can: Access; box: Box }) {
  const hotel = { name: properName(profile.name), signer: profile.signer, signerRole: profile.signerRole, voice: profile.voice, bookingUrl: profile.bookingUrl, loves: profile.loves, kb: profile.kb };
  const make = (v: number) => (l.state === "follow-up" ? draftFollowUp(l, hotel) : draftReply(l, hotel, v));
  const [v, setV] = useState(0);
  // A reply you started is kept on this device until it's sent, even if you close the card.
  const saved0 = useRef(typeof window !== "undefined" ? readDraft(l.id) : null);
  const [body, setBody] = useState(() => saved0.current?.body ?? make(0).body);
  const [subject, setSubject] = useState(() => saved0.current?.subject ?? make(0).subject);
  const [kept, setKept] = useState(!!saved0.current);
  const [notesSaved, setNotesSaved] = useState(false);
  const notesRef = useRef(l.notes || "");
  // The guest's earlier messages, when the latest one doesn't hold every detail we read.
  const earlier = (() => { const t = (l.thread || "").trim(), sn = (l.snippet || "").trim(); if (!t || t.length <= sn.length + 20) return ""; const i = sn ? t.lastIndexOf(sn.slice(0, 40)) : -1; return (i > 0 ? t.slice(0, i) : t).trim(); })();
  const hiddenQuotes = Object.values(l.quotes || {}).some((q) => q && !(l.snippet || "").toLowerCase().includes(String(q).toLowerCase()));
  const [busy, setBusy] = useState("");
  const [note, setNote] = useState<{ t: string; bad?: boolean } | null>(null);
  const [ai, setAi] = useState<boolean | null>(null);
  const [prog, setProg] = useState<{ pct: number; text: string } | null>(null);
  const box = useRef<HTMLTextAreaElement>(null);
  const [cloud, setCloud] = useState(false);
  const edited = useRef(!!saved0.current);
  useEffect(() => {
    if (!edited.current) return;
    const t = setTimeout(() => { try { localStorage.setItem(draftKey(l.id), JSON.stringify({ subject, body })); setKept(true); } catch {} }, 500);
    return () => clearTimeout(t);
  }, [subject, body, l.id]);
  const discard = () => { try { localStorage.removeItem(draftKey(l.id)); } catch {} edited.current = false; setKept(false); const d = make(v); setBody(d.body); setSubject(d.subject); };
  useEffect(() => { aiSupported().then(setAi); }, []);
  const attempt = useRef(0);
  const cloudWrite = async (auto = false) => {
    setBusy("cloud"); if (!auto) setNote(null);
    try {
      const r = (await api("aiDraft", { lead: l, guestText: l.thread || l.snippet, template: make(v).body, hotel: { ...hotel, name: properName(hotel.name) }, attempt: attempt.current++, current: auto ? "" : body })) as { text?: string; error?: string };
      if (r.text && !(auto && edited.current)) { setBody(r.text); setNote({ t: auto ? "Written from the guest's own email. Check it before sending." : "New version written. Check it before sending." }); }
      else if (!auto && r.error) setNote({ t: r.error });
    } catch (e) { if (!auto) setNote({ t: (e as Error).message, bad: true }); }
    setBusy("");
  };
  // With AI on, open each enquiry with a personal draft already written.
  useEffect(() => {
    fetch("/api/inbox", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action: "providers" }) }).then((r) => r.json()).then((d) => { if (d.ai) { setCloud(true); if (l.state !== "follow-up") cloudWrite(true); } }).catch(() => {});
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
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
  // Throws on failure so the button can show what broke right beside it.
  const send = async () => {
    setBusy("send"); setNote(null);
    try { await api("send", { leadId: l.id, subject, body }); try { localStorage.removeItem(draftKey(l.id)); } catch {} setKept(false); setNote({ t: `Sent to ${l.guestEmail} from your mailbox.` }); }
    finally { setBusy(""); }
  };

  return (
    <div className="lead-grid rp">
      <div className="rp-left">
        <div className="rp-msg">
          <div className="rp-from"><b>{l.guestName}</b><span className="muted">{new Date(l.lastInAt).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}</span></div>
          <p>{marked(l.snippet || "(no text)", Object.values(l.quotes || {}).filter(Boolean) as string[])}</p>
          {l.enquiryAlertFailed && <p className="muted">The email alert couldn’t be sent. The guest’s message is saved here.</p>}
          {earlier && (
            <details className="rp-thread">
              <summary>Earlier in this conversation{hiddenQuotes ? " · details we used are highlighted" : ""}</summary>
              <p>{marked(earlier, Object.values(l.quotes || {}).filter(Boolean) as string[])}</p>
            </details>
          )}
        </div>
        {l.type !== "cancellation" && (
          <div className="rp-asked">
            <span className="rp-k">From their email</span>
            <div className="rp-chips">
              {([["Rooms", l.rooms ? String(l.rooms) : "", "rooms"], ["Guests", l.guests ? String(l.guests) : "", "guests"], ["Nights", l.nights ? String(l.nights) : "", "nights"], ["Arrival", l.arrival ? shortDate(l.arrival) : "", "arrival"], ["Check-out", l.departure ? shortDate(l.departure) : "", "departure"]] as const).filter(([, v]) => v).map(([k, val, f]) => {
                const q = l.quotes?.[f];
                const why = q ? `They wrote: "${q}"` : f === "departure" && l.arrival && l.nights ? "Worked out from their arrival date and nights" : undefined;
                return <span key={k} className={q ? "rp-chip" : "rp-chip derived"} title={why} aria-label={`${k}: ${val}${why ? `. ${why}` : ""}`}>{k}<b>{val}</b></span>;
              })}
              {(l.missing || []).map((m) => <span key={m} className="rp-chip miss">{MISSING_LABEL[m]}<b>Ask</b></span>)}
              {!l.rooms && !l.guests && !l.nights && !l.arrival && !(l.missing || []).length && <span className="ib-dim" style={{ fontSize: 12.5 }}>No stay details in this email.</span>}
            </div>
          </div>
        )}
        <div className="rp-fields">
          <label><span className="rp-k">Stage</span>
            <select className="input" value={l.stage} onChange={(e) => onUpdate({ stage: e.target.value as Stage, stageByHand: true, stageAt: Date.now(), ...(e.target.value === "confirmed" || e.target.value === "lost" ? { state: "replied" } : {}) })}>
              {STAGES.map((st) => <option key={st.id} value={st.id}>{st.label}</option>)}
            </select>
          </label>
        </div>
        {l.stage === "lost" && <select className="input" value={l.lostReason || ""} onChange={(e) => onUpdate({ lostReason: e.target.value })} aria-label="Why was it lost?">
          <option value="">Why was it lost?</option>
          {LOST_REASONS.map((r) => <option key={r}>{r}</option>)}
        </select>}
        {l.type !== "cancellation" && (can.proposals > 0 || l.proposalId
          ? <a className="btn btn-o rp-prop" href={`/inbox/proposal?lead=${encodeURIComponent(l.id)}`}>{l.proposalId ? "Open proposal" : "Create a proposal →"}</a>
          : <a className="btn btn-o rp-prop" href="/billing" title="Choose a plan to send proposals">Create a proposal · choose a plan</a>)}
        <div className="rp-links">
          {l.state !== "replied" && <button type="button" onClick={() => onQuick({ state: "replied" }, `${l.guestName} marked as handled`)}>Mark as handled</button>}
          <button type="button" onClick={() => onQuick({ ignored: true }, `${l.guestName} hidden. It stays hidden on future checks.`)} title="Hide this and keep it hidden on future checks">Not a booking</button>
        </div>
        <label className="rp-notes-l"><span className="rp-k">Notes for your team{notesSaved && <span className="rp-saved" role="status"> · ✓ Saved</span>}</span>
          <textarea className="input rp-notes" placeholder="Only your team sees this" defaultValue={l.notes || ""} onChange={() => setNotesSaved(false)} onBlur={(e) => { if (e.target.value !== notesRef.current) { notesRef.current = e.target.value; onUpdate({ notes: e.target.value }); setNotesSaved(true); } }} /></label>
      </div>

      <div className="rp-compose">
        <input className="rp-subject" value={subject} onChange={(e) => { edited.current = true; setSubject(e.target.value); }} aria-label="Subject" />
        <div className={busy === "cloud" ? "ai-writing" : undefined} style={{ position: "relative" }}>
          <textarea ref={box} className="rp-body" value={body} onChange={(e) => { edited.current = true; setBody(e.target.value); }} aria-label="Reply" />
          {busy === "cloud" && <span className="ai-badge"><span className="bs-ring" />Writing a personal reply…</span>}
        </div>
        <div className="rp-bar">
          {mbox.direct ? <Button disabled={!!busy && busy !== "send" || !body.trim()} disabledReason={!body.trim() ? "Write a reply first." : busy && busy !== "send" ? "Wait for the AI to finish writing." : undefined}
            confirm={`Tap again to send to ${l.guestName.split(" ")[0] || "the guest"}`} onClick={send} loadingLabel="Sending…" successLabel="Sent"
            errorText={(e) => `${(e as Error).message || "Couldn't send."} Check your inbox connection, then try again.`}
            icon={<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M4 4l16 8-16 8 3-8zM7 12h13" /></svg>}>Send reply</Button>
            : <a className="btn btn-sm" href={`mailto:${encodeURIComponent(l.guestEmail)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`}>Reply in your email app</a>}
          <span className="rp-tools">
            {cloud && l.state !== "follow-up" && <button type="button" disabled={!!busy} onClick={() => cloudWrite(false)}>{busy === "cloud" ? "Writing…" : "Rewrite"}</button>}
            {!cloud && ai && <button type="button" disabled={!!busy} onClick={polish}>{busy === "ai" ? (prog && prog.pct < 100 ? `Loading AI ${prog.pct}%` : "Writing…") : "✨ Improve with AI"}</button>}
            {!cloud && l.state !== "follow-up" && <button type="button" disabled={!!busy} onClick={() => { const nv = v + 1; setV(nv); setBody(make(nv).body); edited.current = true; }}>Another version</button>}
            <CopyBtn text={body} />
          </span>
        </div>
        {busy === "ai" && prog && prog.pct < 100 && <p className="muted" style={{ fontSize: 13, margin: 0 }}>First time only: downloading a free AI model into this browser.</p>}
        {note && <p className={note.bad ? "error" : "rp-note"} role="status">{note.t}</p>}
        <p className="rp-foot">{kept ? <><span>Draft kept on this device.</span><button type="button" onClick={discard}>Start over</button></> : <span>{mbox.direct ? "Sends from your mailbox. Check prices and dates first." : "After sending from your email app, mark the enquiry as handled here."}</span>}</p>
      </div>
    </div>
  );
}

function Pipeline({ leads, cur, onStage, onOpen }: { leads: Lead[]; cur: string; onStage: (id: string, s: Stage) => void; onOpen: (id: string) => void }) {
  const money = (n: number) => fmtMoney(n, cur);
  return (
    <div className="ib-pipe" data-lenis-prevent>
      {STAGES.map((s) => {
        const col = leads.filter((l) => l.stage === s.id).sort((a, b) => (b.value || 0) - (a.value || 0));
        const total = col.reduce((t, l) => t + (l.value || 0), 0);
        return (
          <div key={s.id} className="ib-col">
            <div className="ib-colh"><b>{s.label}</b><em>{col.length}</em>{total ? <span>{money(total)}</span> : null}</div>
            {col.length === 0 && <span className="ib-colempty">None</span>}
            {col.map((l) => (
              <div key={l.id} className="ib-pc">
                <button type="button" onClick={() => onOpen(l.id)}>{l.guestName}</button>
                <span>{TYPE_LABEL[l.type]}{l.value ? ` · ${money(l.value)}` : ""}</span>
                <select className="input" value={l.stage} onChange={(e) => onStage(l.id, e.target.value as Stage)} aria-label={`Stage for ${l.guestName}`}>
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
  useEffect(() => { fetch("/api/inbox", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action: "providers" }) }).then((r) => r.json()).then((d) => { setOutlook(!!d.outlook); }).catch(() => setOutlook(false)); }, []);
  const gmail = provider === "imap.gmail.com";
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
    setBusy(true); setErr("");
    try {
      if (Number(rate) && Number(rate) !== profileRate) onRate(Number(rate));
      await api("connect", { email, password, imapHost: provider === "other" ? host : provider, smtpHost: provider === "other" ? smtp : undefined });
      setPassword("");
      onConnected(days);
    } catch (e2) { setErr((e2 as Error).message); }
    setBusy(false);
  };
  // Pick the provider from the address when it is obvious.
  const onEmail = (v: string) => {
    setEmail(v);
    const dom = v.split("@")[1]?.toLowerCase() || "";
    if (/^(gmail|googlemail)\.com$/.test(dom)) setProvider("imap.gmail.com");
    else if (/^(outlook|hotmail|live|msn)\.[a-z.]+$/.test(dom)) setProvider("outlook");
  };
  return (
    <div className="ic">
      <PageHeader kicker="Inbox" title="Connect your inbox" status="Find enquiries that never got a reply. We draft the replies, you press Send." />
      <div className="ic-grid">
        <form onSubmit={submit} className="card ic-form">
          <label className="field">Reservations email<input className="input" type="email" required autoComplete="off" value={email} onChange={(e) => onEmail(e.target.value)} placeholder="reservations@yourhotel.com" /></label>
          <div className="field">Provider
            <div className="ic-prov" role="radiogroup" aria-label="Email provider">
              {PROVIDERS.map((p) => <button key={p.id} type="button" role="radio" aria-checked={provider === p.id} className="ic-opt" onClick={() => setProvider(p.id)}>{p.id === "outlook" ? "Outlook / Microsoft 365" : "Gmail / Google Workspace"}</button>)}
            </div>
          </div>
          {provider === "outlook" ? (
            outlook === false
              ? <p className="ic-note warn">Outlook sign-in is being switched on. Use a Gmail or Google Workspace mailbox for now.</p>
              : <p className="ic-note">You sign in with Microsoft. No password is shared with us.</p>
          ) : (
            <label className="field"><span className="ic-lab">App password{gmail && <a href="https://myaccount.google.com/apppasswords" target="_blank" rel="noopener noreferrer" className="ov-link">Create one ↗</a>}</span>
              <input className="input" type="password" required autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder={gmail ? "16 letters from Google" : ""} />
              {gmail && password && password.replace(/\s+/g, "").length !== 16 && <span className="ic-hint bad">App passwords are 16 letters. This one has {password.replace(/\s+/g, "").length}.</span>}
              {gmail && password.replace(/\s+/g, "").length === 16 && <span className="ic-hint ok">Looks right.</span>}
            </label>
          )}
          {gmail && (
            <details className="ic-help">
              <summary>How do I get an app password?</summary>
              <div><GmailSteps password={password} /><AdminHelp kind="apppw" /></div>
            </details>
          )}
          {provider === "other" && <div className="hp-grid">
            <label className="field">IMAP server<input className="input" required value={host} onChange={(e) => setHost(e.target.value)} placeholder="imap.yourhost.com" /></label>
            <label className="field">SMTP server<input className="input" value={smtp} onChange={(e) => setSmtp(e.target.value)} placeholder="smtp.yourhost.com" /></label>
          </div>}
          <div className="hp-grid">
            <label className="field">Average nightly rate <span className="hp-opt">Optional</span><span className="hp-money"><span aria-hidden>$</span><input className="input" inputMode="numeric" value={rate} onChange={(e) => setRate(e.target.value.replace(/\D/g, "").slice(0, 5))} placeholder="220" /></span></label>
            <label className="field">Look back<select className="input" value={days} onChange={(e) => setDays(Number(e.target.value))}><option value={30}>30 days</option><option value={60}>60 days</option><option value={90}>90 days</option></select></label>
          </div>
          <button className="btn btn-teal" disabled={busy || (provider === "outlook" && outlook === false)}>{busy ? "Connecting…" : provider === "outlook" ? "Sign in with Microsoft" : "Connect inbox"}</button>
          {err && <p className="error" role="alert" style={{ margin: 0 }}>{err}</p>}
        </form>
        <aside className="card ic-side">
          <h2>What you get</h2>
          <ul>
            <li><b>Missed enquiries</b><span>Room, group and wedding requests that never got a reply</span></li>
            <li><b>What they are worth</b><span>Estimated at your nightly rate</span></li>
            <li><b>Replies drafted</b><span>Check them and send from your own address</span></li>
          </ul>
          <p className="ic-priv"><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><rect x="5" y="11" width="14" height="10" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></svg>We only read when you press Check. Nothing is sent without you. Disconnect any time.</p>
        </aside>
      </div>
    </div>
  );
}

const ADMIN_STEPS = {
  apppw: {
    q: "Using Google Workspace (email on your own domain)? How to switch this on",
    why: "If the app passwords page says \"The setting you are looking for is not available\", your Google Workspace admin needs to allow two things first. If you are the admin, it takes about 2 minutes:",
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

/** Step 1 is ticked by the user (Google doesn't tell us); step 2 ticks itself once a 16-letter app password is pasted. */
function GmailSteps({ password }: { password: string }) {
  const [twoSv, setTwoSv] = useState(false);
  const pwOk = password.replace(/\s+/g, "").length === 16;
  const one = twoSv || pwOk;
  const dot = (done: boolean, n: number) => (
    <span aria-hidden style={{ flex: "0 0 auto", width: 22, height: 22, borderRadius: 99, display: "grid", placeItems: "center", fontSize: 12, fontWeight: 600, transition: "background .25s, color .25s",
      background: done ? "#1e7a46" : "#fff", color: done ? "#fff" : "var(--ink)", border: done ? "1px solid #1e7a46" : "1px solid var(--line)" }}>{done ? "✓" : n}</span>
  );
  const row = { display: "flex", gap: 10, alignItems: "flex-start", color: "var(--ink)" } as const;
  return (
    <div style={{ display: "grid", gap: 10, margin: "2px 0" }}>
      <div style={row}>
        {dot(one, 1)}
        <div style={{ display: "grid", gap: 4 }}>
          <span>Turn on <a href="https://myaccount.google.com/signinoptions/twosv" target="_blank" rel="noopener noreferrer">2-Step Verification</a> in your Google account.</span>
          <label style={{ display: "inline-flex", gap: 6, alignItems: "center", cursor: "pointer", fontSize: 13, fontWeight: 500, color: one ? "#1e7a46" : "var(--ink)" }} >
            <input type="checkbox" checked={one} disabled={pwOk} style={{ accentColor: "#1e7a46", width: 15, height: 15 }} onChange={(e) => setTwoSv(e.target.checked)} /> Done
          </label>
        </div>
      </div>
      <div style={row}>
        {dot(pwOk, 2)}
        <div style={{ display: "grid", gap: 4, opacity: one ? 1 : 0.55 }}>
          <span>Create a password at <a href="https://myaccount.google.com/apppasswords" target="_blank" rel="noopener noreferrer">myaccount.google.com/apppasswords</a> (any name, e.g. &quot;Hotel inbox&quot;) and paste it above.</span>
          {password && !pwOk && <span style={{ fontSize: 13, color: "#a5481c" }}>App passwords are 16 letters. This one has {password.replace(/\s+/g, "").length}.</span>}
          {pwOk && <span style={{ fontSize: 13, fontWeight: 500, color: "#1e7a46" }}>Looks right. Press Connect below.</span>}
        </div>
      </div>
    </div>
  );
}


function Automations({ a, lastRun, profile, defaultTo, api, can, email, onClose, onLookBack }: { a: Automation; lastRun?: number; profile: NonNullable<ReturnType<typeof useProfile>["profile"]>; defaultTo: string; api: (x: string, e?: object) => Promise<unknown>; can: Access; email: string; onClose: () => void; onLookBack: () => void }) {
  const aiOn = useAiOn();
  const [v, setV] = useState<Automation>({ briefing: false, monthlyReport: false, briefingTo: defaultTo, briefingHour: 8, autoAck: false, ackMode: "ack", ackWithin: "as soon as possible", autoFollowUp: false, followUpDays: 3, ...a });
  const [preview, setPreview] = useState<"" | "ack" | "follow">("");
  const [sure, setSure] = useState(false);
  const [ask, setAsk] = useState(false);
  const base = useRef(JSON.stringify(v));
  const dirty = JSON.stringify(v) !== base.current;
  const set = (p: Partial<Automation>) => setV((x) => ({ ...x, ...p }));
  const save = async () => { await api("automation", { automation: { ...v, timezone: Intl.DateTimeFormat().resolvedOptions().timeZone } }); base.current = JSON.stringify(v); setAsk(false); };
  const tryClose = () => (dirty ? setAsk(true) : onClose());
  const closeRef = useRef(tryClose); closeRef.current = tryClose;
  useEffect(() => { const k = (e: KeyboardEvent) => { if (e.key === "Escape") closeRef.current(); }; document.addEventListener("keydown", k); return () => document.removeEventListener("keydown", k); }, []);
  const sample: Lead = { id: "x", guestEmail: "", guestName: "Sarah Miles", type: "wedding", subject: "Wedding enquiry", firstAt: 0, lastInAt: 0, lastOutAt: null, state: "needs-reply", stage: "new", quoted: false, rooms: 15, nights: 2, guests: null, arrival: "2027-06-12", departure: "2027-06-14", datesText: "", budget: null, value: null, priority: "high", snippet: "Hi, we're planning our wedding for 15 rooms, June 12-14. Is there parking for guests, and can we bring our dog?", lastInMessageId: null, references: [], messages: 1, updatedAt: 0 };
  const hotel = { name: profile.name, signer: profile.signer, signerRole: profile.signerRole, voice: profile.voice };
  const row = (on: boolean, toggle: (b: boolean) => void, title: string, desc: string, extra?: React.ReactNode, allowed = true) => (
    <div className={allowed ? "au-row" : "au-row off"}>
      <div className="au-top">
        <span className="au-t"><b>{title}</b>{!allowed && <a href="/billing" className="ib-tag pro">Pro</a>}</span>
        <button type="button" role="switch" className="sw" aria-checked={on && allowed} aria-label={title} disabled={!allowed} onClick={() => toggle(!on)}><span /></button>
      </div>
      <span className="au-d">{desc}</span>
      {extra}
    </div>
  );
  const sel = (value: string | number | undefined, onChange: (x: string) => void, opts: [string | number, string][], label: string) => (
    <select className="input au-sel" value={value} onChange={(e) => onChange(e.target.value)} aria-label={label}>{opts.map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select>
  );
  return createPortal(
    <div className="ov-drawer-bg" onMouseDown={(e) => { if (e.target === e.currentTarget) tryClose(); }}>
      <div className="ov-drawer au" role="dialog" aria-modal="true" aria-label="Automations">
        <div className="ov-drawer-h">
          <div><h2 className="ov-h" style={{ fontSize: 17 }}>Automations</h2><p className="ov-sub">{lastRun ? `Last ran ${new Date(lastRun).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}` : "Runs every hour once switched on"}</p></div>
          <button type="button" className="cmd-x" onClick={tryClose} aria-label="Close"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden><path d="M6 6l12 12M18 6 6 18" /></svg></button>
        </div>
        {ask && <div className="au-ask" role="alert"><span>You have unsaved changes.</span><button type="button" className="btn btn-sm" onClick={async () => { await save(); onClose(); }}>Save</button><button type="button" className="btn btn-o btn-sm" onClick={onClose}>Discard</button></div>}

        <h3 className="au-h">Replies to guests</h3>
        {row(!!v.autoAck, (b) => set({ autoAck: b }), "Instant reply", aiOn ? "New guests get a personal reply within the hour. It never promises a room or a price." : "New guests hear back within the hour. It never promises a room.",
          <div className="au-x">
            {v.autoAck && !aiOn && sel(v.ackMode, (x) => set({ ackMode: x as "ack" | "answer" }), [["answer", "Answer from my saved answers"], ["ack", "Just say we received it"]], "What to send")}
            {v.autoAck && sel(v.ackWithin, (x) => set({ ackWithin: x }), [["as soon as possible", "Promise: as soon as possible"], ["within a few hours", "Promise: within a few hours"], ["within one business day", "Promise: within one business day"], ["by tomorrow morning", "Promise: by tomorrow morning"]], "When you'll answer")}
            <button type="button" className="ov-link au-ex" onClick={() => setPreview(preview === "ack" ? "" : "ack")}>{preview === "ack" ? "Hide example" : "See example"}</button>
          </div>, can.autoReplies)}
        {preview === "ack" && <pre className="au-pre">{v.ackMode === "answer" ? autoAnswer(sample, { ...hotel, bookingUrl: profile.bookingUrl, kb: profile.kb }, v.ackWithin) : ackText(sample, hotel, v.ackWithin)}</pre>}
        {v.autoAck && (aiOn || v.ackMode === "answer") && !roomList(profile.kb).length && !profile.kb?.parking && !profile.kb?.checkIn && !profile.kb?.pets && <p className="au-tip">Add your <a href="/settings#answers" className="ov-link">rooms and policies</a> so replies can answer questions.</p>}
        {row(!!v.autoFollowUp, (b) => set({ autoFollowUp: b }), "Follow up quiet quotes", "One friendly nudge when a guest goes quiet after your price. Never after Confirmed or Lost.",
          <div className="au-x">
            {v.autoFollowUp && sel(v.followUpDays, (x) => set({ followUpDays: Number(x) }), [2, 3, 4, 5, 7].map((d) => [d, `After ${d} days`]), "Follow up after")}
            <button type="button" className="ov-link au-ex" onClick={() => setPreview(preview === "follow" ? "" : "follow")}>{preview === "follow" ? "Hide example" : "See example"}</button>
          </div>, can.autoReplies)}
        {preview === "follow" && <pre className="au-pre">{draftFollowUp(sample, hotel).body}</pre>}

        <h3 className="au-h">Emails to you</h3>
        {row(!!v.briefing, (b) => set({ briefing: b }), "Morning briefing", "Who is still waiting, only on days someone is.",
          v.briefing ? <div className="au-x">{sel(v.briefingHour, (x) => set({ briefingHour: Number(x) }), [6, 7, 8, 9, 10].map((h) => [h, `At ${h}:00 am`]), "Time")}</div> : undefined, can.briefing)}
        {row(!!v.monthlyReport, (b) => set({ monthlyReport: b }), "Monthly results", "On the 1st: enquiries, bookings and reply time.", undefined, can.monthly)}
        {(v.briefing || v.monthlyReport) && <label className="field" style={{ marginTop: 4 }}>Send them to<input className="input" type="email" value={v.briefingTo || ""} onChange={(e) => set({ briefingTo: e.target.value })} placeholder="owner@yourhotel.com" /></label>}

        <div className="au-save">{dirty ? <><span className="sv-dirty"><i aria-hidden />Unsaved changes</span><Button className="btn-teal" block onClick={save} loadingLabel="Saving…" successLabel="Saved" errorText={(e) => (e as Error).message}>Save changes</Button></> : <span className="hp-allsaved"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M5 12l5 5 9-10" /></svg>All changes saved</span>}</div>

        <h3 className="au-h">Mailbox</h3>
        <div className="au-mail">
          <span>{email}</span>
          <button type="button" className="ov-link" onClick={onLookBack}>Look back 90 days</button>
          {!sure ? <button type="button" className="ov-link au-danger" onClick={() => setSure(true)}>Disconnect</button>
            : <span className="au-sure">Forget the password and stop checking? <button type="button" className="ov-link au-danger" onClick={() => api("disconnect").then(() => location.reload())}>Yes, disconnect</button> <button type="button" className="ov-link" onClick={() => setSure(false)}>Cancel</button></span>}
        </div>
      </div>
    </div>,
    document.body,
  );
}
