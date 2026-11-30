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
      <PageHeader kicker={near?.town ? `Events near ${near.town}` : "Events near you"} title="Events calendar"
        status={!live ? "Publish your hotel page and we find events near you every day." : near ? <><b>{near.events.length} events</b> in the next five months. Each has a page that sends travellers to you, and an email you can send past guests.</> : "Loading events near you…"}
        actions={<Link href="/calendar" className="btn btn-o">Holidays &amp; your dates</Link>} />

      <div className="chips">
        {kinds.map((k) => <button key={k} type="button" className="chip-btn chip-dark" aria-pressed={kind === k} onClick={() => setKind(k)}>{k}{k !== "All" && k !== "Holidays" && near ? ` ${near.events.filter((e) => kindOf(e) === k).length}` : ""}</button>)}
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
                <button key={k} type="button" className={`cal-cell${k === todayIso ? " today" : ""}${pick === k ? " on" : ""}${past ? " past" : ""}${ev.length || hs.length ? " has" : ""}`} onClick={() => setPick(k)} style={{ animationDelay: `${(i % 7) * 0.015 + Math.floor(i / 7) * 0.03}s` }}>
                  <span className="cal-n">{c.getDate()}</span>
                  <span className="cal-chips">
                    {hs.slice(0, 1).map((h) => <span key={h.name} className="cal-chip hol">{h.name}</span>)}
                    {ev.slice(0, hs.length ? 1 : 2).map((e) => <span key={e.slug} className={`cal-chip ${kindOf(e) === "Sports" ? "sp" : kindOf(e) === "Music" ? "mu" : "ar"}`}>{e.name}</span>)}
                    {ev.length + hs.length > 2 && <span className="cal-more">+{ev.length + hs.length - 2} more</span>}
                  </span>
                  <span className="cal-dots" aria-hidden>{[...hs.slice(0, 1).map(() => "hol"), ...ev.slice(0, 3).map((e) => (kindOf(e) === "Sports" ? "sp" : kindOf(e) === "Music" ? "mu" : "ar"))].map((c2, j) => <i key={j} className={c2} />)}</span>
                </button>
              );
            })}
          </div>
          <div className="cal-key"><span><i className="sp" />Sports</span><span><i className="mu" />Music</span><span><i className="ar" />Arts &amp; theatre</span><span><i className="hol" />Holidays &amp; your dates</span></div>
        </section>

        <aside key={pick} className="card cal-day">
          <span className="label">{dayLabel(pick, { weekday: "long" })}</span>
          <h2 className="cal-dayh">{dayLabel(pick, { month: "long", day: "numeric" })}</h2>
          {!near ? <div className="db-skel" /> : dayEv.length + dayH.length === 0 ? (
            <p className="muted" style={{ fontSize: 14 }}>Nothing near you on this day. Days with a dot have events.</p>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              {dayH.map((h, i) => (
                <div key={h.name} className="cal-item" style={{ animationDelay: `${i * 0.05}s` }}>
                  <span className="cal-tag hol">Holiday</span>
                  <b>{h.name}</b>
                  <div className="cal-act"><Link href={`/campaigns/new?occasion=${encodeURIComponent(h.name)}`} className="btn btn-sm btn-meadow">Write email</Link></div>
                </div>
              ))}
              {dayEv.map((e, i) => {
                const by = sendBy(e.date), late = +by < Date.now();
                return (
                  <div key={e.slug} className="cal-item" style={{ animationDelay: `${(dayH.length + i) * 0.05}s` }}>
                    <span className={`cal-tag ${kindOf(e) === "Sports" ? "sp" : kindOf(e) === "Music" ? "mu" : "ar"}`}>{kindOf(e)}</span>
                    <b>{e.name}</b>
                    <span className="muted" style={{ fontSize: 13 }}>{[e.venue, e.miles != null ? `${distShort(e.miles, e.country)} from you` : "", clock(e.time)].filter(Boolean).join(" · ")}</span>
                    <span className={late ? "cal-when late" : "cal-when"}>{late ? "Send this week: travellers are booking now" : `Best sent by ${by.toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" })}`}</span>
                    <div className="cal-act">
                      <Link href={eventEmailHref(e)} className="btn btn-sm btn-meadow">Write email</Link>
                      <a href={`/stays/events/${e.slug}`} target="_blank" rel="noopener" className="btn btn-sm btn-o">Event page ↗</a>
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
