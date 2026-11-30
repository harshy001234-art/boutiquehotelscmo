"use client";
import Link from "next/link";
import { useMemo } from "react";
import { useAuth } from "@/lib/auth";
import { fmtDate, upcoming, type Occasion } from "@/lib/calendar";
import { useProfile } from "@/lib/profile";
import { useCampaigns, useGuests, useLeads, useReviews, type Campaign } from "@/lib/store";
import { useHotelDoc } from "@/lib/db";
import { useUiFlags } from "@/lib/ui";
import { PageHeader } from "@/components/PageHeader";
import { DemandEngine } from "@/components/DemandEngine";
import { GettingStarted } from "@/components/GettingStarted";
import { useDemand, useNearEvents } from "@/lib/useDemand";
import { AttentionCard, KpiCard, SourcesCard, TravellersChart, UpcomingCard, type Kpi, type Todo } from "@/components/home/HomeBits";

const dayMs = 86_400_000;

export default function Dashboard() {
  const { user } = useAuth();
  const { profile } = useProfile(user?.uid);
  const [guests] = useGuests(user?.uid);
  const [campaigns] = useCampaigns(user?.uid);
  const [reviews] = useReviews(user?.uid);
  const [leads] = useLeads(user?.uid);
  const { value: inbox, ready: inboxReady } = useHotelDoc<{ email?: string }>(user?.uid, { sub: ["meta", "inbox"], localName: "inbox" });
  const ui = useUiFlags(user?.uid);
  const { d: demand } = useDemand();
  const near = useNearEvents();
  const waiting = leads.filter((l) => !l.ignored && (l.state === "needs-reply" || l.state === "follow-up"));
  const waitingValue = waiting.filter((l) => l.stage !== "confirmed" && l.stage !== "lost").reduce((t, l) => t + (l.value || 0), 0);
  const occ = useMemo(() => upcoming(new Date(), profile?.leadDays, profile?.customOccasions), [profile?.leadDays, profile?.customOccasions]);
  const today = new Date(); today.setHours(0, 0, 0, 0);

  const sentList = campaigns.filter((c) => c.status === "sent" || c.status === "scheduled");
  const doneFor = (o: Occasion) => sentList.find((c) => c.occasion === o.name && c.sentAt && +new Date(c.sentAt) >= +o.sendBy - 30 * dayMs && +new Date(c.sentAt) <= +o.date);
  const due = occ.filter((o) => o.sendBy <= today && !doneFor(o));
  const next = occ.find((o) => o.sendBy > today && !doneFor(o));
  const first = (user?.name || "").split(" ")[0];
  const hour = new Date().getHours();
  const greet = hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
  const emailsSent = sentList.filter((c) => c.status === "sent").reduce((a, c) => a + (c.recipients ?? 0), 0);
  const lastSent = sentList.map((c) => c.sentAt!).filter(Boolean).sort().pop();
  const drafts = campaigns.filter((c) => !c.status || c.status === "draft").length;
  const toPost = reviews.filter((r) => r.status !== "posted").length;
  const live = !!demand?.published;
  const months = demand?.months || [];
  const cur = demand?.clicksMonth || 0, last = demand?.lastMonth || 0;

  const finding = live && !demand?.eventsCount;
  const kpis: Kpi[] = [
    { label: "Events near you", value: demand?.eventsCount ?? 0, note: "Each with a page sending travellers", href: "/events", empty: finding ? { text: "Scanning venues near you", loading: true } : undefined },
    { label: "Travellers this month", value: cur, note: "Sent to your booking page", delta: last ? { text: `${cur >= last ? "▲" : "▼"} ${Math.abs(Math.round(((cur - last) / last) * 100))}% vs last month`, up: cur >= last } : undefined, spark: months.some((m) => m.clicks) ? months.slice(-6).map((m) => m.clicks) : undefined, href: "/events", empty: !cur && !last ? { text: "Your first one shows up here", loading: finding } : undefined },
    { label: "From event pages", value: demand?.fromEvents || 0, note: cur ? `${Math.round(((demand?.fromEvents || 0) / cur) * 100)}% of this month's travellers` : "Game, concert and show pages", spark: months.some((m) => m.event) ? months.slice(-6).map((m) => m.event) : undefined, href: "/events", empty: !demand?.fromEvents && !months.some((m) => m.event) ? { text: finding ? "Pages go up as events are found" : "Event pages are live", cta: finding ? undefined : "See events" } : undefined },
    { label: "Guests on your list", value: guests.length, note: "Ready to email", href: "/guests", empty: guests.length ? undefined : { text: "No guests yet", cta: "Import your list" } },
    { label: "Emails sent", value: emailsSent, note: lastSent ? `Last sent ${fmtDate(new Date(lastSent))}` : "", href: emailsSent ? "/campaigns" : "/campaigns/new", empty: emailsSent ? undefined : { text: "Nothing sent yet", cta: "Write your first" } },
    { label: "Waiting for a reply", value: waiting.length, note: waitingValue ? `About $${Math.round(waitingValue).toLocaleString("en-US")} in enquiries` : "Drafts are ready to check", href: "/inbox", empty: !inbox?.email ? { text: "Inbox not connected", cta: "Connect inbox" } : !waiting.length ? { text: "All caught up", good: true } : undefined },
  ];


  const shownKpis = live ? kpis : kpis.slice(3);
  const todos: Todo[] = [];
  if (waiting.length) todos.push({ title: `${waiting.length} guest${waiting.length === 1 ? " is" : "s are"} waiting for a reply`, sub: waitingValue ? `About $${Math.round(waitingValue).toLocaleString("en-US")} in enquiries · drafts ready` : "Drafts are ready to check", href: "/inbox", tone: "hot" });
  if (due[0]) todos.push({ title: `Your ${due[0].name} email is due`, sub: `${due[0].name} is ${fmtDate(due[0].date, { month: "long", day: "numeric" })}. Send it this week.`, href: `/campaigns/new?occasion=${encodeURIComponent(due[0].name)}`, tone: "hot" });
  if (demand && live && !demand.bookingUrl) todos.push({ title: "Add your booking link", sub: "So travellers can book you directly", href: "/hotel-page#booking", tone: "warn" });
  if (inboxReady && !inbox?.email) todos.push({ title: "Connect your inbox", sub: "We draft replies to every enquiry", href: "/inbox", tone: "warn" });
  if (!guests.length) todos.push({ title: "Import your past guests", sub: "Your list for every email", href: "/guests", tone: "warn" });
  if (toPost) todos.push({ title: `${toPost} review repl${toPost === 1 ? "y" : "ies"} to post`, sub: "Written and waiting", href: "/reviews", tone: "calm" });
  if (drafts) todos.push({ title: `${drafts} draft${drafts === 1 ? "" : "s"} not sent yet`, sub: "Finish and send", href: "/campaigns", tone: "calm" });

  const statusPill = (c: Campaign) => c.status === "sent" ? ["Sent", "var(--meadow)", "var(--forest)", c.sentAt] : c.status === "scheduled" ? ["Scheduled", "var(--lav)", "var(--iris)", c.sentAt] : ["Draft", "#f3f1ea", "var(--slate)", c.savedAt];
  const recent = campaigns.slice().sort((a, b) => +new Date(b.sentAt ?? b.savedAt) - +new Date(a.sentAt ?? a.savedAt)).slice(0, 5);
  const emailsCard = (
<section className="card db-card">
          <div className="db-head"><div><h2 className="db-h">Your emails</h2><span className="muted" style={{ fontSize: 13 }}>{campaigns.length ? `${sentList.length} sent · ${drafts} draft${drafts === 1 ? "" : "s"}` : "Nothing yet"}</span></div><Link href="/campaigns" className="db-link">All emails →</Link></div>
          {campaigns.length === 0 ? (
            <div className="db-calm" style={{ alignItems: "flex-start" }}>
              <span className="db-check" aria-hidden style={{ background: "var(--lav)", color: "var(--iris)" }}>✎</span>
              <div style={{ display: "flex", flexDirection: "column", gap: 10, alignItems: "flex-start" }}><span className="muted" style={{ fontSize: 14 }}>Pick an occasion or an event near you and we write the first draft.</span><Link href="/campaigns/new" className="btn btn-sm">Write your first email</Link></div>
            </div>
          ) : recent.map((c, i) => {
            const [label, bg, fg, at] = statusPill(c);
            return (
              <Link key={c.id} href={c.status === "sent" || c.status === "scheduled" ? "/campaigns" : `/campaigns/new?draft=${c.id}`} className="db-mail" style={{ animationDelay: `${i * 0.05}s` }}>
                <span style={{ display: "flex", flexDirection: "column", gap: 2, minWidth: 0 }}><span style={{ fontWeight: 500, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{c.subject}</span><span className="muted" style={{ fontSize: 13 }}>{c.occasion} · {c.status === "sent" || c.status === "scheduled" ? `${(c.recipients ?? 0).toLocaleString("en-US")} guest${c.recipients === 1 ? "" : "s"}` : c.audience}</span></span>
                <span className="pill" style={{ flex: "none", background: bg, color: fg, fontSize: 12 }}>{label}{at ? ` · ${fmtDate(new Date(at))}` : ""}</span>
              </Link>
            );
          })}
        </section>
  );
  const showSteps = ui.ready && !ui.flags.gettingStartedHidden && !!demand;

  return (
    <div className="db">
      <PageHeader kicker={`${fmtDate(new Date(), { weekday: "long", month: "long", day: "numeric" })} · ${profile?.name || ""}`} title={`${greet}${first ? `, ${first}` : ""}`}
        status={waiting.length ? <><b>{waiting.length} guest{waiting.length === 1 ? "" : "s"}</b> waiting for a reply{waitingValue ? <>, about <b>${Math.round(waitingValue).toLocaleString("en-US")}</b></> : ""}.</> : live ? (demand?.eventsCount ? <>Your page is live and <b>{demand.eventsCount} events</b> near you are sending travellers your way.</> : "Your page is live. We're finding events near you now.") : "Here's what needs you today."}
        actions={<><Link href="/guests" className="btn btn-o">Import guests</Link><Link href="/campaigns/new" className="btn btn-meadow">+ New email</Link></>} />

      {showSteps && <GettingStarted d={demand} inbox={!!inbox?.email} emailed={sentList.some((c) => c.status === "sent")} skipped={ui.flags.skipped || []}
        onSkip={(id) => ui.set({ skipped: [...(ui.flags.skipped || []).filter((x) => x !== id), id] })} onHide={() => ui.set({ gettingStartedHidden: true })} />}

      {demand && (!live || demand.building) && <DemandEngine />}

      <div className={live ? "db-top" : "db-top solo"}>
        <div className="db-kpis">{shownKpis.map((k, i) => <KpiCard key={k.label} k={k} i={i} />)}</div>
        {!demand ? <section className="card db-chart"><div className="db-skel" style={{ height: "100%" }} /></section> : live && <TravellersChart months={months.length ? months : Array.from({ length: 12 }, (_, i) => ({ month: new Date(Date.UTC(today.getFullYear(), today.getMonth() - 11 + i, 1)).toISOString().slice(0, 7), clicks: 0, event: 0 }))} live={live} />}
      </div>

      <div className="db-row">
        {live && <SourcesCard sources={demand?.sources || { event: 0, page: 0, other: 0 }} total={cur} slug={demand?.slug || null} />}
        <AttentionCard items={todos} calm={next ? <>Next up: {next.name}, send by {fmtDate(next.sendBy, { month: "long", day: "numeric" })}. <Link href={`/campaigns/new?occasion=${encodeURIComponent(next.name)}`}>Write it early →</Link></> : "Nothing is due right now."} />
        {!live && emailsCard}
      </div>

      {live && <div className="db-row db-row-wide">
        <UpcomingCard events={near?.events || []} ready={!!near} live={live} />
        {emailsCard}
      </div>}

      <p className="db-trust"><span aria-hidden>🔒</span> Encrypted · nothing is sent to guests until you press Send{demand?.builtAt ? ` · page updated ${fmtDate(new Date(demand.builtAt))}` : ""}</p>
    </div>
  );
}
