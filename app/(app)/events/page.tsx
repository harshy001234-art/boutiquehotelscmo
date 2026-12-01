"use client";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useAuth } from "@/lib/auth";
import { useProfile } from "@/lib/profile";
import { upcoming } from "@/lib/calendar";
import { distShort } from "@/lib/stays";
import { eventEmailHref, useDemand, useNearEvents, type NearEvent } from "@/lib/useDemand";
import { PageHeader } from "@/components/PageHeader";
import { clock, dayLabel } from "@/components/home/HomeBits";

const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const WEEK = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
type Holiday = { name: string; date: string };
const kinds = ["All", "Sports", "Music", "Arts & theatre", "Holidays"] as const;
const kindOf = (e: NearEvent) => (/sport/i.test(e.segment) ? "Sports" : /music|concert/i.test(e.segment) ? "Music" : "Arts & theatre");

/** Every event near the hotel on a month calendar, with an email for each one. */
export default function EventsPage() {
  const { user } = useAuth();
  const { profile } = useProfile(user?.uid);
  const { d } = useDemand();
  const near = useNearEvents();
  const todayIso = iso(new Date());
  const [month, setMonth] = useState(() => { const t = new Date(); return new Date(t.getFullYear(), t.getMonth(), 1); });
  const [dir, setDir] = useState<1 | -1>(1);
  const [kind, setKind] = useState<(typeof kinds)[number]>("All");
  const [pick, setPick] = useState<string>(todayIso);

  const holidays: Holiday[] = useMemo(() => upcoming(new Date(), profile?.leadDays, profile?.customOccasions).map((o) => ({ name: o.name, date: iso(o.date) })), [profile?.leadDays, profile?.customOccasions]);
  const events = useMemo(() => (near?.events || []).filter((e) => kind === "All" || (kind !== "Holidays" && kindOf(e) === kind)), [near, kind]);
  const byDay = useMemo(() => { const m = new Map<string, NearEvent[]>(); events.forEach((e) => m.set(e.date, [...(m.get(e.date) || []), e])); return m; }, [events]);
  const hByDay = useMemo(() => { const m = new Map<string, Holiday[]>(); if (kind === "All" || kind === "Holidays") holidays.forEach((h) => m.set(h.date, [...(m.get(h.date) || []), h])); return m; }, [holidays, kind]);

  // Open on the first day that has something, once events arrive.
  useEffect(() => { if (near?.events.length && !byDay.has(todayIso)) { const f = near.events[0].date; setPick(f); setMonth(new Date(+f.slice(0, 4), +f.slice(5, 7) - 1, 1)); } }, [near]); // eslint-disable-line react-hooks/exhaustive-deps

  const cells = useMemo(() => {
    const first = new Date(month), lead = (first.getDay() + 6) % 7, out: (Date | null)[] = Array(lead).fill(null);
    const n = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
    for (let i = 1; i <= n; i++) out.push(new Date(month.getFullYear(), month.getMonth(), i));
    while (out.length % 7) out.push(null);
    return out;
  }, [month]);
  const thisMonth = new Date(); thisMonth.setDate(1); thisMonth.setHours(0, 0, 0, 0);
  const lastMonth = new Date(thisMonth); lastMonth.setMonth(lastMonth.getMonth() + 5);
  const go = (n: 1 | -1) => { const m = new Date(month); m.setMonth(m.getMonth() + n); if (m < thisMonth || m > lastMonth) return; setDir(n); setMonth(m); };
  const inMonth = events.filter((e) => e.date.startsWith(iso(month).slice(0, 7))).length;
  const dayEv = byDay.get(pick) || [], dayH = hByDay.get(pick) || [];
  const sendBy = (date: string) => { const t = new Date(`${date}T12:00:00Z`); t.setUTCDate(t.getUTCDate() - 21); return t; };
  const live = !!d?.published;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 22 }}>
      <PageHeader kicker={near?.town ? `Near ${near.town}` : "Near you"} title="Events"
        status={!live ? "Publish your hotel page to start finding events." : near ? <><b>{near.events.length}</b> events in the next 5 months</> : "Loading…"}
        actions={<Link href="/calendar" className="btn btn-o btn-sm">Holidays &amp; your dates</Link>} />

      <div className="ev-filters" role="group" aria-label="Filter events">
        {kinds.map((k) => <button key={k} type="button" className="ev-filter" aria-pressed={kind === k} onClick={() => setKind(k)}>{k !== "All" && <i className={k === "Sports" ? "sp" : k === "Music" ? "mu" : k === "Holidays" ? "hol" : "ar"} aria-hidden />}{k}{k !== "All" && k !== "Holidays" && near ? <em>{near.events.filter((e) => kindOf(e) === k).length}</em> : null}</button>)}
      </div>

      <div className="cal-wrap">
        <section className="card cal">
          <div className="cal-head">
            <button type="button" className="cal-nav" onClick={() => go(-1)} disabled={month <= thisMonth} aria-label="Previous month">‹</button>
            <div style={{ textAlign: "center" }}>
              <h2 key={iso(month)} className="cal-month">{month.toLocaleDateString("en-US", { month: "long", year: "numeric" })}</h2>
              <span className="muted" style={{ fontSize: 13 }}>{inMonth} event{inMonth === 1 ? "" : "s"}</span>
            </div>
            <button type="button" className="cal-nav" onClick={() => go(1)} disabled={month >= lastMonth} aria-label="Next month">›</button>
          </div>
          <div className="cal-week">{WEEK.map((w) => <span key={w}>{w}</span>)}</div>
          <div key={iso(month)} className={`cal-grid ${dir > 0 ? "fwd" : "back"}`}>
            {cells.map((c, i) => {
              if (!c) return <span key={`x${i}`} className="cal-cell empty" />;
              const k = iso(c), ev = byDay.get(k) || [], hs = hByDay.get(k) || [], past = k < todayIso;
              return (
                <button key={k} type="button" className={`cal-cell${k === todayIso ? " today" : ""}${pick === k ? " on" : ""}${past ? " past" : ""}${ev.length || hs.length ? " has" : ""}`} onClick={() => setPick(k)} aria-pressed={pick === k} aria-label={`${dayLabel(k, { weekday: "long", month: "long", day: "numeric" })}: ${ev.length ? `${ev.length} event${ev.length === 1 ? "" : "s"}` : "no events"}${hs.length ? `, ${hs.map((h) => h.name).join(", ")}` : ""}`} style={{ animationDelay: `${(i % 7) * 0.015 + Math.floor(i / 7) * 0.03}s` }}>
                  <span className="cal-n">{c.getDate()}</span>
                  <span className="cal-chips">
                    {hs.slice(0, 1).map((h) => <span key={h.name} className="cal-chip hol">{h.name}</span>)}
                    {ev.length > 0 && <span className="cal-count"><b>{ev.length}</b> event{ev.length === 1 ? "" : "s"}</span>}
                    {ev.length > 0 && <span className="cal-dots" aria-hidden>{(["Sports", "Music", "Arts & theatre"] as const).map((k) => { const n = ev.filter((e) => kindOf(e) === k).length; return n ? <i key={k} className={k === "Sports" ? "sp" : k === "Music" ? "mu" : "ar"} style={{ flex: n }} /> : null; })}</span>}
                  </span>
                  <span className="cal-dots" aria-hidden>{[...hs.slice(0, 1).map(() => "hol"), ...ev.slice(0, 3).map((e) => (kindOf(e) === "Sports" ? "sp" : kindOf(e) === "Music" ? "mu" : "ar"))].map((c2, j) => <i key={j} className={c2} />)}</span>
                </button>
              );
            })}
          </div>
          <div className="cal-key"><span><i className="sp" />Sports</span><span><i className="mu" />Music</span><span><i className="ar" />Arts &amp; theatre</span><span><i className="hol" />Holidays &amp; your dates</span></div>
        </section>

        <aside key={pick} className="card cal-day" data-lenis-prevent aria-live="polite">
          <div className="cal-dayhd"><h2 className="cal-dayh">{dayLabel(pick, { weekday: "long", month: "long", day: "numeric" })}</h2><span className="ov-sub" style={{ margin: 0 }}>{dayEv.length + dayH.length} on this day</span></div>
          {!near ? <div className="db-skel" /> : dayEv.length + dayH.length === 0 ? (
            <p className="ov-sub">Nothing on this day.</p>
          ) : (
            <div className="cal-list">
              {dayH.map((h, i) => (
                <div key={h.name} className="cal-item" style={{ animationDelay: `${i * 0.05}s` }}>
                  <span className="cal-tag hol"><i />Holiday</span>
                  <b>{h.name}</b>
                  <div className="cal-act"><Link href={`/campaigns/new?occasion=${encodeURIComponent(h.name)}`} className="btn btn-sm btn-teal">Write email</Link></div>
                </div>
              ))}
              {dayEv.map((e, i) => {
                const by = sendBy(e.date), late = +by < Date.now();
                return (
                  <div key={e.slug} className="cal-item" style={{ animationDelay: `${(dayH.length + i) * 0.05}s` }}>
                    <span className="cal-top"><span className={`cal-tag ${kindOf(e) === "Sports" ? "sp" : kindOf(e) === "Music" ? "mu" : "ar"}`}><i />{kindOf(e)}</span><span className={late ? "cal-when late" : "cal-when"}>{late ? "Send this week" : `Send by ${by.toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" })}`}</span></span>
                    <b>{e.name}</b>
                    <span className="cal-meta">{[clock(e.time), e.venue, e.miles != null ? distShort(e.miles, e.country) : ""].filter(Boolean).join(" · ")}</span>
                    <div className="cal-act">
                      <Link href={eventEmailHref(e)} className="btn btn-sm btn-teal" aria-label={`Write an email about ${e.name}`}>Write email</Link>
                      <a href={`/stays/events/${e.slug}?from=studio&back=/events`} target="_blank" rel="noopener" className="ov-ghost" aria-label={`Open the event page for ${e.name} in a new tab`}>Event page ↗</a>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
