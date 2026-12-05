"use client";
import { isWaiting } from "@/lib/inbox/waiting";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth";
import { fmtDate, upcoming, type Occasion } from "@/lib/calendar";
import { useProfile } from "@/lib/profile";
import { useCampaigns, useGuests, useLeads, useReviews } from "@/lib/store";
import { useHotelDoc } from "@/lib/db";
import { DemandEngine } from "@/components/DemandEngine";
import { useDemand, useNearEvents, useCalendarRegion, nearbyEmptyMessage } from "@/lib/useDemand";
import { ClicksChart, ComingUp, DemandTable, KpiStrip, MetricDrawer, TodoCard, Sources, type Metric, type Step, type Upcoming } from "@/components/home/Overview";
import { StudioSetup, type SetupTask } from "@/components/home/StudioSetup";
import { useUiFlags } from "@/lib/ui";

const dayMs = 86_400_000;
const n = (v: number) => v.toLocaleString("en-US");

export default function Dashboard() {
  const router = useRouter();
  const { user } = useAuth();
  const region = useCalendarRegion();
  const { profile } = useProfile(user?.uid);
  const [guests, , guestState] = useGuests(user?.uid);
  const [campaigns, , campaignState] = useCampaigns(user?.uid);
  const [reviews] = useReviews(user?.uid);
  const [leads] = useLeads(user?.uid);
  const { value: inbox, ready: inboxReady } = useHotelDoc<{ email?: string; imapHost?: string; lastInboundAt?: number }>(user?.uid, { sub: ["meta", "inbox"], localName: "inbox" });
  const ui = useUiFlags(user?.uid);
  const [checklistOverride, setChecklistOverride] = useState<boolean>();
  useEffect(() => {
    const openChecklist = () => setChecklistOverride(false);
    if (window.location.hash === "#studio-setup") openChecklist();
    window.addEventListener("studio-setup:open", openChecklist);
    return () => window.removeEventListener("studio-setup:open", openChecklist);
  }, []);
  // Right after a page goes live, events are still being matched: keep asking until they arrive
  // (every 5 seconds, for up to 3 minutes), so they appear without a refresh.
  const [poll, setPoll] = useState(0);
  const { d: demand } = useDemand(poll);
  const waitingForEvents = demand?.eventState === "searching" || (!!demand?.published && !demand.linkedEventsCount);
  const [pollSince] = useState(() => Date.now());
  useEffect(() => { setPoll(waitingForEvents && Date.now() - pollSince < 180_000 ? 5000 : 0); }, [waitingForEvents, pollSince, demand]);
  const near = useNearEvents(demand?.eventsCount || 0);
  const eventFeed = near?.state === "unavailable" && demand?.eventsCount ? null : near;
  const eventCount = eventFeed?.count ?? demand?.eventsCount ?? 0;
  const eventState = eventFeed?.state || demand?.eventState;
  const linkedEventCount = demand?.linkedEventsCount || 0;
  const [drawer, setDrawer] = useState<"clicks" | "events" | null>(null);
  // "N" starts a new email from anywhere on the dashboard (not while typing).
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() !== "n" || e.metaKey || e.ctrlKey || e.altKey || drawer) return;
      const t = e.target as HTMLElement;
      if (t?.closest?.("input,textarea,select,[contenteditable=true]")) return;
      e.preventDefault(); router.push("/campaigns/new");
    };
    window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k);
  }, [router, drawer]);
  const waiting = leads.filter((l) => !l.ignored && isWaiting(l));
  const waitingValue = waiting.filter((l) => l.stage !== "confirmed" && l.stage !== "lost").reduce((t, l) => t + (l.value || 0), 0);
  const occ = useMemo(() => upcoming(new Date(), profile?.leadDays, profile?.customOccasions, profile?.hiddenOccasions, region), [profile?.leadDays, profile?.customOccasions, profile?.hiddenOccasions, region]);
  const today = new Date(); today.setHours(0, 0, 0, 0);

  const sentList = campaigns.filter((c) => c.status === "sent" || c.status === "scheduled");
  const doneFor = (o: Occasion) => sentList.find((c) => c.occasion === o.name && c.sentAt && +new Date(c.sentAt) >= +o.sendBy - 30 * dayMs && +new Date(c.sentAt) <= +o.date);
  const due = occ.filter((o) => o.sendBy <= today && !doneFor(o));
  const next = occ.find((o) => o.sendBy > today && !doneFor(o));
  const first = (user?.name || "").split(" ")[0];
  const hour = new Date().getHours();
  const greet = hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
  const drafts = campaigns.filter((c) => !c.status || c.status === "draft").length;
  const toPost = reviews.filter((r) => r.status !== "posted").length;
  const live = !!demand?.published;
  const months = demand?.months || [];
  const cur = demand?.clicksMonth || 0, last = demand?.lastMonth || 0;

  // Wait for every source before showing numbers, so nothing flashes "not connected" and then changes.
  const loading = !demand || !inboxReady;
  const pct = (a: number, b: number) => (b ? `${a >= b ? "+" : "−"}${Math.abs(Math.round(((a - b) / b) * 100))}%` : null);
  const last6 = months.slice(-6);
  const metrics: Metric[] = [
    { label: "Events near you", value: eventCount || (eventState === "empty" ? 0 : null), href: "/events",
      foot: eventCount ? "Upcoming events" : nearbyEmptyMessage(eventState) },
    { label: "Booking clicks", value: live ? cur : null, delta: last ? pct(cur, last) : null, up: cur >= last, spark: last6.length ? last6.map((m) => m.clicks) : undefined, href: "/events", open: live ? () => setDrawer("clicks") : undefined,
      foot: !live ? "Starts when your page is live" : last ? `vs ${n(last)} last month` : cur ? "This month" : "None yet this month" },
    { label: "From event pages", value: live ? demand?.fromEvents || 0 : null, spark: last6.length ? last6.map((m) => m.event) : undefined, href: "/events", open: live ? () => setDrawer("events") : undefined,
      foot: !live ? "Starts when your page is live" : cur ? `${Math.round(((demand?.fromEvents || 0) / cur) * 100)}% of this month's clicks` : `${n(linkedEventCount)} event pages linked` },
    { label: "Guests on file", value: guests.length || null, href: "/guests", foot: guests.length ? "Ready for your next email" : <>No list yet. <span className="ov-link">Import</span></> },
    { label: "Unanswered enquiries", value: inbox?.email ? waiting.length : null, href: "/inbox",
      foot: !inbox?.email ? <>Inbox not connected. <span className="ov-link">Connect</span></> : waiting.length ? (waitingValue ? `About $${n(Math.round(waitingValue))} waiting` : "Drafts ready to check") : "All answered" },
  ];
  const holiday = due[0] || next;
  const tasks: SetupTask[] = [
    { title: "Add your direct booking link", detail: "Paste the link customers use to check dates and rates, then save it in Hotel page.", action: "Add booking link", href: "/hotel-page#booking", done: demand?.bookingUrl },
    { title: "Publish your hotel page", detail: "Review the draft we prepared, add any missing photos or details, then publish when it’s ready.", action: "Review hotel page", href: "/hotel-page", done: demand?.published },
    { title: "Connect your reservations inbox", detail: "Use the mailbox that receives booking enquiries so your team can review draft replies in one place.", action: "Open Inbox", href: "/inbox", done: inboxReady ? !!inbox?.email && (inbox.imapHost !== "forward" || !!inbox.lastInboundAt) : undefined, optional: true },
    { title: "Import past guests", detail: "Upload a guest CSV from your property system or booking engine.", action: "Import guests", href: "/guests", done: guestState.ready ? guests.length > 0 : undefined, optional: true },
    { title: "Prepare your first guest email", detail: "Pick an occasion and save a draft to review before sending.", action: "Write a draft", href: holiday ? `/campaigns/new?occasion=${encodeURIComponent(holiday.name)}` : "/campaigns/new", done: campaignState.ready ? campaigns.length > 0 : undefined, optional: true },
  ];
  const todos: Step[] = [];
  if (waiting.length) todos.push({ title: `${waiting.length} enquir${waiting.length === 1 ? "y" : "ies"} waiting`, sub: waitingValue ? `About $${n(Math.round(waitingValue))} · replies drafted` : "Replies drafted", href: "/inbox", hot: true });
  if (due[0]) todos.push({ title: `${due[0].name} email is due`, sub: `Send by ${fmtDate(due[0].sendBy, { month: "long", day: "numeric" })}`, href: `/campaigns/new?occasion=${encodeURIComponent(due[0].name)}`, hot: true });
  if (toPost) todos.push({ title: `${toPost} review repl${toPost === 1 ? "y" : "ies"} to post`, sub: "Written and waiting", href: "/reviews" });
  if (drafts) todos.push({ title: `${drafts} draft${drafts === 1 ? "" : "s"} not sent`, sub: "Finish and send", href: "/campaigns" });
  if (!due[0] && next) todos.push({ title: `${next.name} is next`, sub: `Send by ${fmtDate(next.sendBy, { month: "long", day: "numeric" })}`, href: `/campaigns/new?occasion=${encodeURIComponent(next.name)}` });
  const coming: Upcoming[] = occ.slice(0, 4).map((o) => ({ name: o.name, date: o.date, sendBy: o.sendBy, mine: !!o.customId, sent: !!doneFor(o) }));
  const chartMonths = months.length ? months : Array.from({ length: 12 }, (_, i) => ({ month: new Date(Date.UTC(today.getFullYear(), today.getMonth() - 11 + i, 1)).toISOString().slice(0, 7), clicks: 0, event: 0 }));

  return (
    <div className="ov">
      <header className="ov-top">
        <div><p className="ov-date">{fmtDate(new Date(), { weekday: "long", month: "long", day: "numeric" })}</p><h1 className="ov-title">{first ? `${greet}, ${first}` : greet}</h1><p className="ov-lede">{loading ? "\u00a0" : waiting.length ? `${waiting.length} guest${waiting.length === 1 ? " is" : "s are"} waiting for a reply.` : !live ? (demand?.building ? "Your hotel page is being built. It shows here when it's ready." : "A few setup steps and travellers can book you direct.") : due[0] ? `Your ${due[0].name} email is due.` : "Here's how your hotel is doing."}</p></div>
        <div className="ov-actions">
          <Link href="/inbox" className="ov-bell" aria-label={!inbox?.email ? "Inbox not connected" : waiting.length ? `${waiting.length} guest${waiting.length === 1 ? "" : "s"} waiting for a reply` : "Inbox, all answered"} data-tip={!inbox?.email ? "Connect your inbox" : waiting.length ? `${waiting.length} guest${waiting.length === 1 ? " is" : "s are"} waiting for a reply` : "All enquiries answered"}>
            <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden><rect x="3" y="5" width="18" height="14" rx="2.5" /><path d="m4 7 8 6 8-6" /></svg>
            {waiting.length > 0 && <span className="ov-bell-n">{waiting.length > 9 ? "9+" : waiting.length}</span>}
          </Link>
          <Link href="/guests" className="btn btn-o btn-sm">Import guests</Link><Link href="/campaigns/new" className="btn btn-sm" aria-keyshortcuts="N" title="New email (N)">New email<kbd className="ov-kbd" aria-hidden>N</kbd></Link></div>
      </header>

      <StudioSetup tasks={tasks} hidden={checklistOverride ?? !!ui.flags.gettingStartedHidden} onHidden={(hidden) => {
        setChecklistOverride(hidden);
        void ui.set({ gettingStartedHidden: hidden }).catch(() => {});
      }} />
      {demand && (demand.building || (!live && !demand.builtAt)) && <DemandEngine />}

      <KpiStrip items={metrics} loading={loading} />

      <div className="ov-cols">
        <div className="ov-col">
          {!demand ? <section className="ov-card"><div className="ov-skel" style={{ height: 300 }} /></section> : <ClicksChart months={chartMonths} />}
          <DemandTable events={eventFeed?.events || demand?.events || []} count={eventCount} ready={!!eventFeed || !!demand} state={eventState} />
        </div>
        <div className="ov-col">
          <TodoCard todos={todos} loading={loading} />
          <ComingUp items={coming} />
          <Sources sources={demand?.sources || { event: 0, page: 0, other: 0 }} slug={demand?.slug || null} />
        </div>
      </div>

      <MetricDrawer kind={drawer} onClose={() => setDrawer(null)} eventsCount={linkedEventCount} />
      <p className="ov-foot"><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><rect x="5" y="11" width="14" height="10" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></svg> Encrypted · Your guest data is safe with us</p>
    </div>
  );
}
