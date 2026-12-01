"use client";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { distShort } from "@/lib/stays";
import { eventEmailHref, type NearEvent } from "@/lib/useDemand";

const reduce = () => typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

/** Counts up from 0 the first time a number appears, then eases to new values. */
export function CountUp({ value, suffix = "" }: { value: number; suffix?: string }) {
  const [v, setV] = useState(0);
  const from = useRef(0);
  useEffect(() => {
    if (reduce()) { setV(value); from.current = value; return; }
    const start = performance.now(), a = from.current, dur = 900;
    let raf = 0;
    const step = (t: number) => {
      const k = Math.min(1, (t - start) / dur), e = 1 - Math.pow(1 - k, 3);
      setV(Math.round(a + (value - a) * e));
      if (k < 1) raf = requestAnimationFrame(step); else from.current = value;
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [value]);
  return <>{v.toLocaleString("en-US")}{suffix}</>;
}

/** A trend line across the bottom of a card: it draws itself in, the area under it fades up, and the latest point pulses. */
let sparkId = 0;
export function Spark({ data }: { data: number[] }) {
  const [id] = useState(() => `sp${++sparkId}`);
  if (data.length < 2) return null;
  const w = 200, h = 40, max = Math.max(...data, 1);
  const pts = data.map((y, i) => [(i / (data.length - 1)) * w, h - 5 - (y / max) * (h - 12)]);
  const d = pts.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`).join(" ");
  const [lx, ly] = pts[pts.length - 1];
  return (
    <span className="db-spark-w">
      <svg className="db-spark" width="100%" height={h} viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" aria-hidden>
        <defs><linearGradient id={id} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="var(--fg)" stopOpacity=".22" /><stop offset="1" stopColor="var(--fg)" stopOpacity="0" /></linearGradient></defs>
        <path className="db-spark-a" d={`${d} L${w} ${h} L0 ${h}Z`} fill={`url(#${id})`} />
        <path className="db-spark-l" d={d} pathLength={1} fill="none" stroke="var(--fg)" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      <i className="db-spark-dot" style={{ left: `${(lx / w) * 100}%`, top: `${(ly / h) * 100}%` }} aria-hidden />
    </span>
  );
}

export type Kpi = { label: string; value: number; suffix?: string; note: React.ReactNode; delta?: { text: string; up: boolean | null }; spark?: number[]; href: string; hint?: string;
  /** No data yet: a calm line instead of a big 0, with the next step as a button (or a scanning animation while we look). */
  empty?: { text: string; cta?: string; loading?: boolean; good?: boolean } };
const TONES = ["mint", "lime", "lav", "blush", "butter", "leaf"];
export function KpiCard({ k, i }: { k: Kpi; i: number }) {
  return (
    <Link href={k.href} className={`db-kpi t-${TONES[i % TONES.length]}`} style={{ animationDelay: `${i * 0.06}s` }}>
      <span className="db-kpi-h"><span className="db-kpi-l">{k.label}</span>{k.delta && <span className={`db-pill ${k.delta.up === false ? "down" : ""}`}>{k.delta.text}</span>}</span>
      {k.empty ? (
        <span className={`db-kpi-e${k.empty.good ? " good" : ""}`}>
          {k.empty.loading ? <span className="db-scan" aria-hidden><i /><i /><i /></span> : k.empty.good ? <span className="db-ok" aria-hidden>✓</span> : null}
          {k.empty.text}
        </span>
      ) : <span className="db-kpi-v"><CountUp value={k.value} suffix={k.suffix} /></span>}
      {k.hint && <span className="db-kpi-hint">{k.hint}</span>}
      <span className="db-kpi-f">
        {k.empty?.cta ? <span className="db-cta">{k.empty.cta}<span aria-hidden>→</span></span> : k.spark && !k.empty ? <Spark data={k.spark} /> : <span className="db-kpi-n">{k.note}</span>}
      </span>
    </Link>
  );
}

const monthName = (m: string, long = false) => new Date(`${m}-15T12:00:00Z`).toLocaleDateString("en-US", { month: long ? "long" : "short", timeZone: "UTC" });

/** Travellers sent to the booking page, month by month. */
export function TravellersChart({ months, live }: { months: { month: string; clicks: number; event: number }[]; live: boolean }) {
  const [range, setRange] = useState<6 | 12>(6);
  const [hover, setHover] = useState<number | null>(null);
  const rows = months.slice(-range);
  const max = Math.max(...rows.map((r) => r.clicks), 4);
  const top = Math.ceil(max / 4) * 4;
  const cur = rows[rows.length - 1]?.clicks || 0, prev = rows[rows.length - 2]?.clicks || 0;
  const empty = rows.every((r) => !r.clicks);
  const delta = prev ? Math.round(((cur - prev) / prev) * 100) : null;
  const shown = hover ?? rows.length - 1;
  return (
    <section className="card db-chart">
      <div className="db-head">
        <div>
          <span className="db-kicker">Travellers to your booking page</span>
          <div style={{ display: "flex", alignItems: "baseline", gap: 10, flexWrap: "wrap" }}>
            {!empty && <span className="db-big"><CountUp value={cur} /></span>}
            {!empty && <span className="muted" style={{ fontSize: 13 }}>this month{delta !== null && <> · <span className={`db-delta ${delta >= 0 ? "up" : "down"}`}>{delta >= 0 ? "▲" : "▼"} {Math.abs(delta)}% vs {monthName(rows[rows.length - 2].month)}</span></>}</span>}
          </div>
        </div>
        <div className="db-seg" role="group" aria-label="Range">
          {[6, 12].map((n) => <button key={n} type="button" aria-pressed={range === n} onClick={() => setRange(n as 6 | 12)}>{n}m</button>)}
        </div>
      </div>
      <div className="db-plot" onMouseLeave={() => setHover(null)}>
        {!empty && <div className="db-grid" aria-hidden>{[top, top / 2, 0].map((g) => <span key={g}><i>{g}</i></span>)}</div>}
        <div className="db-bars" key={range}>
          {rows.map((r, i) => {
            const isCur = i === rows.length - 1;
            return (
              <button key={r.month} type="button" className={`db-bar${isCur ? " cur" : ""}${hover === i ? " on" : ""}`} onMouseEnter={() => setHover(i)} onFocus={() => setHover(i)} aria-label={`${monthName(r.month, true)}: ${r.clicks} travellers`}>
                <span className={empty ? "db-fill ghost" : "db-fill"} style={{ height: `${empty ? [34, 52, 40, 64, 48, 72, 44, 58, 38, 66, 50, 80][i % 12] : Math.max(2, (r.clicks / top) * 100)}%`, animationDelay: `${i * 0.05}s` }} />
                <span className="db-x">{monthName(r.month)}</span>
              </button>
            );
          })}
        </div>
        {!empty && <div className="db-tip" style={{ left: `clamp(120px, ${((shown + 0.5) / rows.length) * 100}%, calc(100% - 120px))` }}><b>{monthName(rows[shown].month, true)}</b> · {rows[shown].clicks} traveller{rows[shown].clicks === 1 ? "" : "s"}{rows[shown].event ? ` · ${rows[shown].event} from events` : ""}</div>}
        {empty && <div className="db-empty"><span className="db-scan" aria-hidden><i /><i /><i /></span><span className="muted">{live ? "Your first traveller appears here" : "Publish your page to start"}</span></div>}
      </div>
    </section>
  );
}

export function SourcesCard({ sources, total, slug }: { sources: { event: number; page: number; other: number }; total: number; slug: string | null }) {
  const rows = [["Event pages", sources.event], ["Your hotel page", sources.page], ["Blog & other", sources.other]] as const;
  return (
    <section className="card db-card">
      <div className="db-head"><div><h2 className="db-h">Where travellers come from</h2></div>{slug && <a href={`/stays/hotel/${slug}`} target="_blank" rel="noopener" className="db-link">View my page ↗</a>}</div>
      <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
        {rows.map(([l, n], i) => {
          const pct = total ? Math.round((n / total) * 100) : 0;
          return (
            <div key={l} className="db-src">
              <div><span>{l}</span><span><b>{n}</b>{total ? <span className="muted"> · {pct}%</span> : null}</span></div>
              <div className="db-track"><i style={{ width: `${pct}%`, animationDelay: `${0.15 + i * 0.1}s`, background: ["#66e0e8", "#a8e6a8", "#d9b8e8"][i] }} /></div>
            </div>
          );
        })}
      </div>
    </section>
  );
}

export type Todo = { title: string; sub: string; href: string; tone: "warn" | "hot" | "calm" };
export function AttentionCard({ items, calm }: { items: Todo[]; calm: React.ReactNode }) {
  return (
    <section className="card db-card">
      <div className="db-head"><div><h2 className="db-h">Needs your attention{items.length ? <span className="db-count">{items.length}</span> : null}</h2></div></div>
      {items.length === 0 ? <div className="db-calm"><span className="db-check" aria-hidden>✓</span><div><b>You&apos;re all caught up</b><div className="muted" style={{ fontSize: 13.5 }}>{calm}</div></div></div> : (
        <div style={{ display: "flex", flexDirection: "column" }}>
          {items.slice(0, 4).map((t, i) => (
            <Link key={t.title} href={t.href} className="db-todo" style={{ animationDelay: `${0.1 + i * 0.07}s` }}>
              <span className={`db-dot ${t.tone}`} aria-hidden />
              <span style={{ flex: 1, minWidth: 0 }}><b>{t.title}</b></span>
              <span className="db-arrow" aria-hidden>→</span>
            </Link>
          ))}
        </div>
      )}
    </section>
  );
}

const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
export const dayLabel = (d: string, o: Intl.DateTimeFormatOptions = { month: "short", day: "numeric" }) => new Date(`${d}T12:00:00Z`).toLocaleDateString("en-US", { ...o, timeZone: "UTC" });
export const clock = (t: string | null) => { if (!t) return ""; const [h, m] = t.split(":").map(Number); return `${((h + 11) % 12) + 1}${m ? `:${String(m).padStart(2, "0")}` : ""}${h < 12 ? "am" : "pm"}`; };

/** The next two weeks of events, a day strip on top and the events under it, each with Write email. */
export function UpcomingCard({ events, ready, live }: { events: NearEvent[]; ready: boolean; live: boolean }) {
  const days = useMemo(() => Array.from({ length: 7 }, (_, i) => { const d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() + i); return d; }), []);
  const byDay = useMemo(() => { const m = new Map<string, NearEvent[]>(); events.forEach((e) => m.set(e.date, [...(m.get(e.date) || []), e])); return m; }, [events]);
  const [pick, setPick] = useState<string | null>(null);
  const list = pick ? byDay.get(pick) || [] : events.slice(0, 5);
  return (
    <section className="card db-card">
      <div className="db-head"><div><h2 className="db-h">Coming up near you</h2></div><Link href="/events" className="db-link">Open calendar →</Link></div>
      <div className="db-days" role="tablist" aria-label="Next seven days">
        {days.map((d, i) => {
          const k = iso(d), n = byDay.get(k)?.length || 0;
          return (
            <button key={k} type="button" role="tab" aria-selected={pick === k} className={`db-day${n ? " has" : ""}`} onClick={() => setPick(pick === k ? null : k)} style={{ animationDelay: `${i * 0.025}s` }}>
              <span>{i === 0 ? "Today" : d.toLocaleDateString("en-US", { weekday: "short" })}</span><b>{d.getDate()}</b><i>{n ? Array.from({ length: Math.min(n, 3) }, (_, j) => <em key={j} />) : null}</i>
            </button>
          );
        })}
      </div>
      {!ready ? <div className="db-skel" /> : list.length === 0 ? (
        <p className="muted" style={{ fontSize: 14, margin: "6px 0 0" }}>{!live ? "Publish your hotel page and we find events near you every day." : pick ? "Nothing on this day. Pick another, or open the calendar." : "Looking for events near you. New ones show up within a day."}</p>
      ) : (
        <div key={pick || "all"} style={{ display: "flex", flexDirection: "column" }}>
          {list.slice(0, 5).map((e, i) => (
            <div key={e.slug} className="db-ev" style={{ animationDelay: `${i * 0.05}s` }}>
              <span className="db-tile"><span>{dayLabel(e.date, { month: "short" })}</span><b>{new Date(`${e.date}T12:00:00Z`).getUTCDate()}</b></span>
              <span style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", gap: 2 }}>
                <a href={`/stays/events/${e.slug}`} target="_blank" rel="noopener" className="db-ev-n">{e.name}</a>
                <span className="muted" style={{ fontSize: 13, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{[e.venue, e.miles != null ? distShort(e.miles, e.country) : "", clock(e.time)].filter(Boolean).join(" · ")}</span>
              </span>
              <Link href={eventEmailHref(e)} className="btn btn-o btn-sm db-write">Write email</Link>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
