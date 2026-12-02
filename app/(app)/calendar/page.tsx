"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { defaultLeads, fmtDate, upcoming, type CustomOccasion, type Occasion, type CalendarRegion } from "@/lib/calendar";
import { useAuth } from "@/lib/auth";
import { useProfile, type HotelProfile } from "@/lib/profile";
import { useCampaigns, type Campaign } from "@/lib/store";
import { PageHeader } from "@/components/PageHeader";
import { CustomOccasions } from "@/components/CustomOccasions";
import { useCalendarRegion } from "@/lib/useDemand";

type Filter = "all" | "todo" | "mine" | "hidden";
type Toast = { text: string; undo?: () => void } | null;
const DAY = 86_400_000;
const REGION_NAME: Record<string, string> = { US: "US", CA: "Canadian", GB: "UK", IE: "Irish", AU: "Australian", NZ: "New Zealand", IN: "Indian" };
const defaultsFor = (region: CalendarRegion) => Object.fromEntries(defaultLeads(region).map((d) => [d.name, d.lead])) as Record<string, number>;
const monthKey = (d: Date) => `${d.getFullYear()}-${d.getMonth()}`;

/** Holidays and the hotel's own dates for the next 12 months: when to send, what's done, and one click to write. */
export default function CalendarPage() {
  const router = useRouter();
  const { user } = useAuth();
  const region = useCalendarRegion();
  const DEFAULTS = useMemo(() => defaultsFor(region), [region]);
  const { profile, ready, save } = useProfile(user?.uid);
  const [campaigns] = useCampaigns(user?.uid);
  const [f, setF] = useState<Filter>("all");
  const [saved, setSaved] = useState<"" | "saving" | "saved" | "error">("");
  const [addKey, setAddKey] = useState(0);
  const [open, setOpen] = useState<string | null>(null);
  const [toast, setToast] = useState<Toast>(null);
  // Local copy so changes show instantly; the save runs behind it.
  const [p, setP] = useState<HotelProfile | null>(null);
  useEffect(() => { if (profile && !p) setP(profile); }, [profile, p]);
  const mineRef = useRef<HTMLElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const today = new Date(); today.setHours(0, 0, 0, 0);
  const soon = new Date(+today + 21 * DAY);
  const hidden = p?.hiddenOccasions || [];
  const occ = useMemo(() => upcoming(new Date(), p?.leadDays, p?.customOccasions, hidden, region), [p?.leadDays, p?.customOccasions, hidden, region]); // eslint-disable-line react-hooks/exhaustive-deps
  const hiddenOcc = useMemo(() => upcoming(new Date(), p?.leadDays, [], [], region).filter((o) => hidden.includes(o.name)), [p?.leadDays, hidden, region]); // eslint-disable-line react-hooks/exhaustive-deps

  // What already happened for each date: sent, scheduled or a draft waiting.
  const stateOf = (o: Occasion): { c: Campaign; kind: "sent" | "scheduled" | "draft" } | null => {
    const mine = campaigns.filter((c) => c.occasion === o.name);
    const done = mine.find((c) => (c.status === "sent" || c.status === "scheduled") && (!c.sentAt || (+new Date(c.sentAt) >= +o.sendBy - 45 * DAY && +new Date(c.sentAt) <= +o.date + DAY)));
    if (done) return { c: done, kind: done.status as "sent" | "scheduled" };
    const draft = mine.filter((c) => !c.status || c.status === "draft").sort((a, b) => b.savedAt.localeCompare(a.savedAt))[0];
    return draft ? { c: draft, kind: "draft" } : null;
  };
  const needs = (o: Occasion) => o.sendBy <= soon && stateOf(o)?.kind !== "sent" && stateOf(o)?.kind !== "scheduled";

  const counts = { all: occ.length, todo: occ.filter(needs).length, mine: occ.filter((o) => o.customId).length, hidden: hiddenOcc.length };
  const list = f === "all" ? occ : f === "todo" ? occ.filter(needs) : f === "mine" ? occ.filter((o) => o.customId) : hiddenOcc;
  const groups = useMemo(() => {
    const m = new Map<string, Occasion[]>();
    list.forEach((o) => { const k = monthKey(o.date); m.set(k, [...(m.get(k) || []), o]); });
    return [...m.entries()];
  }, [list]);
  const strip = useMemo(() => Array.from({ length: 12 }, (_, i) => { const d = new Date(today.getFullYear(), today.getMonth() + i, 1); return { d, k: monthKey(d), n: list.filter((o) => monthKey(o.date) === monthKey(d)).length }; }), [list]); // eslint-disable-line react-hooks/exhaustive-deps

  // Close goes back to Events, the page this one belongs to.
  const close = () => { if (window.history.length > 1 && document.referrer.includes("/events")) router.back(); else router.push("/events"); };
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.closest?.("input,textarea,select")) return;
      if (e.key === "Escape") { if (open) setOpen(null); else close(); }
    };
    window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k);
  }); // eslint-disable-line react-hooks/exhaustive-deps

  const flash = (t: Toast) => { setToast(t); if (toastTimer.current) clearTimeout(toastTimer.current); toastTimer.current = setTimeout(() => setToast(null), 6000); };
  const persist = (next: HotelProfile, wait = 0) => {
    setP(next); setSaved("saving");
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(async () => {
      try { await save(next); setSaved("saved"); setTimeout(() => setSaved((s) => (s === "saved" ? "" : s)), 2000); }
      catch { setSaved("error"); }
    }, wait);
  };
  const saveMine = (next: CustomOccasion[]) => {
    if (!p) return;
    const before = p.customOccasions || [];
    persist({ ...p, customOccasions: next });
    const gone = before.find((c) => !next.some((x) => x.id === c.id));
    if (gone) flash({ text: `Removed ${gone.name}`, undo: () => persist({ ...p, customOccasions: before }) });
  };
  const setHidden = (name: string, hide: boolean) => {
    if (!p) return;
    const next = hide ? [...new Set([...hidden, name])] : hidden.filter((n) => n !== name);
    persist({ ...p, hiddenOccasions: next });
    setOpen(null);
    flash(hide ? { text: `${name} hidden`, undo: () => persist({ ...p, hiddenOccasions: hidden }) } : { text: `${name} is back on your calendar` });
  };
  const setLead = (name: string, n: number | null) => {
    if (!p) return;
    const next = { ...(p.leadDays || {}) };
    if (n === null || n === DEFAULTS[name]) delete next[name]; else next[name] = Math.max(0, Math.min(120, n));
    persist({ ...p, leadDays: next }, 600);
  };
  const addDate = () => { setF((x) => (x === "hidden" ? "all" : x)); setAddKey((n) => n + 1); mineRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }); };
  const jump = (k: string) => document.getElementById(`m-${k}`)?.scrollIntoView({ behavior: "smooth", block: "start" });

  const loading = !ready || !p;
  const empty = {
    todo: ["Nothing needs an email right now", "Dates show here three weeks before their send day."],
    mine: ["No dates of your own yet", "Add an anniversary, a local festival or a wine weekend. We'll tell you when to send."],
    hidden: ["No hidden holidays", "Hide a holiday you don't market and it stays off your calendar and dashboard."],
    all: ["No dates in the next 12 months", "Add your own dates to fill the calendar."],
  }[f];

  return (
    <div className="hd">
      <div className="hd-top">
        <Link href="/events" className="hd-crumb"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M15 6l-6 6 6 6" /></svg>Events</Link>
        <span className="hd-topr">
          <span className={`hd-save ${saved}`} role="status" aria-live="polite">{saved === "saving" ? "Saving…" : saved === "saved" ? "✓ Saved" : saved === "error" ? <>Couldn&apos;t save. <button type="button" className="hd-retry" onClick={() => p && persist(p)}>Retry</button></> : ""}</span>
          <button type="button" className="hd-x" onClick={close} aria-label="Close and go back to Events" title="Close (Esc)">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden><path d="M6 6l12 12M18 6L6 18" /></svg>
          </button>
        </span>
      </div>

      <PageHeader title="Holidays & your dates"
        status={loading ? "Loading your dates…" : <><b>{counts.all}</b> dates in the next 12 months{counts.todo ? <> · <b>{counts.todo}</b> need{counts.todo === 1 ? "s" : ""} an email</> : <> · nothing due</>}</>}
        actions={<button type="button" className="btn btn-teal btn-sm" onClick={addDate}>Add your own date</button>} />

      <nav className="hd-strip" aria-label="Jump to month">
        {strip.map(({ d, k, n }) => (
          <button key={k} type="button" className="hd-sm" disabled={!n} onClick={() => jump(k)} aria-label={`${fmtDate(d, { month: "long", year: "numeric" })}: ${n} date${n === 1 ? "" : "s"}`}>
            <span>{fmtDate(d, { month: "short" })}</span>
            <i aria-hidden>{Array.from({ length: Math.min(n, 4) }, (_, j) => <b key={j} />)}</i>
          </button>
        ))}
      </nav>

      <div className="ev-filters hd-filters" role="group" aria-label="Filter dates">
        {([["all", "All"], ["todo", "Needs email"], ["mine", "Your dates"], ["hidden", "Hidden"]] as const).filter(([k]) => k !== "hidden" || counts.hidden || f === "hidden").map(([k, label]) => (
          <button key={k} type="button" className="ev-filter" aria-pressed={f === k} onClick={() => { setF(k); setOpen(null); }}>{k === "todo" && <i className="hol" aria-hidden />}{label}<em>{loading ? "–" : counts[k]}</em></button>
        ))}
      </div>

      <div className="hd-cols">
        <section className="hd-list" aria-label="Dates" aria-busy={loading}>
          {loading ? (
            [0, 1].map((i) => <div key={i} className="card hd-month"><span className="ov-sk" style={{ width: 140, height: 16, margin: "16px 0 12px" }} />{[0, 1, 2].map((j) => <span key={j} className="ov-sk" style={{ height: 52, margin: "0 0 10px" }} />)}</div>)
          ) : groups.length === 0 ? (
            <div className="card hd-empty">
              <b>{empty[0]}</b><span>{empty[1]}</span>
              {f === "mine" || f === "all" ? <button type="button" className="btn btn-teal btn-sm" onClick={addDate}>Add your own date</button> : f !== "hidden" ? <button type="button" className="btn btn-o btn-sm" onClick={() => setF("all")}>See all dates</button> : null}
            </div>
          ) : groups.map(([k, items]) => (
            <div key={k} id={`m-${k}`} className="card hd-month">
              <h2 className="hd-mh">{fmtDate(items[0].date, { month: "long", year: "numeric" })}<span>{items.length}</span></h2>
              <ul>
                {items.map((o) => {
                  const id = o.name + +o.date;
                  const st = f === "hidden" ? null : stateOf(o);
                  const late = o.sendBy <= today, near = !late && o.sendBy <= soon;
                  const daysTo = Math.round((+o.sendBy - +today) / DAY);
                  const isOpen = open === id;
                  const lead = p.leadDays?.[o.name] ?? DEFAULTS[o.name] ?? o.lead;
                  const status = st?.kind === "sent" ? <span className="hd-when ok">✓ Sent{st.c.sentAt ? ` ${fmtDate(new Date(st.c.sentAt))}` : ""}</span>
                    : st?.kind === "scheduled" ? <span className="hd-when ok">Scheduled{st.c.sentAt ? ` · ${fmtDate(new Date(st.c.sentAt))}` : ""}</span>
                    : late ? <span className="hd-when now" title={`Was due ${fmtDate(o.sendBy, { month: "long", day: "numeric" })}`}>Send now</span>
                    : <span className={near ? "hd-when near" : "hd-when"} title={`${o.lead} days before`}>Send by {fmtDate(o.sendBy)}{near ? ` · ${daysTo === 0 ? "today" : `in ${daysTo} day${daysTo === 1 ? "" : "s"}`}` : ""}</span>;
                  const action = f === "hidden" ? <button type="button" className="ov-ghost hd-go" onClick={() => setHidden(o.name, false)}>Show again</button>
                    : st?.kind === "sent" || st?.kind === "scheduled" ? <Link href="/campaigns" className="ov-ghost hd-go" aria-label={`View the ${o.name} email`}>View</Link>
                    : st?.kind === "draft" ? <Link href={`/campaigns/new?draft=${encodeURIComponent(st.c.id)}`} className={late || near ? "btn btn-sm btn-teal hd-go" : "ov-ghost hd-go"}>Finish draft</Link>
                    : <Link href={`/campaigns/new?occasion=${encodeURIComponent(o.name)}`} className={late || near ? "btn btn-sm btn-teal hd-go" : "ov-ghost hd-go"} aria-label={`Write an email for ${o.name}`}>Write email</Link>;
                  return (
                    <li key={id} className={isOpen ? "hd-row open" : "hd-row"}>
                      <span className="hd-date" aria-hidden><b>{o.date.getDate()}</b><small>{fmtDate(o.date, { weekday: "short" })}</small></span>
                      <span className="hd-text">
                        <span className="hd-name"><span title={o.name}>{o.name}</span>{o.customId && <span className="hd-mine">Your date</span>}{st?.kind === "draft" && <span className="hd-mine draft">Draft</span>}</span>
                        <span className="hd-idea" title={o.idea}>{fmtDate(o.date, { weekday: "long", month: "long", day: "numeric" })} · {o.idea}</span>
                      </span>
                      {f !== "hidden" ? status : <span aria-hidden />}
                      {action}
                      {f === "hidden" ? <span aria-hidden /> : (
                        <button type="button" className="hd-more" aria-expanded={isOpen} aria-controls={`o-${id}`} aria-label={`Options for ${o.name}`} onClick={() => setOpen(isOpen ? null : id)}>
                          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M6 9l6 6 6-6" /></svg>
                        </button>
                      )}
                      {isOpen && (
                        <div id={`o-${id}`} className="hd-opts">
                          {o.customId ? (
                            <>
                              <span className="hd-opt-t">Your own date. Change its day, note or send time in <b>Your own dates</b>.</span>
                              <button type="button" className="ov-ghost" onClick={() => { setOpen(null); mineRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }); }}>Edit date</button>
                            </>
                          ) : (
                            <>
                              <div className="hd-lead" role="group" aria-label={`When to send for ${o.name}`}>
                                <span className="hd-opt-t">Send</span>
                                <span className="hd-step">
                                  <button type="button" onClick={() => setLead(o.name, lead - 1)} disabled={lead <= 0} aria-label="One day fewer">−</button>
                                  <input type="number" inputMode="numeric" min={0} max={120} value={lead} aria-label="Days before" onChange={(e) => { const n = Math.round(Number(e.target.value)); if (e.target.value !== "" && n >= 0 && n <= 120) setLead(o.name, n); }} />
                                  <button type="button" onClick={() => setLead(o.name, lead + 1)} disabled={lead >= 120} aria-label="One day more">+</button>
                                </span>
                                <span className="hd-opt-t">days before · <b>{fmtDate(o.sendBy, { weekday: "short", month: "short", day: "numeric" })}</b></span>
                                {lead !== DEFAULTS[o.name] && <button type="button" className="hd-link" onClick={() => setLead(o.name, null)}>Reset to {DEFAULTS[o.name]}</button>}
                              </div>
                              <button type="button" className="ov-ghost hd-hide" onClick={() => setHidden(o.name, true)}>Hide this holiday</button>
                            </>
                          )}
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </section>

        <aside ref={mineRef} className="card hd-mine-card" aria-labelledby="hd-mine-h">
          <div className="hd-mine-hd"><h2 id="hd-mine-h" className="ov-h">Your own dates</h2>{p && <span className="ov-sub ov-num" style={{ margin: 0 }}>{(p.customOccasions || []).length}</span>}</div>
          <p className="ov-sub">Anniversaries, local festivals, a harvest weekend. Each one saves as soon as you add it.</p>
          {p ? <CustomOccasions key={addKey} startOpen={addKey > 0} value={p.customOccasions || []} onChange={saveMine} /> : <div className="ov-rows-sk" style={{ padding: 0 }}>{[0, 1].map((i) => <span key={i} className="ov-sk" style={{ height: 44 }} />)}</div>}
          <p className="hd-note">{region === "INTL" ? "Holidays follow an international calendar." : `Holidays follow the ${REGION_NAME[region]} calendar, from your hotel's country.`} Open a holiday&apos;s options to change when to send or hide it. Add local festivals above.</p>
        </aside>
      </div>

      {toast && (
        <div className="hd-toast" role="status" aria-live="polite">
          <span>{toast.text}</span>
          {toast.undo && <button type="button" onClick={() => { toast.undo?.(); setToast(null); }}>Undo</button>}
          <button type="button" className="hd-toast-x" onClick={() => setToast(null)} aria-label="Dismiss">×</button>
        </div>
      )}
    </div>
  );
}
