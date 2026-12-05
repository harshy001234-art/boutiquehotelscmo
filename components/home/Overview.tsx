"use client";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useAuth } from "@/lib/auth";
import { eventEmailHref, nearbyEmptyMessage, type Demand, type NearEvent } from "@/lib/useDemand";
import { distShort } from "@/lib/stays";
import { clock, dayLabel } from "@/components/home/HomeBits";

const n = (v: number) => v.toLocaleString("en-US");
const monthName = (m: string, long = false) => new Date(`${m}-15T12:00:00Z`).toLocaleDateString("en-US", { month: long ? "long" : "short", timeZone: "UTC" });

/* ---------- KPI strip ---------- */
export type Metric = { label: string; value: number | null; delta?: string | null; up?: boolean; foot: React.ReactNode; spark?: number[]; href: string; open?: () => void };

function Spark({ data }: { data: number[] }) {
  const max = Math.max(...data, 1);
  const pts = data.map((v, i) => `${(i * 84) / Math.max(1, data.length - 1)},${26 - (v / max) * 22}`).join(" ");
  const flat = !data.some(Boolean);
  return <svg width="84" height="28" viewBox="0 0 84 28" aria-hidden className={flat ? "ov-spark flat" : "ov-spark"}><polyline points={pts} fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg>;
}

export function KpiStrip({ items, loading = false }: { items: Metric[]; loading?: boolean }) {
  if (loading) return (
    <section className="ov-card ov-kpis" aria-label="Key numbers" aria-busy="true" style={{ gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))` }}>
      {items.map((k) => <div key={k.label} className="ov-kpi" data-tour-target={k.label === "Booking clicks" ? "booking-clicks" : undefined}><span className="ov-kpi-h"><span>{k.label}</span></span><span className="ov-sk" style={{ width: 64, height: 30 }} /><span className="ov-sk" style={{ width: "70%", height: 12 }} /></div>)}
    </section>
  );
  return (
    <section className="ov-card ov-kpis" aria-label="Key numbers" style={{ gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))` }}>
      {items.map((k) => {
        const body = <>
          <span className="ov-kpi-h"><span>{k.label}</span>{k.delta && <span className={k.up === false ? "ov-delta down" : "ov-delta"}>{k.delta}</span>}</span>
          <span className="ov-kpi-v"><span className={k.value == null ? "ov-num none" : "ov-num"}>{k.value == null ? "—" : n(k.value)}</span>{k.spark && <Spark data={k.spark} />}</span>
          <span className="ov-kpi-f">{k.foot}</span>
          <svg className="ov-kpi-go" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M7 17 17 7M9 7h8v8" /></svg>
        </>;
        return k.open
          ? <button key={k.label} type="button" className="ov-kpi" data-tour-target={k.label === "Booking clicks" ? "booking-clicks" : undefined} onClick={k.open} aria-haspopup="dialog" aria-label={`${k.label}: ${k.value == null ? "not available yet" : n(k.value)}. Open details`}>{body}</button>
          : <Link key={k.label} href={k.href} className="ov-kpi" data-tour-target={k.label === "Booking clicks" ? "booking-clicks" : undefined}>{body}</Link>;
      })}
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
  const W = 600, H = 190;
  const pts = rows.map((r, i): [number, number] => [(i * W) / Math.max(1, rows.length - 1), H - (r.clicks / top) * H]);
  const line = smooth(pts);
  const prev = prevRows ? smooth(prevRows.map((r, i): [number, number] => [(i * W) / Math.max(1, prevRows.length - 1), H - (r.clicks / top) * H])) : "";
  const shown = hover ?? rows.length - 1;
  const empty = !rows.some((r) => r.clicks) && !(prevRows || []).some((r) => r.clicks);
  // With no clicks yet, the reading only appears when someone points at the chart.
  const at = empty && hover == null ? undefined : pts[shown];
  const move = (e: React.PointerEvent) => {
    const r = box.current?.getBoundingClientRect(); if (!r) return;
    setHover(Math.max(0, Math.min(rows.length - 1, Math.round(((e.clientX - r.left) / r.width) * (rows.length - 1)))));
  };
  return (
    <section className="ov-card ov-chart">
      <div className="ov-head">
        <div><h2 className="ov-h">Booking clicks</h2><p className="ov-sub">Travellers sent to your booking engine</p></div>
        <div className="ov-seg" role="group" aria-label="Range">{([6, 12] as const).map((v) => <button key={v} type="button" aria-pressed={range === v} onClick={() => { setRange(v); setHover(null); }}>{v}m</button>)}</div>
      </div>
      <div className="ov-total"><span className="ov-num">{n(total)}</span><span className="ov-sub">{empty ? "No clicks yet. They show here as travellers find your page." : <>click{total === 1 ? "" : "s"} in {range} months{change != null && <> · <b className={change >= 0 ? "ov-up" : "ov-down"}>{change >= 0 ? "+" : ""}{change}%</b> vs previous {range}</>}</>}</span></div>
      <div className="ov-plot" ref={box} onPointerMove={move} onPointerLeave={() => setHover(null)} tabIndex={0} role="group" aria-label="Booking clicks chart. Use the left and right arrow keys to read each month."
        onKeyDown={(e) => { if (e.key === "ArrowLeft" || e.key === "ArrowRight") { e.preventDefault(); setHover(Math.max(0, Math.min(rows.length - 1, shown + (e.key === "ArrowLeft" ? -1 : 1)))); } else if (e.key === "Home") setHover(0); else if (e.key === "End") setHover(rows.length - 1); }}
        onBlur={() => setHover(null)}>
        {[0, 1, 2, 3, 4].map((i) => <div key={i} className="ov-grid" style={{ top: `${(i / 4) * 100}%` }}><span>{n(top - (top / 4) * i)}</span></div>)}
        <svg width="100%" height={H} viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" role="img" aria-label={`Booking clicks by month: ${rows.map((r) => `${monthName(r.month)} ${r.clicks}`).join(", ")}`} key={range}>
          <defs><linearGradient id="ovfill" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#003d3d" stopOpacity=".14" /><stop offset="1" stopColor="#003d3d" stopOpacity="0" /></linearGradient></defs>
          {!empty && <path className="ov-area" d={`${line} L${W} ${H} L0 ${H} Z`} fill="url(#ovfill)" />}
          {prev && <path d={prev} fill="none" stroke="#b9c2c0" strokeWidth="1.6" strokeDasharray="4 4" vectorEffect="non-scaling-stroke" />}
          <path className="ov-line" d={line} fill="none" stroke="#003d3d" strokeWidth="2" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
          {at && <line x1={at[0]} x2={at[0]} y1="0" y2={H} stroke="#0b1f1f" strokeOpacity=".16" vectorEffect="non-scaling-stroke" />}
        </svg>
        {at && <span className="ov-dot" style={{ left: `${(at[0] / W) * 100}%`, top: `${(at[1] / H) * 100}%` }} />}
        {at && <div className="ov-tip" aria-live="polite" style={{ left: `clamp(70px, ${(at[0] / W) * 100}%, calc(100% - 70px))` }}><span>{monthName(rows[shown].month, true)}</span><b>{n(rows[shown].clicks)} click{rows[shown].clicks === 1 ? "" : "s"}{rows[shown].event ? ` · ${n(rows[shown].event)} from events` : ""}</b></div>}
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
      <p className="ov-sub">{tot ? <>This month · <span className="ov-num">{n(tot)}</span> click{tot === 1 ? "" : "s"}</> : "This month · no clicks yet"}</p>
      <div className={tot ? "ov-stack" : "ov-stack empty"} aria-hidden>{tot ? rows.map(([l, v, c]) => v ? <span key={l} style={{ width: `${(v / tot) * 100}%`, background: c }} /> : null) : null}</div>
      <div>
        {rows.map(([l, v, c]) => (
          <div key={l} className="ov-src"><i style={{ background: c }} /><span>{l}</span><b className="ov-num">{n(v)}</b><em className="ov-num">{tot ? Math.round((v / tot) * 100) : 0}%</em></div>
        ))}
      </div>
      {slug && <a href={`/stays/hotel/${slug}?from=studio&back=/dashboard`} target="_blank" rel="noopener" className="ov-link ov-link-hit" style={{ marginTop: 10 }}>View hotel page ↗</a>}
    </section>
  );
}

/* ---------- Demand table ---------- */
const kind = (s: string) => { const t = s.toLowerCase(); return t.includes("sport") ? "Sports" : t.includes("music") ? "Music" : t.includes("art") || t.includes("theat") ? "Theatre" : t.includes("film") ? "Film" : s ? s.split(/[\s&]/)[0] : "Event"; };
export function DemandTable({ events, count, ready, state }: { events: NearEvent[]; count: number; ready: boolean; state?: Demand["eventState"] }) {
  const rows = useMemo(() => events.slice(0, 6), [events]);
  return (
    <section className="ov-card ov-table">
      <div className="ov-head ov-pad" style={{ paddingBottom: 14 }}>
        <div><h2 className="ov-h">Demand nearby</h2><p className="ov-sub">{count ? <><span className="ov-num">{n(count)}</span> upcoming events near you</> : "Search results for your hotel’s location"}</p></div>
        <Link href="/events" className="ov-link ov-link-hit">Open calendar →</Link>
      </div>
      {!ready ? <div className="ov-rows-sk" aria-busy="true">{[0, 1, 2, 3].map((i) => <span key={i} className="ov-sk" style={{ height: 40 }} />)}</div> : rows.length === 0 ? (
        <div className="ov-empty-row"><span>{nearbyEmptyMessage(state)}</span>{state === "needs-location" && <Link href="/hotel-page" className="ov-ghost">Edit location</Link>}</div>
      ) : (
        <div className="ov-tscroll">
          <table>
            <thead><tr><th className="ov-hide-s">Date</th><th>Event</th><th className="ov-hide-s">Venue</th><th className="ov-hide-s" style={{ textAlign: "right" }}>Distance</th><th><span className="sr-only">Action</span></th></tr></thead>
            <tbody>
              {rows.map((e) => (
                <tr key={e.slug}>
                  <td className="ov-num ov-dim ov-hide-s" style={{ whiteSpace: "nowrap" }}>{dayLabel(e.date)}{e.time ? ` · ${clock(e.time)}` : ""}</td>
                  <td className="ov-evc">{e.publicSlug ? <a href={`/stays/events/${e.publicSlug}?from=studio&back=/dashboard`} target="_blank" rel="noopener" className="ov-ev" title={e.name} aria-label={`${e.name}, open the event page in a new tab`}>{e.name}</a> : <span className="ov-ev" title={e.name}>{e.name}</span>}<span className="ov-evm"><span className="ov-tag">{kind(e.segment)}</span><span className="ov-mob">{[dayLabel(e.date), e.miles != null ? distShort(e.miles, e.country) : ""].filter(Boolean).join(" · ")}</span></span></td>
                  <td className="ov-dim ov-venue ov-hide-s" title={e.venue}>{e.venue}</td>
                  <td className="ov-num ov-dim ov-hide-s" style={{ textAlign: "right", whiteSpace: "nowrap" }}>{e.miles != null ? distShort(e.miles, e.country) : "—"}</td>
                  <td style={{ textAlign: "right" }}><Link href={eventEmailHref(e)} className="ov-ghost ov-ghost-s" aria-label={`Draft an email about ${e.name}`}>Draft email</Link></td>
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
export function SetupCard({ steps, todos, loading = false }: { steps: Step[]; todos: Step[]; loading?: boolean }) {
  if (loading) return <section className="ov-card ov-pad" aria-busy="true"><span className="ov-sk" style={{ width: 90, height: 16 }} /><div className="ov-rows-sk" style={{ padding: "16px 0 0" }}>{[0, 1, 2, 3].map((i) => <span key={i} className="ov-sk" style={{ height: 38 }} />)}</div></section>;
  const done = steps.filter((s) => s.done).length;
  const setup = done < steps.length;
  const list = setup ? steps : todos;
  return (
    <section className="ov-card ov-pad">
      <div className="ov-head" style={{ alignItems: "baseline" }}><h2 className="ov-h">{setup ? "Setup" : "To do"}</h2>{setup ? <span className="ov-sub ov-num">{done} of {steps.length}</span> : todos.length ? <span className="ov-sub ov-num">{todos.length}</span> : null}</div>
      {setup && <div className="ov-prog" role="progressbar" aria-label="Setup progress" aria-valuemin={0} aria-valuemax={steps.length} aria-valuenow={done}><i style={{ width: `${(done / steps.length) * 100}%` }} /></div>}
      {list.length === 0 ? <div className="ov-clear"><span aria-hidden>✓</span><b>You're all caught up</b><span>New enquiries, due emails and reviews show here.</span></div> : (
        <div className="ov-steps">
          {list.map((s, i) => (
            <Link key={s.title} href={s.href} className={s.done ? "ov-step done" : setup && i === list.findIndex((x) => !x.done) ? "ov-step next" : "ov-step"}>
              <span className={s.done ? "ov-tick on" : s.hot ? "ov-tick hot" : "ov-tick"} aria-hidden>{s.done && <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12l5 5 9-10" /></svg>}</span>
              <span className="ov-step-t"><b>{s.title}</b><span>{s.sub}</span></span>
              {!s.done && (setup && i === list.findIndex((x) => !x.done) ? <span className="ov-start">Start</span> : <span className="ov-chev" aria-hidden>›</span>)}
            </Link>
          ))}
        </div>
      )}
    </section>
  );
}

/* ---------- Coming up: next holidays and own dates ---------- */
export type Upcoming = { name: string; date: Date; sendBy: Date; mine?: boolean; sent?: boolean };
export function ComingUp({ items }: { items: Upcoming[] }) {
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const days = (d: Date) => Math.round((+d - +today) / 864e5);
  return (
    <section className="ov-card ov-pad">
      <div className="ov-head" style={{ alignItems: "baseline" }}><h2 className="ov-h">Coming up</h2><Link href="/calendar" className="ov-link ov-link-hit">All dates →</Link></div>
      {items.length === 0 ? <p className="ov-sub" style={{ marginTop: 10 }}>No holidays in the next few months. <Link href="/calendar" className="ov-link">Add your own date</Link></p> : (
        <ul className="ov-up">
          {items.map((o) => {
            const left = days(o.sendBy), late = left <= 0;
            return (
              <li key={o.name + +o.date}>
                <span className="ov-up-d" aria-hidden><b className="ov-num">{o.date.getDate()}</b><small>{o.date.toLocaleDateString("en-US", { month: "short" })}</small></span>
                <span className="ov-up-t"><b title={o.name}>{o.name}</b><span className={o.sent ? "ok" : late ? "late" : left <= 21 ? "soon" : undefined}>{o.sent ? "Email scheduled or sent" : late ? "Send now" : `Send in ${left} day${left === 1 ? "" : "s"}`}{o.mine ? " · your date" : ""}</span></span>
                {!o.sent && <Link href={`/campaigns/new?occasion=${encodeURIComponent(o.name)}`} className="ov-ghost ov-ghost-s" aria-label={`Write an email for ${o.name}`}>Write</Link>}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

/* ---------- Detail drawer for a metric ---------- */
type Click = { at: number; from: string; event: string | null; eventName: string | null };
const SRC: Record<string, string> = { event: "Event page", page: "Hotel page" };
function useClicks(open: boolean) {
  const { getToken } = useAuth();
  const [v, setV] = useState<Click[] | null>(null);
  useEffect(() => {
    if (!open || v) return;
    let live = true;
    (async () => {
      const r = await fetch("/api/stays", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action: "clicks", idToken: await getToken() }) }).catch(() => null);
      const j = r?.ok ? ((await r.json()) as { clicks: Click[] }) : { clicks: [] };
      if (live) setV(j.clicks);
    })();
    return () => { live = false; };
  }, [open, v, getToken]);
  return v;
}
const when = (t: number) => new Date(t).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });

export function MetricDrawer({ kind, onClose, eventsCount }: { kind: "clicks" | "events" | null; onClose: () => void; eventsCount: number }) {
  const clicks = useClicks(!!kind);
  const panel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!kind) return;
    const k = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", k);
    panel.current?.focus();
    return () => document.removeEventListener("keydown", k);
  }, [kind, onClose]);
  const days = useMemo(() => {
    const out = Array.from({ length: 30 }, (_, i) => { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - 29 + i); return { t: +d, n: 0 }; });
    (clicks || []).forEach((c) => { const i = out.findIndex((d, j) => c.at >= d.t && (j === 29 || c.at < out[j + 1].t)); if (i >= 0) out[i].n++; });
    return out;
  }, [clicks]);
  const top = useMemo(() => {
    const m = new Map<string, { name: string; n: number; last: number }>();
    (clicks || []).filter((c) => c.from === "event" && c.event).forEach((c) => { const x = m.get(c.event!) || { name: c.eventName || c.event!, n: 0, last: 0 }; x.n++; x.last = Math.max(x.last, c.at); m.set(c.event!, x); });
    return [...m.entries()].map(([slug, x]) => ({ slug, ...x })).sort((a, b) => b.n - a.n);
  }, [clicks]);
  if (!kind || typeof document === "undefined") return null;
  const max = Math.max(...days.map((d) => d.n), 1);
  const total30 = days.reduce((a, d) => a + d.n, 0);
  const evTotal = top.reduce((a, x) => a + x.n, 0);
  return createPortal(
    <div className="ov-drawer-bg" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="ov-drawer" role="dialog" aria-modal="true" aria-label={kind === "clicks" ? "Booking clicks" : "Clicks from event pages"} tabIndex={-1} ref={panel}>
        <div className="ov-drawer-h">
          <div><h2 className="ov-h" style={{ fontSize: 17 }}>{kind === "clicks" ? "Booking clicks" : "Clicks from event pages"}</h2><p className="ov-sub">{kind === "clicks" ? "Every traveller we sent to your booking engine" : "Which events brought travellers to you"}</p></div>
          <button type="button" className="cmd-x" onClick={onClose} aria-label="Close"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden><path d="M6 6l12 12M18 6 6 18" /></svg></button>
        </div>
        {!clicks ? <div className="ov-skel" style={{ margin: "8px 0", height: 260 }} /> : kind === "clicks" ? (
          <>
            <div className="ov-total" style={{ marginTop: 4 }}><span className="ov-num">{n(total30)}</span><span className="ov-sub">in the last 30 days</span></div>
            <div className="ov-days" aria-label={`Clicks per day, last 30 days`} role="img">
              {days.map((d) => <span key={d.t} title={`${new Date(d.t).toLocaleDateString("en-US", { month: "short", day: "numeric" })}: ${d.n}`}><i style={{ height: `${d.n ? Math.max(8, (d.n / max) * 100) : 3}%` }} className={d.n ? "on" : undefined} /></span>)}
            </div>
            <div className="ov-days-x"><span>{new Date(days[0].t).toLocaleDateString("en-US", { month: "short", day: "numeric" })}</span><span>Today</span></div>
            <h3 className="ov-dh">Recent clicks</h3>
            {clicks.length === 0 ? <p className="ov-sub">No clicks yet. Each one appears here with where it came from.</p> : (
              <div className="ov-dl">
                {clicks.slice(0, 40).map((c, i) => (
                  <div key={i} className="ov-dr"><span className={`ov-src-dot s-${c.from}`} aria-hidden /><span style={{ flex: 1, minWidth: 0 }}><b>{SRC[c.from] || "Blog & search"}</b>{c.eventName && <span className="ov-dim"> · {c.eventName}</span>}</span><span className="ov-num ov-dim" style={{ whiteSpace: "nowrap" }}>{when(c.at)}</span></div>
                ))}
              </div>
            )}
          </>
        ) : (
          <>
            <div className="ov-total" style={{ marginTop: 4 }}><span className="ov-num">{n(evTotal)}</span><span className="ov-sub">clicks from {n(top.length)} event{top.length === 1 ? "" : "s"} · last 90 days</span></div>
            {top.length === 0 ? (
              <div className="ov-empty"><p className="ov-sub" style={{ margin: 0 }}>No event clicks yet. We publish a page for each of the {n(eventsCount)} events near you; travellers who find one show up here.</p><Link href="/events" className="ov-link">See the events →</Link></div>
            ) : (
              <div className="ov-dl" style={{ marginTop: 16 }}>
                {top.map((x, i) => (
                  <a key={x.slug} href={`/stays/events/${x.slug}?from=studio&back=/dashboard`} target="_blank" rel="noopener" className="ov-dr ov-rank">
                    <span className="ov-num ov-dim" style={{ width: 18 }}>{i + 1}</span>
                    <span style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", gap: 6 }}><b>{x.name}</b><span className="ov-meter"><i style={{ width: `${(x.n / top[0].n) * 100}%` }} /></span></span>
                    <span className="ov-num" style={{ fontWeight: 600 }}>{n(x.n)}</span>
                  </a>
                ))}
              </div>
            )}
          </>
        )}
      </div>
    </div>,
    document.body,
  );
}
