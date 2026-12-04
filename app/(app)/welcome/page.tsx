"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useAuth } from "@/lib/auth";
import { useProfile } from "@/lib/profile";
import { forgetDemand, useDemand } from "@/lib/useDemand";
import { useUiFlags } from "@/lib/ui";
import { distShort } from "@/lib/stays";
import { leaveSetupFocus } from "@/lib/setupFocus";
import { WillowArt } from "@/components/WillowArt";

const nextDestinations = new Set(["/dashboard", "/inbox", "/hotel-page", "/campaigns/journey", "/settings", "/billing?start=essential", "/billing?start=pro"]);

const day = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
/** A line of the setup run. `ok` says whether the real work behind it has finished. */
type Row = { key: string; now: string; done: string; ok: boolean; detail?: React.ReactNode; warn?: boolean; action?: React.ReactNode };

function Line({ r, state }: { r: Row; state: "now" | "done" }) {
  const warn = state === "done" && r.warn;
  return (
    <li className={`wx-line ${state}${warn ? " warn" : ""}`}>
      <span className="wx-ic" aria-hidden>
        {state === "now" ? <i className="wx-spin" /> : warn ? "!" : <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path className="wx-tick" d="M20 6 9 17l-5-5" /></svg>}
      </span>
      <span className="wx-txt">
        <b>{state === "now" ? <span className="wx-shim">{r.now}</span> : r.done}</b>
        {state === "done" && r.detail && <span className="wx-det">{r.detail}</span>}
        {state === "done" && r.action && <span className="wx-act">{r.action}</span>}
      </span>
    </li>
  );
}

/**
 * First screen after sign-up. The hotel page is built line by line: each line ticks only when the server
 * says that part is really done. When everything is done, the hotel goes straight to the dashboard.
 * If the page needs something from the hotel (photos, a longer description), the run stops there and says what.
 */
export default function Welcome() {
  const router = useRouter();
  const { user, getToken, demo } = useAuth();
  const { profile } = useProfile(user?.uid);
  const ui = useUiFlags(user?.uid);
  const [since] = useState(() => Date.now());
  const [now, setNow] = useState(since);
  const { d, reload } = useDemand(4000);
  const [startFailures, setStartFailures] = useState(0);
  const [nextStart, setNextStart] = useState(0);
  const [finishError, setFinishError] = useState(false);
  const starting = useRef(false);
  const finishing = useRef(false);
  // Always fresh on arrival (e.g. back from adding photos), never a cached answer.
  useEffect(() => { reload(); leaveSetupFocus(); }, [reload]);
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 500); return () => clearInterval(t); }, []);
  const secs = (now - since) / 1000;
  const reduced = useRef(false);
  useEffect(() => { reduced.current = window.matchMedia("(prefers-reduced-motion: reduce)").matches; }, []);

  const managed = !!profile?.onboarding;
  const website = d?.website || profile?.website || "";
  const site = website.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "");
  const noSite = demo || (!managed && !!d && !website && !d.building);
  const live = !!d?.published;
  const canStart = managed && !noSite && !!d && !live && !d.building && !d.builtAt && (d.setupAttempts || 0) < 2;
  const startAllowed = canStart && startFailures < 3 && now >= nextStart;
  useEffect(() => {
    if (!startAllowed || starting.current) return;
    starting.current = true;
    (async () => {
      try {
        const response = await fetch("/api/stays", {
          method: "POST", headers: { "content-type": "application/json" },
          signal: AbortSignal.timeout(15_000),
          body: JSON.stringify({ action: "setup-build", idToken: await getToken() }),
        });
        if (!response.ok) throw new Error("Setup request failed");
        setStartFailures(0);
        setNextStart(Date.now() + 4500);
        reload();
      } catch {
        setStartFailures((attempts) => attempts + 1);
        setNextStart(Date.now() + 4500);
      } finally {
        starting.current = false;
      }
    })();
  }, [startAllowed, getToken, reload]);
  const terminalBuildFailure = managed && !!d && !d.building && !d.builtAt && (d.setupAttempts || 0) >= 2;
  const built = !!d && !d.building && (live || !!d.builtAt || terminalBuildFailure || (!managed && (!!d.buildError || !!d.stage?.photos || secs > 20)));
  const st = d?.stage || { read: false, write: false, photos: false };
  const events = d?.events || [];
  const photos = d?.photos || 0;
  const need = Math.max(0, 3 - photos);
  const name = profile?.name || "Your hotel";
  // Events are matched right after the page goes live; give it a moment, then carry on either way.
  const [liveAt, setLiveAt] = useState<number | null>(null);
  useEffect(() => { if (live && liveAt == null) setLiveAt(Date.now()); }, [live, liveAt]);
  const eventsSettled = events.length > 0 || (liveAt != null && now - liveAt > 40_000);

  const finish = async () => {
    if (finishing.current) return;
    finishing.current = true;
    setFinishError(false);
    try {
      await ui.set({ welcomeDone: true });
      forgetDemand();
      const next = profile?.onboarding?.next || "/dashboard";
      router.replace(nextDestinations.has(next) ? next : "/dashboard");
    } catch {
      finishing.current = false;
      setFinishError(true);
    }
  };

  const rows: Row[] = terminalBuildFailure && !live ? [{
    key: "review", now: "Checking your hotel page", done: "Automatic setup couldn’t finish", ok: true, warn: true,
    detail: "Review your hotel page and add the details needed to publish it.",
    action: <Link href="/hotel-page?setup=1" className="btn btn-sm">Review hotel page</Link>,
  }] : noSite ? [
    { key: "save", now: "Saving your hotel details", done: "Hotel details saved", ok: true },
    { key: "cal", now: "Planning your holiday calendar", done: "A year of holidays planned", ok: true, detail: "Each with a send-by date" },
    { key: "designs", now: "Getting your email designs ready", done: "30 email designs ready", ok: true, detail: "In your hotel's colors" },
  ] : [
    { key: "read", now: `Reading ${site || "your website"}`, done: `Read ${site || "your website"}`, ok: st.read || built,
      detail: d?.buildError ? "Part of the site was blocked. You can fill in the rest yourself." : "Rooms, story, address and contact details" },
    { key: "write", now: "Writing your description", ok: st.write || built, done: !built || d?.descOk !== false ? "Description written" : "Description is short", warn: built && d?.descOk === false,
      detail: built && d?.descOk === false ? "Add a few lines in your own words (200+ characters)." : "In your own words, from your website" },
    { key: "book", now: "Finding your booking link", ok: st.write || built, done: d?.bookingUrl ? "Booking link found" : "No booking link found",
      detail: d?.bookingUrl ? "Book now goes straight to your engine" : "Add it on your page so travellers book you direct" },
    { key: "photos", now: "Collecting your photos", ok: st.photos || built, done: photos ? `${photos} photo${photos === 1 ? "" : "s"} added` : "No photos we could use", warn: need > 0,
      detail: need > 0 ? `Add ${need} more photo${need === 1 ? "" : "s"} of your own. Some hotel sites block this.` : "The first one is your cover" },
    live
      ? { key: "live", now: "Putting your page live", ok: true, done: "Your hotel page is live", detail: d?.slug ? <Link href={`/stays/hotel/${d.slug}`} target="_blank" className="wx-link">View your page ↗</Link> : undefined }
      : { key: "live", now: "Putting your page live", ok: built && !d?.building, done: "Almost live", warn: true,
          // Photos are already called out on the line above; list only what else is missing.
          detail: ((o) => (o.length ? o.join(" ") : need > 0 ? "It goes live as soon as your photos are in." : "Finish your page to put it live."))((d?.problems || []).filter((x) => !/photo/i.test(x))),
          action: <span className="wx-acts"><Link href="/hotel-page?setup=1" className="btn btn-sm">{need > 0 ? `Add ${need} photo${need === 1 ? "" : "s"} and publish →` : "Finish and publish →"}</Link></span> },
    ...(live ? [{ key: "events", now: "Finding concerts, games and shows near you", ok: eventsSettled,
      done: events.length ? `${d?.eventsCount || events.length} events near you, each with a page` : "Event matching is on",
      detail: events.length ? <>First up: <b>{events[0].name}</b>, {day(events[0].date)}{events[0].miles != null ? ` · ${distShort(events[0].miles, events[0].country)}` : ""}</> : "New events near you get their own page as they're announced." }] : []),
  ];

  // Lines finish one at a time, a beat apart, and only when their work is really done.
  const [stage, setStage] = useState(0);
  const last = useRef(0);
  const nextOk = (!!d || demo) && stage < rows.length && rows[stage].ok;
  useEffect(() => {
    if (!nextOk) return;
    const wait = Math.max(0, (reduced.current ? 0 : 700) - (Date.now() - last.current));
    const t = setTimeout(() => { last.current = Date.now(); setStage((s) => s + 1); }, wait);
    return () => clearTimeout(t);
  }, [nextOk, stage]);
  // The page went live after a stop (photos added): re-open the live line instead of keeping the old warning.
  const prevLive = useRef(live);
  useEffect(() => { if (live && !prevLive.current) setStage((s) => Math.min(s, 4)); prevLive.current = live; }, [live]);

  const finished = stage >= rows.length;
  const blocked = finished && !noSite && !live; // waiting on the hotel (photos, description)
  const going = finished && !blocked;
  const statusUnavailable = (!d && secs > 20 && !demo) || (canStart && startFailures >= 3);
  // Everything done: straight to the dashboard.
  useEffect(() => { if (!going) return; const t = setTimeout(finish, reduced.current ? 300 : 1600); return () => clearTimeout(t); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [going]);

  const shownRows = rows.slice(0, Math.min(rows.length, stage + 1));
  const pct = Math.round((Math.min(stage, rows.length) / rows.length) * 100);
  const slug = (d?.slug || name).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  const doneKeys = new Set(rows.slice(0, stage).map((r) => r.key));

  return (
    <div className="wx">
      <header className="wx-head">
        <span className="wx-kick">{going ? "All set" : blocked ? "One step left" : "Setting up"} · {name}</span>
        <h1>{going ? (live ? "Your hotel is on the map" : "Your studio is ready") : blocked ? (terminalBuildFailure ? "Review your hotel page" : "Your page is almost live") : noSite ? "Setting up your studio" : "Building your hotel page"}</h1>
        <p>{going ? "Opening your studio…" : blocked ? "Review what’s missing to finish publishing your hotel page." : "We’re preparing your hotel page. If you return later, setup will pick up here."}</p>
      </header>

      <div className={noSite ? "wx-grid solo" : "wx-grid"}>
        <section className="wx-run" aria-live="polite">
          <div className="wx-prog"><span style={{ width: `${Math.max(6, pct)}%` }} /></div>
          <ol className="wx-lines">
            {shownRows.map((r, i) => <Line key={r.key} r={r} state={i < stage ? "done" : "now"} />)}
            {going && !finishError && <li className="wx-line now"><span className="wx-ic" aria-hidden><i className="wx-spin" /></span><span className="wx-txt"><b>Opening your studio…</b></span></li>}
          </ol>
          {statusUnavailable && <p className="wx-det" role="status">We couldn’t check setup right now. <button type="button" className="btn btn-sm btn-o" onClick={() => { setStartFailures(0); setNextStart(0); reload(); }}>Check setup</button></p>}
          {finishError && <p className="wx-det" role="alert">Your page is saved. <button type="button" className="btn btn-sm btn-o" onClick={finish}>Continue to your studio</button></p>}
        </section>

        {!noSite && (
          <aside className={`wx-prev${live && doneKeys.has("live") ? " is-live" : ""}`} aria-hidden>
            <div className="wx-bar"><i /><i /><i /><span className={doneKeys.has("read") ? "on" : ""}>boutiquehotelscmo.com/stays/hotel/{slug}</span>{doneKeys.has("live") && <em className={live ? "live" : "draft"}>{live ? "Live" : "Draft"}</em>}</div>
            <div className={`wx-hero${doneKeys.has("photos") ? " on" : ""}`}>
              {doneKeys.has("photos") && (d?.cover
                // eslint-disable-next-line @next/next/no-img-element
                ? <img src={d.cover} alt="" />
                : <span className="wx-art"><WillowArt color="#2a4e1c" height={180} /></span>)}
            </div>
            <div className="wx-body">
              {doneKeys.has("read") ? <><b className="wx-in">{name}</b><span className="wx-in wx-town">{d?.town || site}</span></> : <><span className="wx-sk" style={{ width: "46%", height: 16 }} /><span className="wx-sk" style={{ width: "30%" }} /></>}
              {[88, 94, 70].map((w, i) => <span key={w} className={`wx-sk${doneKeys.has("write") ? " filled" : ""}`} style={{ width: `${w}%`, transitionDelay: `${i * 0.12}s` }} />)}
              <div className="wx-foot">
                {doneKeys.has("book") ? <span className="wx-chip wx-in">{d?.bookingUrl ? "Book direct · no fees" : "Booking link to add"}</span> : <span className="wx-sk" style={{ width: 120, height: 24, borderRadius: 999 }} />}
                {doneKeys.has("book") ? <span className="wx-book wx-pop">Book now →</span> : <span className="wx-sk" style={{ width: 96, height: 34, borderRadius: 10 }} />}
              </div>
              {doneKeys.has("events") && events.length > 0 && (
                <div className="wx-evs">{events.slice(0, 2).map((e, i) => <span key={e.slug} className="wx-ev wx-in" style={{ animationDelay: `${i * 0.15}s` }}><b>{day(e.date)}</b>{e.name}</span>)}</div>
              )}
            </div>
          </aside>
        )}
      </div>
    </div>
  );
}
