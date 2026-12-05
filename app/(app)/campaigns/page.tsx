"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { PageHeader } from "@/components/PageHeader";
import { CampaignTabs } from "@/components/CampaignTabs";
import { useBrevo } from "@/components/BrevoSend";
import { useAuth } from "@/lib/auth";
import { useProfile } from "@/lib/profile";
import { fmtDate, upcoming } from "@/lib/calendar";
import { useCampaigns, useGuests, type Campaign } from "@/lib/store";
import { useCalendarRegion } from "@/lib/useDemand";

type Stat = { status: string; sent: number; delivered: number; opens: number; clicks: number; unsubscribes: number; bounces: number };
type Filter = "all" | "sent" | "scheduled" | "draft";
type St = "sent" | "scheduled" | "draft";
const DAY = 86_400_000;
const pct = (a: number, b: number) => (b ? `${Math.round((a / b) * 100)}%` : "—");
const num = (n: number) => n.toLocaleString("en-US");
const when = (iso?: string) => (iso ? new Date(iso).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }) : "");
const LABEL: Record<St, string> = { sent: "Sent", scheduled: "Scheduled", draft: "Draft" };

/** Every email the hotel wrote: what went out and how it did, what's scheduled, drafts to finish, and what to write next. */
export default function CampaignsPage() {
  const router = useRouter();
  const { user, getToken } = useAuth();
  const region = useCalendarRegion();
  const { profile } = useProfile(user?.uid);
  const [campaigns, save, { ready }] = useCampaigns(user?.uid);
  const [guests] = useGuests(user?.uid);
  const [own] = useBrevo(user?.uid);
  const [f, setF] = useState<Filter>("all");
  const [q, setQ] = useState("");
  const [stats, setStats] = useState<Record<number, Stat>>({});
  const [statsState, setStatsState] = useState<"" | "loading" | "error">("");
  const [toast, setToast] = useState<{ t: string; undo?: () => void } | null>(null);
  const search = useRef<HTMLInputElement>(null);
  useEffect(() => { if (!toast) return; const t = setTimeout(() => setToast(null), 6000); return () => clearTimeout(t); }, [toast]);

  const sent = useMemo(() => campaigns.filter((c) => c.brevoId), [campaigns]);
  const refresh = async () => {
    if (!sent.length) return;
    setStatsState("loading");
    const out: Record<number, Stat> = {};
    let failed = false;
    const groups: [Campaign["via"], Campaign[]][] = [["platform", sent.filter((c) => c.via !== "own")], ["own", sent.filter((c) => c.via === "own")]];
    for (const [via, list] of groups) {
      if (!list.length || (via === "own" && !own)) continue;
      const body = via === "own" ? { mode: "own", apiKey: own!.apiKey } : { mode: "platform", idToken: await getToken() };
      try {
        const r = await fetch("/api/brevo", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action: "stats", ...body, ids: list.map((c) => c.brevoId) }) });
        if (!r.ok) throw new Error();
        Object.assign(out, ((await r.json()) as { stats?: Record<number, Stat> }).stats || {});
      } catch { failed = true; }
    }
    setStats(out); setStatsState(failed ? "error" : "");
  };
  useEffect(() => { refresh(); }, [sent.length]); // eslint-disable-line react-hooks/exhaustive-deps

  // "N" starts a new email, "/" searches.
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const t = e.target as HTMLElement;
      if (t?.closest?.("input,textarea,select,[contenteditable=true]")) { if (e.key === "Escape" && t === search.current) { setQ(""); t.blur(); } return; }
      if (e.key.toLowerCase() === "n") { e.preventDefault(); router.push("/campaigns/new"); }
      if (e.key === "/") { e.preventDefault(); search.current?.focus(); }
    };
    window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k);
  }, [router]);

  const status = (c: Campaign): St => (c.status === "scheduled" && stats[c.brevoId!]?.status === "sent" ? "sent" : c.status ?? "draft");
  const counts = useMemo(() => { const n = { all: campaigns.length, sent: 0, scheduled: 0, draft: 0 }; campaigns.forEach((c) => { n[status(c)]++; }); return n; }, [campaigns, stats]); // eslint-disable-line react-hooks/exhaustive-deps
  const needle = q.trim().toLowerCase();
  const rows = campaigns.slice().sort((a, b) => +new Date(b.sentAt ?? b.savedAt) - +new Date(a.sentAt ?? a.savedAt))
    .filter((c) => (f === "all" || status(c) === f) && (!needle || [c.subject, c.occasion, c.audience].some((x) => (x || "").toLowerCase().includes(needle))));
  // Only emails that actually went out count; scheduled ones haven't reached anyone yet.
  const went = sent.filter((c) => status(c) === "sent");
  const hasStats = Object.keys(stats).length > 0;
  const totals = went.reduce((t, c) => { const s = stats[c.brevoId!]; t.sent += Math.max(s?.sent ?? 0, c.recipients ?? 0); if (s) { t.opens += s.opens; t.clicks += s.clicks; t.bounces += s.bounces; t.unsubs += s.unsubscribes; } return t; }, { sent: 0, opens: 0, clicks: 0, bounces: 0, unsubs: 0 });

  // What to write next: dates whose send day is near and that have no email yet.
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const next = useMemo(() => upcoming(new Date(), profile?.leadDays, profile?.customOccasions, profile?.hiddenOccasions, region)
    .filter((o) => +o.sendBy <= +today + 45 * DAY && !campaigns.some((c) => c.occasion === o.name && (c.status === "sent" || c.status === "scheduled" || !c.status || c.status === "draft") && +new Date(c.sentAt || c.savedAt) >= +o.sendBy - 60 * DAY))
    .slice(0, 3), [profile, campaigns]); // eslint-disable-line react-hooks/exhaustive-deps

  const remove = (c: Campaign) => {
    const before = campaigns;
    save(campaigns.filter((x) => x.id !== c.id));
    setToast({ t: `Draft “${c.subject || c.occasion}” deleted`, undo: () => save(before) });
  };
  const duplicate = (c: Campaign) => {
    const copy: Campaign = { ...c, id: typeof crypto !== "undefined" && crypto.randomUUID ? crypto.randomUUID() : `c${Date.now().toString(36)}`, status: "draft", savedAt: new Date().toISOString(), sentAt: undefined, brevoId: undefined, recipients: undefined, via: undefined };
    save([copy, ...campaigns]);
    router.push(`/campaigns/new?draft=${encodeURIComponent(copy.id)}`);
  };

  const loading = !ready;
  const anySent = went.length > 0;
  const rate = (n: number) => (!hasStats ? (statsState === "loading" ? "…" : "—") : pct(n, totals.sent));

  return (
    <div className="cp">
      <PageHeader kicker="Emails" title="Your emails"
        status={loading ? "Loading your emails…" : campaigns.length ? <><b>{counts.sent}</b> sent · <b>{counts.scheduled}</b> scheduled · <b>{counts.draft}</b> draft{counts.draft === 1 ? "" : "s"}</> : "Holiday and offer emails to your guests."}
        actions={<>
          {sent.length > 0 && <button type="button" className="ov-ghost cp-refresh" onClick={refresh} disabled={statsState === "loading"} aria-label="Refresh open and click stats">
            <svg className={statsState === "loading" ? "spin" : undefined} width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M20 12a8 8 0 1 1-2.3-5.7M20 4v4h-4" /></svg>
            {statsState === "loading" ? "Updating…" : "Refresh stats"}</button>}
          <Link href="/campaigns/new" className="btn btn-sm btn-teal" data-tour-target="new-email" aria-keyshortcuts="N" title="New email (N)">New email<kbd className="ov-kbd" aria-hidden>N</kbd></Link>
        </>}>
        <CampaignTabs />
      </PageHeader>

      {anySent && (
        <section className="ov-card ov-kpis cp-kpis" aria-label="How your emails did" style={{ gridTemplateColumns: "repeat(4, minmax(0, 1fr))" }}>
          {[
            ["Guests reached", num(totals.sent), `${went.length} email${went.length === 1 ? "" : "s"} sent`],
            ["Open rate", rate(totals.opens), hasStats ? `${num(totals.opens)} opened` : "Waiting for numbers"],
            ["Click rate", rate(totals.clicks), hasStats ? `${num(totals.clicks)} clicked a link` : "Waiting for numbers"],
            ["Unsubscribed", hasStats ? num(totals.unsubs) : "—", hasStats ? `${num(totals.bounces)} bounced` : "Waiting for numbers"],
          ].map(([l, v, d]) => (
            <div key={l} className="ov-kpi" style={{ cursor: "default" }}><span className="ov-kpi-h"><span>{l}</span></span><span className="ov-kpi-v"><span className="ov-num">{v}</span></span><span className="ov-kpi-f">{d}</span></div>
          ))}
        </section>
      )}
      {statsState === "error" && <p className="cp-err" role="alert">Couldn&apos;t load open and click numbers. <button type="button" onClick={refresh}>Try again</button></p>}

      {!loading && next.length > 0 && (
        <section className="cp-next" aria-labelledby="cp-next-h">
          <div className="cp-next-h"><h2 id="cp-next-h" className="ov-h">Write next</h2><Link href="/calendar" className="ov-link ov-link-hit">All dates →</Link></div>
          <div className="cp-next-g">
            {next.map((o) => {
              const days = Math.round((+o.sendBy - +today) / DAY);
              return (
                <Link key={o.name + +o.date} href={`/campaigns/new?occasion=${encodeURIComponent(o.name)}`} className="card cp-sug">
                  <span className={days <= 0 ? "cp-due late" : days <= 7 ? "cp-due soon" : "cp-due"}>{days <= 0 ? "Send now" : `Send in ${days} day${days === 1 ? "" : "s"}`}</span>
                  <b title={o.name}>{o.name}</b>
                  <span className="cp-sub">{fmtDate(o.date, { weekday: "short", month: "short", day: "numeric" })} · {o.idea}</span>
                  <span className="cp-go">Write email <span aria-hidden>→</span></span>
                </Link>
              );
            })}
          </div>
        </section>
      )}

      <section className="card cp-list" aria-label="Emails" aria-busy={loading}>
        {loading ? (
          <div className="cp-sk">{[0, 1, 2].map((i) => <span key={i} className="ov-sk" style={{ height: 64 }} />)}</div>
        ) : campaigns.length === 0 ? (
          <div className="cp-empty">
            <span className="evx-ic" aria-hidden><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="M4 4l16 8-16 8 3-8zM7 12h13" /></svg></span>
            <b>No emails yet</b>
            <span>{guests.length ? `Write one for your ${num(guests.length)} guest${guests.length === 1 ? "" : "s"}. We draft it from your hotel and the occasion; you check it and send.` : "Import your past guests first, then write your first email. We draft it from your hotel and the occasion."}</span>
            <span className="cp-empty-a">
              {!guests.length && <Link href="/guests" className="btn btn-o btn-sm">Import guests</Link>}
              <Link href={next[0] ? `/campaigns/new?occasion=${encodeURIComponent(next[0].name)}` : "/campaigns/new"} className="btn btn-teal btn-sm">{next[0] ? `Write the ${next[0].name} email` : "Write your first email"}</Link>
            </span>
          </div>
        ) : (<>
          <div className="cp-bar">
            <div className="ev-filters evx-kinds" role="group" aria-label="Filter emails">
              {([["all", "All"], ["sent", "Sent"], ["scheduled", "Scheduled"], ["draft", "Drafts"]] as const).map(([k, l]) => (
                <button key={k} type="button" className="ev-filter" aria-pressed={f === k} onClick={() => setF(k)}>{l}<em>{counts[k]}</em></button>
              ))}
            </div>
            {campaigns.length > 4 && (
              <label className="evx-search cp-search">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" aria-hidden><circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" /></svg>
                <span className="sr-only">Search emails</span>
                <input ref={search} type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search emails" autoComplete="off" />
                {q ? <button type="button" className="evx-clear" onClick={() => setQ("")} aria-label="Clear search">×</button> : <kbd aria-hidden>/</kbd>}
              </label>
            )}
          </div>
          {rows.length === 0 ? (
            <div className="cp-none">
              <span>{needle ? <>No emails match “{q.trim()}”.</> : f === "draft" ? "No drafts. Everything you started has gone out." : f === "scheduled" ? "Nothing scheduled. Pick a send time in the email writer to schedule one." : "Nothing sent yet."}</span>
              <button type="button" className="ov-ghost" onClick={() => { setQ(""); setF("all"); }}>Show all emails</button>
            </div>
          ) : (
            <ul className="cp-rows">
              {rows.map((c) => {
                const st = status(c), s = c.brevoId ? stats[c.brevoId] : undefined;
                const open = `/campaigns/new?draft=${encodeURIComponent(c.id)}`;
                return (
                  <li key={c.id} className="cp-row">
                    <Link href={open} className="cp-main" aria-label={`${LABEL[st]}: ${c.subject || c.occasion}. ${st === "draft" ? "Edit" : "View"}`}>
                      <span className="cp-top"><span className={`cp-st ${st}`}><i aria-hidden />{LABEL[st]}</span><span className="cp-when">{st === "draft" ? `Edited ${when(c.savedAt)}` : `${st === "scheduled" ? "Goes out" : "Sent"} ${when(c.sentAt)}${c.recipients ? ` · ${num(c.recipients)} guest${c.recipients === 1 ? "" : "s"}` : ""}`}</span></span>
                      <b className="cp-subj" title={c.subject}>{c.subject || "(No subject yet)"}</b>
                      <span className="cp-sub" title={`${c.occasion} · ${c.audience}`}>{c.occasion} · {c.audience}</span>
                    </Link>
                    {st !== "sent" ? <span className="cp-nums" aria-hidden /> : (
                      <span className="cp-nums" aria-label={s ? `Opened ${pct(s.opens, s.sent)}, clicked ${pct(s.clicks, s.sent)}` : "Stats loading"}>
                        {[["Opened", s && s.sent ? pct(s.opens, s.sent) : statsState === "error" ? "—" : "…"], ["Clicked", s && s.sent ? pct(s.clicks, s.sent) : statsState === "error" ? "—" : "…"], ["Unsub.", s ? String(s.unsubscribes) : statsState === "error" ? "—" : "…"]].map(([l, v]) => (
                          <span key={l}><b className="ov-num">{v}</b><em>{l}</em></span>
                        ))}
                      </span>
                    )}
                    <span className="cp-acts">
                      <Link href={open} className="ov-ghost">{st === "draft" ? "Edit" : "View"}</Link>
                      {st === "sent" && <button type="button" className="ov-ghost" onClick={() => duplicate(c)} aria-label={`Send “${c.subject}” again as a new draft`}>Reuse</button>}
                      {st === "draft" && <button type="button" className="ov-ghost cp-del" onClick={() => remove(c)} aria-label={`Delete draft “${c.subject || c.occasion}”`}>Delete</button>}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </>)}
      </section>
      {anySent && <p className="cp-foot">Opens and clicks can take a few minutes to update after a send.</p>}

      {toast && <div className="hd-toast" role="status" aria-live="polite"><span>{toast.t}</span>{toast.undo && <button type="button" onClick={() => { toast.undo?.(); setToast(null); }}>Undo</button>}<button type="button" className="hd-toast-x" onClick={() => setToast(null)} aria-label="Dismiss">×</button></div>}
    </div>
  );
}
