"use client";
import Link from "next/link";
import { SearchAd } from "./SearchAd";
import adStyles from "./searchAd.module.css";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useAuth } from "@/lib/auth";
import { useProfile } from "@/lib/profile";
import { upcoming } from "@/lib/calendar";
import { distShort } from "@/lib/stays";
import { eventEmailHref, nearbyEmptyMessage, useNearEvents, type NearEvent, useCalendarRegion } from "@/lib/useDemand";
import { PageHeader } from "@/components/PageHeader";
import { clock, dayLabel } from "@/components/home/HomeBits";

const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const addDays = (k: string, n: number) => { const d = new Date(+k.slice(0, 4), +k.slice(5, 7) - 1, +k.slice(8, 10)); d.setDate(d.getDate() + n); return iso(d); };
const WEEK = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
type Holiday = { name: string; date: string };
const kinds = ["All", "Sports", "Music", "Arts & theatre", "Holidays"] as const;
type Kind = (typeof kinds)[number];
type View = "calendar" | "list";
const kindOf = (e: NearEvent) => (/sport/i.test(e.segment) ? "Sports" : /music|concert/i.test(e.segment) ? "Music" : "Arts & theatre");
const dot = (k: string) => (k === "Sports" ? "sp" : k === "Music" ? "mu" : k === "Holidays" ? "hol" : "ar");
const LEAD = 21;
const sendBy = (date: string) => { const t = new Date(`${date}T12:00:00Z`); t.setUTCDate(t.getUTCDate() - LEAD); return t; };
const short = (t: Date) => t.toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
const byTime = (a: NearEvent, b: NearEvent) => (a.time || "99").localeCompare(b.time || "99") || a.name.localeCompare(b.name);
const PAGE = 40;

/** Every event near the hotel, as a month calendar or a searchable list, with an email for each one. */
export default function EventsPage() {
  const { user } = useAuth();
  const region = useCalendarRegion();
  const { profile } = useProfile(user?.uid);
  const near = useNearEvents();
  const todayIso = iso(new Date());
  const [month, setMonth] = useState(() => { const t = new Date(); return new Date(t.getFullYear(), t.getMonth(), 1); });
  const [dir, setDir] = useState<1 | -1>(1);
  const [kind, setKind] = useState<Kind>("All");
  const [pick, setPick] = useState<string>(todayIso);
  const [q, setQ] = useState("");
  const [view, setView] = useState<View>("calendar");
  const [limit, setLimit] = useState(PAGE);
  const [copied, setCopied] = useState<string | null>(null);
  const [adEvent, setAdEvent] = useState<NearEvent | null>(null);
  useEffect(() => {
    if (!user || !near) return;
    const url = new URL(window.location.href);
    if (!url.searchParams.has("ads")) return;
    const slug = sessionStorage.getItem("ads-event-"+user.uid);
    const match = near.events.find(e => e.slug === slug);
    if (!match) return;
    if (url.searchParams.get("ads")==="failed") sessionStorage.setItem("ads-failed-"+user.uid,"1");
    url.searchParams.delete("ads");
    window.history.replaceState(window.history.state,"",url);
    sessionStorage.removeItem("ads-event-"+user.uid);
    setAdEvent(match);
  }, [user,near]);
  const search = useRef<HTMLInputElement>(null);
  const grid = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLElement>(null);
  const focusDay = useRef(false);

  // Remember the chosen view; phones start on the list, which reads better on a small screen.
  useEffect(() => {
    try { const v = localStorage.getItem("ev-view"); setView(v === "list" || v === "calendar" ? v : window.innerWidth < 640 ? "list" : "calendar"); } catch {}
  }, []);
  const pickView = (v: View) => { setView(v); try { localStorage.setItem("ev-view", v); } catch {} };

  // "/" jumps to search, like most pro tools.
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (e.key !== "/" || e.metaKey || e.ctrlKey || document.querySelector("dialog[open]")) return;
      if ((e.target as HTMLElement)?.closest?.("input,textarea,select,[contenteditable=true]")) return;
      e.preventDefault(); search.current?.focus();
    };
    window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k);
  }, []);

  const holidays: Holiday[] = useMemo(() => upcoming(new Date(), profile?.leadDays, profile?.customOccasions, profile?.hiddenOccasions, region).map((o) => ({ name: o.name, date: iso(o.date) })), [profile?.leadDays, profile?.customOccasions, profile?.hiddenOccasions, region]);
  const needle = q.trim().toLowerCase();
  const match = useCallback((s: string) => !needle || s.toLowerCase().includes(needle), [needle]);
  const events = useMemo(() => (near?.events || []).filter((e) => (kind === "All" || (kind !== "Holidays" && kindOf(e) === kind)) && (match(e.name) || match(e.venue))), [near, kind, match]);
  const shownHolidays = useMemo(() => (kind === "All" || kind === "Holidays" ? holidays.filter((h) => match(h.name)) : []), [holidays, kind, match]);
  const byDay = useMemo(() => { const m = new Map<string, NearEvent[]>(); events.forEach((e) => m.set(e.date, [...(m.get(e.date) || []), e])); m.forEach((v) => v.sort(byTime)); return m; }, [events]);
  const hByDay = useMemo(() => { const m = new Map<string, Holiday[]>(); shownHolidays.forEach((h) => m.set(h.date, [...(m.get(h.date) || []), h])); return m; }, [shownHolidays]);
  const counts = useMemo(() => { const c: Record<string, number> = {}; (near?.events || []).forEach((e) => { c[kindOf(e)] = (c[kindOf(e)] || 0) + 1; }); c.Holidays = holidays.length; return c; }, [near, holidays]);

  const thisMonth = new Date(); thisMonth.setDate(1); thisMonth.setHours(0, 0, 0, 0);
  const lastMonth = new Date(thisMonth); lastMonth.setMonth(lastMonth.getMonth() + 5);
  const canPrev = month > thisMonth, canNext = month < lastMonth;
  const showMonth = (k: string) => { const m = new Date(+k.slice(0, 4), +k.slice(5, 7) - 1, 1); if (m < thisMonth || m > lastMonth) return false; if (+m !== +month) { setDir(m > month ? 1 : -1); setMonth(m); } return true; };
  const go = (n: 1 | -1) => { const m = new Date(month); m.setMonth(m.getMonth() + n); if (m < thisMonth || m > lastMonth) return; setDir(n); setMonth(m); };

  // Open on the first day that has something, once events arrive.
  useEffect(() => { if (near?.events.length && !byDay.has(todayIso)) { const f = near.events[0].date; setPick(f); showMonth(f); } }, [near]); // eslint-disable-line react-hooks/exhaustive-deps

  const cells = useMemo(() => {
    const first = new Date(month), lead = (first.getDay() + 6) % 7, out: (Date | null)[] = Array(lead).fill(null);
    const n = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
    for (let i = 1; i <= n; i++) out.push(new Date(month.getFullYear(), month.getMonth(), i));
    while (out.length % 7) out.push(null);
    return out;
  }, [month]);
  const inMonth = events.filter((e) => e.date.startsWith(iso(month).slice(0, 7))).length;
  const dayEv = byDay.get(pick) || [], dayH = hByDay.get(pick) || [];
  const nextDay = useMemo(() => [...new Set([...byDay.keys(), ...hByDay.keys()])].filter((k) => k > pick && k >= todayIso).sort()[0], [byDay, hByDay, pick, todayIso]);

  const choose = (k: string, opts: { scroll?: boolean; focus?: boolean } = {}) => {
    if (!showMonth(k)) return;
    setPick(k); focusDay.current = !!opts.focus;
    // On a phone the day's events sit under the calendar: bring them into view.
    if (opts.scroll && window.innerWidth < 1000) requestAnimationFrame(() => panel.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
  };
  useEffect(() => { if (focusDay.current) { grid.current?.querySelector<HTMLButtonElement>(`[data-day="${pick}"]`)?.focus(); focusDay.current = false; } }, [pick, month]);
  const onGridKey = (e: React.KeyboardEvent) => {
    const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key as "ArrowLeft"];
    if (step) { e.preventDefault(); const k = addDays(pick, step); if (k >= iso(thisMonth)) choose(k, { focus: true }); return; }
    if (e.key === "PageUp" || e.key === "PageDown") { e.preventDefault(); go(e.key === "PageUp" ? -1 : 1); }
    if (e.key === "Home") { e.preventDefault(); choose(todayIso, { focus: true }); }
  };

  const copy = async (slug: string) => {
    try { await navigator.clipboard.writeText(`https://boutiquehotelscmo.com/stays/events/${slug}`); setCopied(slug); setTimeout(() => setCopied((c) => (c === slug ? null : c)), 1600); } catch {}
  };

  // List view: upcoming days in order, holidays mixed in.
  const listDays = useMemo(() => {
    const keys = [...new Set([...byDay.keys(), ...hByDay.keys()])].filter((k) => k >= todayIso).sort();
    let left = limit; const out: { day: string; h: Holiday[]; ev: NearEvent[] }[] = [];
    for (const k of keys) { if (left <= 0) break; const ev = (byDay.get(k) || []).slice(0, left); left -= ev.length; out.push({ day: k, h: hByDay.get(k) || [], ev }); }
    return out;
  }, [byDay, hByDay, limit, todayIso]);
  const listTotal = events.filter((e) => e.date >= todayIso).length;
  useEffect(() => setLimit(PAGE), [kind, needle]);

  const actions = (e: NearEvent) => (
    <div className="cal-act">
      {e.date >= todayIso && <button type="button" className="btn btn-sm btn-o" aria-label={`Create search ad for ${e.name}`} onClick={() => setAdEvent(e)}>Create search ad</button>}
      <Link href={eventEmailHref(e)} className="btn btn-sm btn-teal" aria-label={`Write an email about ${e.name}`}>Write email</Link>
      {e.publicSlug && <>
        <a href={`/stays/events/${e.publicSlug}?from=studio&back=/events`} target="_blank" rel="noopener" className="ov-ghost" aria-label={`Open the event page for ${e.name} in a new tab`}>Event page ↗</a>
        <button type="button" className="ov-ghost evx-copy" onClick={() => copy(e.publicSlug!)} aria-label={`Copy the event page link for ${e.name}`}>
          {copied === e.publicSlug ? "Copied" : "Copy link"}
        </button>
      </>}
    </div>
  );
  const when = (date: string) => { const by = sendBy(date), late = +by < Date.now(); return <span className={late ? "cal-when late" : "cal-when"}>{late ? "Send this week" : `Send by ${short(by)}`}</span>; };
  const meta = (e: NearEvent) => [clock(e.time), e.venue, e.miles != null ? distShort(e.miles, e.country) : ""].filter(Boolean).join(" · ");
  const noResults = !!near && (needle || kind !== "All") && events.length === 0 && shownHolidays.length === 0;

  return (
    <div className="evx">
      {adEvent && <SearchAd event={adEvent} onClose={() => setAdEvent(null)} />}
      <PageHeader kicker={near?.town ? `Near ${near.town}` : "Near you"} title="Events"
        status={near ? near.count ? <><b>{near.count}</b> upcoming events{near.refreshing ? " · Updating the calendar…" : needle || kind !== "All" ? <> · <b>{events.length + shownHolidays.length}</b> shown</> : null}</> : nearbyEmptyMessage(near.state) : "Loading events…"}
        actions={<><Link href="/events/partnerships" className="btn btn-sm">Event partnerships</Link>
          <Link href="/calendar" className="btn btn-o btn-sm">Holidays &amp; your dates</Link></>} />

      <div className="evx-bar">
        <div className="ev-filters evx-kinds" role="group" aria-label="Filter by type">
          {kinds.map((k) => <button key={k} type="button" className="ev-filter" aria-pressed={kind === k} onClick={() => setKind(k)}>{k !== "All" && <i className={dot(k)} aria-hidden />}{k}{k !== "All" && near ? <em>{counts[k] || 0}</em> : null}</button>)}
        </div>
        <div className="evx-tools">
          <label className="evx-search">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" aria-hidden><circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" /></svg>
            <span className="sr-only">Search events or venues</span>
            <input ref={search} type="search" value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => { if (e.key === "Escape") { setQ(""); e.currentTarget.blur(); } }} placeholder="Search events or venues" autoComplete="off" />
            {q ? <button type="button" className="evx-clear" onClick={() => { setQ(""); search.current?.focus(); }} aria-label="Clear search">×</button> : <kbd aria-hidden>/</kbd>}
          </label>
          <div className="ev-filters evx-view" role="group" aria-label="View">
            {(["calendar", "list"] as const).map((v) => (
              <button key={v} type="button" className="ev-filter" aria-pressed={view === v} onClick={() => pickView(v)} aria-label={v === "calendar" ? "Calendar view" : "List view"}>
                {v === "calendar"
                  ? <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M4 6h16v15H4zM4 10h16M8 3v4M16 3v4" /></svg>
                  : <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden><path d="M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01" /></svg>}
                <span className="evx-vl">{v === "calendar" ? "Calendar" : "List"}</span>
              </button>
            ))}
          </div>
        </div>
      </div>

      {near?.state === "needs-location" && !near.events.length ? (
        <div className="card evx-empty">
          <span className="evx-ic" aria-hidden><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="M4 6h16v15H4zM4 10h16M8 3v4M16 3v4" /></svg></span>
          <b>Add your hotel location</b>
          <span>Event Radar uses your town and country to find venues nearby.</span>
          <Link href="/hotel-page" className="btn btn-teal btn-sm">Edit hotel location</Link>
        </div>
      ) : noResults ? (
        <div className="card evx-empty">
          <b>No matches{needle ? <> for “{q.trim()}”</> : null}</b>
          <span>Try another name or venue, or show every type.</span>
          <button type="button" className="btn btn-o btn-sm" onClick={() => { setQ(""); setKind("All"); }}>Clear filters</button>
        </div>
      ) : view === "list" ? (
        <section className="card evx-list" aria-label="Upcoming events" aria-busy={!near}>
          {!near ? <div className="evx-sk">{Array.from({ length: 6 }, (_, i) => <span key={i} className="ov-sk" style={{ height: 64 }} />)}</div> : listDays.length === 0 ? (
            <div className="evx-empty in"><b>{nearbyEmptyMessage(near.state)}</b></div>
          ) : (
            <>
              {listDays.map(({ day, h, ev }) => (
                <div key={day} className="evx-day">
                  <h2 className="evx-dh"><span>{day === todayIso ? "Today" : day === addDays(todayIso, 1) ? "Tomorrow" : dayLabel(day, { weekday: "long" })}</span>{dayLabel(day, { month: "long", day: "numeric" })}<em>{ev.length + h.length}</em></h2>
                  <ul>
                    {h.map((x) => (
                      <li key={x.name} className="evx-row">
                        <span className="evx-time">All day</span>
                        <span className="evx-main"><span className="cal-tag hol"><i />Holiday</span><b>{x.name}</b></span>
                        <span className="evx-side"><Link href={`/campaigns/new?occasion=${encodeURIComponent(x.name)}`} className="btn btn-sm btn-teal">Write email</Link></span>
                      </li>
                    ))}
                    {ev.map((e) => (
                      <li key={e.slug} className="evx-row">
                        <span className="evx-time ov-num">{clock(e.time) || "TBA"}</span>
                        <span className="evx-main">
                          <span className="cal-top"><span className={`cal-tag ${dot(kindOf(e))}`}><i />{kindOf(e)}</span>{when(e.date)}</span>
                          <b title={e.name}>{e.name}</b>
                          <span className="cal-meta" title={e.venue}>{[e.venue, e.miles != null ? distShort(e.miles, e.country) : ""].filter(Boolean).join(" · ")}</span>
                        </span>
                        <div className={`evx-side ${adStyles.eventActions}`}>{actions(e)}</div>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
              {listTotal > limit && <div className="evx-more"><button type="button" className="btn btn-o btn-sm" onClick={() => setLimit((l) => l + PAGE)}>Show more <span className="ov-num">({listTotal - limit} left)</span></button></div>}
            </>
          )}
        </section>
      ) : (
        <div className="cal-wrap">
          <section className="card cal" aria-label="Events calendar">
            <div className="cal-head">
              <button type="button" className="cal-nav" onClick={() => go(-1)} disabled={!canPrev} aria-label="Previous month">‹</button>
              <div className="evx-mh">
                <h2 key={iso(month)} className="cal-month" aria-live="polite">{month.toLocaleDateString("en-US", { month: "long", year: "numeric" })}</h2>
                <span className="muted" style={{ fontSize: 13 }}>{near ? `${inMonth} event${inMonth === 1 ? "" : "s"}` : " "}</span>
              </div>
              <span className="evx-navr">
                {(pick !== todayIso || +month !== +thisMonth) && <button type="button" className="ov-ghost evx-today" onClick={() => choose(todayIso)}>Today</button>}
                <button type="button" className="cal-nav" onClick={() => go(1)} disabled={!canNext} aria-label="Next month">›</button>
              </span>
            </div>
            <div className="cal-week" aria-hidden>{WEEK.map((w) => <span key={w}>{w}</span>)}</div>
            <div ref={grid} key={iso(month)} className={`cal-grid ${dir > 0 ? "fwd" : "back"}`} role="group" aria-label="Days. Use the arrow keys to move between days, Page Up and Page Down to change month." onKeyDown={onGridKey}>
              {cells.map((c, i) => {
                if (!c) return <span key={`x${i}`} className="cal-cell empty" aria-hidden />;
                const k = iso(c), ev = byDay.get(k) || [], hs = hByDay.get(k) || [], past = k < todayIso;
                return (
                  <button key={k} data-day={k} type="button" tabIndex={pick === k ? 0 : -1}
                    className={`cal-cell${k === todayIso ? " today" : ""}${pick === k ? " on" : ""}${past ? " past" : ""}${ev.length || hs.length ? " has" : ""}`}
                    onClick={() => choose(k, { scroll: true })} aria-pressed={pick === k}
                    aria-label={`${dayLabel(k, { weekday: "long", month: "long", day: "numeric" })}: ${ev.length ? `${ev.length} event${ev.length === 1 ? "" : "s"}` : "no events"}${hs.length ? `, ${hs.map((h) => h.name).join(", ")}` : ""}`}
                    title={hs.length ? hs.map((h) => h.name).join(", ") : undefined}
                    style={{ animationDelay: `${(i % 7) * 0.015 + Math.floor(i / 7) * 0.03}s` }}>
                    <span className="cal-n">{c.getDate()}</span>
                    {!near ? <span className="ov-sk evx-csk" /> : (
                      <span className="cal-chips">
                        {hs.slice(0, 1).map((h) => <span key={h.name} className="cal-chip hol">{h.name}</span>)}
                        {ev.length > 0 && <span className="cal-count"><b>{ev.length}</b><span className="evx-cw"> event{ev.length === 1 ? "" : "s"}</span></span>}
                        {(ev.length > 0 || hs.length > 0) && <span className="evx-bars" aria-hidden>{hs.length > 0 && <i className="hol" style={{ flex: 1 }} />}{(["Sports", "Music", "Arts & theatre"] as const).map((k2) => { const n = ev.filter((e) => kindOf(e) === k2).length; return n ? <i key={k2} className={dot(k2)} style={{ flex: n }} /> : null; })}</span>}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
            <div className="cal-key" aria-hidden><span><i className="sp" />Sports</span><span><i className="mu" />Music</span><span><i className="ar" />Arts &amp; theatre</span><span><i className="hol" />Holidays &amp; your dates</span></div>
          </section>

          <aside ref={panel} key={pick} className="card cal-day" data-lenis-prevent aria-live="polite" aria-label={`Events on ${dayLabel(pick, { month: "long", day: "numeric" })}`}>
            <div className="cal-dayhd"><h2 className="cal-dayh">{dayLabel(pick, { weekday: "long", month: "long", day: "numeric" })}</h2><span className="ov-sub" style={{ margin: 0 }}>{pick === todayIso ? "Today · " : ""}{dayEv.length + dayH.length} on this day</span></div>
            {!near ? <div className="evx-sk" style={{ padding: "14px 0 0" }}>{[0, 1, 2].map((i) => <span key={i} className="ov-sk" style={{ height: 96 }} />)}</div> : dayEv.length + dayH.length === 0 ? (
              <div className="evx-none">
                <span>Nothing on this day.</span>
                {nextDay && <button type="button" className="ov-ghost" onClick={() => choose(nextDay)}>Next: {dayLabel(nextDay, { weekday: "short", month: "short", day: "numeric" })} →</button>}
              </div>
            ) : (
              <div className="cal-list">
                {dayH.map((h, i) => (
                  <div key={h.name} className="cal-item" style={{ animationDelay: `${i * 0.05}s` }}>
                    <span className="cal-tag hol"><i />Holiday</span>
                    <b>{h.name}</b>
                    <div className="cal-act"><Link href={`/campaigns/new?occasion=${encodeURIComponent(h.name)}`} className="btn btn-sm btn-teal">Write email</Link></div>
                  </div>
                ))}
                {dayEv.map((e, i) => (
                  <div key={e.slug} className="cal-item" style={{ animationDelay: `${(dayH.length + i) * 0.05}s` }}>
                    <span className="cal-top"><span className={`cal-tag ${dot(kindOf(e))}`}><i />{kindOf(e)}</span>{when(e.date)}</span>
                    <b title={e.name}>{e.name}</b>
                    <span className="cal-meta">{meta(e)}</span>
                    {actions(e)}
                  </div>
                ))}
              </div>
            )}
          </aside>
        </div>
      )}
    </div>
  );
}
