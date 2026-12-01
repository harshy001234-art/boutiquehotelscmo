"use client";
import Link from "next/link";
import { useMemo, useRef, useState } from "react";
import type { NearEvent } from "@/lib/useDemand";
import { eventEmailHref } from "@/lib/useDemand";
import { distShort } from "@/lib/stays";
import { clock, dayLabel } from "@/components/home/HomeBits";

const n = (v: number) => v.toLocaleString("en-US");
const monthName = (m: string, long = false) => new Date(`${m}-15T12:00:00Z`).toLocaleDateString("en-US", { month: long ? "long" : "short", timeZone: "UTC" });

/* ---------- KPI strip ---------- */
export type Metric = { label: string; value: number | null; delta?: string | null; up?: boolean; foot: React.ReactNode; spark?: number[]; href: string };

function Spark({ data }: { data: number[] }) {
  const max = Math.max(...data, 1);
  const pts = data.map((v, i) => `${(i * 84) / Math.max(1, data.length - 1)},${26 - (v / max) * 22}`).join(" ");
  const flat = !data.some(Boolean);
  return <svg width="84" height="28" viewBox="0 0 84 28" aria-hidden className={flat ? "ov-spark flat" : "ov-spark"}><polyline points={pts} fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg>;
}

export function KpiStrip({ items }: { items: Metric[] }) {
  return (
    <section className="ov-card ov-kpis" aria-label="Key numbers" style={{ gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))` }}>
      {items.map((k) => (
        <Link key={k.label} href={k.href} className="ov-kpi">
          <span className="ov-kpi-h"><span>{k.label}</span>{k.delta && <span className={k.up === false ? "ov-delta down" : "ov-delta"}>{k.delta}</span>}</span>
          <span className="ov-kpi-v"><span className={k.value == null ? "ov-num none" : "ov-num"}>{k.value == null ? "—" : n(k.value)}</span>{k.spark && <Spark data={k.spark} />}</span>
          <span className="ov-kpi-f">{k.foot}</span>
        </Link>
      ))}
    </section>
  );
}

/* ---------- Booking clicks chart ---------- */
type Month = { month: string; clicks: number; event: number };
const smooth = (p: [number, number][]) => p.reduce((d, [x, y], i) => { if (!i) return `M${x} ${y}`; const [px, py] = p[i - 1]; const cx = (px + x) / 2; return `${d} C${cx} ${py} ${cx} ${y} ${x} ${y}`; }, "");
/** A round axis top that splits into 4 even steps (4 → 1,2,3,4; 160 → 40,80,120,160). */
const niceTop = (v: number) => { const raw = Math.max(v, 1) / 4; const p = Math.pow(10, Math.floor(Math.log10(raw))); const m = raw / p; const step = Math.max(1, (m <= 1 ? 1 : m <= 2 ? 2 : m <= 2.5 ? 2.5 : m <= 5 ? 5 : 10) * p); return step * 4; };

export function ClicksChart({ months }: { months: Month[] }) {
  const [range, setRange] = useState<6 | 12>(6);
  const [hover, setHover] = useState<number | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const rows = months.slice(-range);
  const prevRows = months.length >= range * 2 ? months.slice(-range * 2, -range) : null;
  const total = rows.reduce((a, r) => a + r.clicks, 0);
  const prevTotal = prevRows ? prevRows.reduce((a, r) => a + r.clicks, 0) : 0;
  const change = prevRows && prevTotal ? Math.round(((total - prevTotal) / prevTotal) * 100) : null;
  const top = niceTop(Math.max(...rows.map((r) => r.clicks), ...(prevRows || []).map((r) => r.clicks), 1));
  const W = 600, H = 220;
  const pts = rows.map((r, i): [number, number] => [(i * W) / Math.max(1, rows.length - 1), H - (r.clicks / top) * H]);
  const line = smooth(pts);
  const prev = prevRows ? smooth(prevRows.map((r, i): [number, number] => [(i * W) / Math.max(1, prevRows.length - 1), H - (r.clicks / top) * H])) : "";
  const shown = hover ?? rows.length - 1;
  const at = pts[shown];
  const move = (e: React.PointerEvent) => {
    const r = box.current?.getBoundingClientRect(); if (!r) return;
    setHover(Math.max(0, Math.min(rows.length - 1, Math.round(((e.clientX - r.left) / r.width) * (rows.length - 1)))));
  };
  const empty = !total;
  return (
    <section className="ov-card ov-chart">
      <div className="ov-head">
        <div><h2 className="ov-h">Booking clicks</h2><p className="ov-sub">Travellers sent to your booking engine</p></div>
        <div className="ov-seg" role="group" aria-label="Range">{([6, 12] as const).map((v) => <button key={v} type="button" aria-pressed={range === v} onClick={() => { setRange(v); setHover(null); }}>{v}m</button>)}</div>
      </div>
      <div className="ov-total"><span className="ov-num">{n(total)}</span><span className="ov-sub">{empty ? "No clicks yet. They show here as travellers find your page." : <>click{total === 1 ? "" : "s"} in {range} months{change != null && <> · <b className={change >= 0 ? "ov-up" : "ov-down"}>{change >= 0 ? "+" : ""}{change}%</b> vs previous {range}</>}</>}</span></div>
      <div className="ov-plot" ref={box} onPointerMove={move} onPointerLeave={() => setHover(null)}>
        {[0, 1, 2, 3, 4].map((i) => <div key={i} className="ov-grid" style={{ top: `${(i / 4) * 100}%` }}><span>{n(top - (top / 4) * i)}</span></div>)}
        <svg width="100%" height={H} viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" role="img" aria-label={`Booking clicks by month: ${rows.map((r) => `${monthName(r.month)} ${r.clicks}`).join(", ")}`} key={range}>
          <defs><linearGradient id="ovfill" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#003d3d" stopOpacity=".14" /><stop offset="1" stopColor="#003d3d" stopOpacity="0" /></linearGradient></defs>
          {!empty && <path className="ov-area" d={`${line} L${W} ${H} L0 ${H} Z`} fill="url(#ovfill)" />}
          {prev && <path d={prev} fill="none" stroke="#b9c2c0" strokeWidth="1.6" strokeDasharray="4 4" vectorEffect="non-scaling-stroke" />}
          <path className="ov-line" d={line} fill="none" stroke="#003d3d" strokeWidth="2" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
          {at && <line x1={at[0]} x2={at[0]} y1="0" y2={H} stroke="#0b1f1f" strokeOpacity=".16" vectorEffect="non-scaling-stroke" />}
        </svg>
        {at && <span className="ov-dot" style={{ left: `${(at[0] / W) * 100}%`, top: `${(at[1] / H) * 100}%` }} />}
        {at && <div className="ov-tip" style={{ left: `clamp(70px, ${(at[0] / W) * 100}%, calc(100% - 70px))` }}><span>{monthName(rows[shown].month, true)}</span><b>{n(rows[shown].clicks)} click{rows[shown].clicks === 1 ? "" : "s"}{rows[shown].event ? ` · ${n(rows[shown].event)} from events` : ""}</b></div>}
      </div>
      <div className="ov-x">{rows.map((r, i) => <span key={r.month} className={i === shown ? "on" : undefined}>{monthName(r.month)}</span>)}</div>
      {prev && <div className="ov-legend"><span><i className="solid" />This period</span><span><i className="dash" />Previous {range} months</span></div>}
    </section>
  );
}

/* ---------- Sources ---------- */
export function Sources({ sources, slug }: { sources: { event: number; page: number; other: number }; slug: string | null }) {
  const rows = [["Hotel page", sources.page, "#003d3d"], ["Event pages", sources.event, "#5aa38a"], ["Blog & search", sources.other, "#b9d9cc"]] as const;
  const tot = rows.reduce((a, r) => a + r[1], 0);
  return (
    <section className="ov-card ov-pad ov-col">
      <h2 className="ov-h">Where clicks come from</h2>
      <p className="ov-sub">This month</p>
      <div className="ov-stack" aria-hidden>{tot ? rows.map(([l, v, c]) => v ? <span key={l} style={{ width: `${(v / tot) * 100}%`, background: c }} /> : null) : null}</div>
      <div>
        {rows.map(([l, v, c]) => (
          <div key={l} className="ov-src"><i style={{ background: c }} /><span>{l}</span><b className="ov-num">{n(v)}</b><em className="ov-num">{tot ? Math.round((v / tot) * 100) : 0}%</em></div>
        ))}
      </div>
      {slug && <a href={`/stays/hotel/${slug}`} target="_blank" rel="noopener" className="ov-link" style={{ marginTop: "auto", paddingTop: 14 }}>View hotel page ↗</a>}
    </section>
  );
}

/* ---------- Demand table ---------- */
const kind = (s: string) => { const t = s.toLowerCase(); return t.includes("sport") ? "Sports" : t.includes("music") ? "Music" : t.includes("art") || t.includes("theat") ? "Theatre" : t.includes("film") ? "Film" : s ? s.split(/[\s&]/)[0] : "Event"; };
export function DemandTable({ events, count, ready, live }: { events: NearEvent[]; count: number; ready: boolean; live: boolean }) {
  const rows = useMemo(() => events.slice(0, 6), [events]);
  return (
    <section className="ov-card ov-table">
      <div className="ov-head ov-pad" style={{ paddingBottom: 14 }}>
        <div><h2 className="ov-h">Demand nearby</h2><p className="ov-sub">{count ? <><span className="ov-num">{n(count)}</span> events near you in the next 90 days</> : live ? "Finding events near you. New ones show up within a day." : "Publish your hotel page to start tracking events."}</p></div>
        <Link href="/events" className="ov-link">Open calendar →</Link>
      </div>
      {!ready ? <div className="ov-skel" /> : rows.length > 0 && (
        <div style={{ overflowX: "auto" }}>
          <table>
            <thead><tr><th>Date</th><th>Event</th><th>Venue</th><th style={{ textAlign: "right" }}>Distance</th><th /></tr></thead>
            <tbody>
              {rows.map((e) => (
                <tr key={e.slug}>
                  <td className="ov-num ov-dim" style={{ whiteSpace: "nowrap" }}>{dayLabel(e.date)}{e.time ? ` · ${clock(e.time)}` : ""}</td>
                  <td><a href={`/stays/events/${e.slug}`} target="_blank" rel="noopener" className="ov-ev">{e.name}</a><span className="ov-tag">{kind(e.segment)}</span></td>
                  <td className="ov-dim">{e.venue}</td>
                  <td className="ov-num ov-dim" style={{ textAlign: "right", whiteSpace: "nowrap" }}>{e.miles != null ? distShort(e.miles, e.country) : "—"}</td>
                  <td style={{ textAlign: "right" }}><Link href={eventEmailHref(e)} className="ov-ghost">Draft email</Link></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

/* ---------- Setup / to-do ---------- */
export type Step = { title: string; sub: string; href: string; done?: boolean; hot?: boolean };
export function SetupCard({ steps, todos }: { steps: Step[]; todos: Step[] }) {
  const done = steps.filter((s) => s.done).length;
  const setup = done < steps.length;
  const list = setup ? steps : todos;
  return (
    <section className="ov-card ov-pad">
      <div className="ov-head" style={{ alignItems: "baseline" }}><h2 className="ov-h">{setup ? "Setup" : "To do"}</h2>{setup ? <span className="ov-sub ov-num">{done} of {steps.length}</span> : todos.length ? <span className="ov-sub ov-num">{todos.length}</span> : null}</div>
      {setup && <div className="ov-prog" aria-hidden><i style={{ width: `${(done / steps.length) * 100}%` }} /></div>}
      {list.length === 0 ? <p className="ov-sub" style={{ marginTop: 12 }}>You're all caught up.</p> : (
        <div className="ov-steps">
          {list.map((s) => (
            <Link key={s.title} href={s.href} className={s.done ? "ov-step done" : "ov-step"}>
              <span className={s.done ? "ov-tick on" : s.hot ? "ov-tick hot" : "ov-tick"} aria-hidden>{s.done && <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12l5 5 9-10" /></svg>}</span>
              <span className="ov-step-t"><b>{s.title}</b><span>{s.sub}</span></span>
              {!s.done && <span className="ov-chev" aria-hidden>›</span>}
            </Link>
          ))}
        </div>
      )}
    </section>
  );
}
