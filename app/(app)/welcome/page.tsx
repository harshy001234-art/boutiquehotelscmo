"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useAuth } from "@/lib/auth";
import { useProfile } from "@/lib/profile";
import { useDemand } from "@/lib/useDemand";
import { useHotelDoc } from "@/lib/db";
import { useUiFlags } from "@/lib/ui";
import { distShort } from "@/lib/stays";
import { leaveSetupFocus } from "@/lib/setupFocus";
import { WillowArt } from "@/components/WillowArt";

const day = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
type Row = { key: string; now: string; done: string; detail?: React.ReactNode; warn?: boolean; action?: React.ReactNode };

/** One line of the setup run: a spinner while it works, a tick when it's done. */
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

/** First screen after sign-up: the page is built line by line, then two optional steps and the dashboard. */
export default function Welcome() {
  const router = useRouter();
  const { user } = useAuth();
  const { profile } = useProfile(user?.uid);
  const ui = useUiFlags(user?.uid);
  const { value: inboxMeta } = useHotelDoc<{ email?: string }>(user?.uid, { sub: ["meta", "inbox"], localName: "inbox" });
  const [since] = useState(() => Date.now());
  const [now, setNow] = useState(since);
  const [skipInbox, setSkipInbox] = useState(false);
  const { d } = useDemand(5000);
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 500); return () => clearInterval(t); }, []);
  useEffect(() => { leaveSetupFocus(); }, []);
  const secs = (now - since) / 1000;
  const reduced = useRef(false);
  useEffect(() => { reduced.current = window.matchMedia("(prefers-reduced-motion: reduce)").matches; }, []);

  const site = d?.website?.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "") || "";
  const noSite = !!d && !d.website && !d.building && secs > 3;
  // The build has finished (or never needs to wait more than three minutes).
  const built = !!d && !d.building && (d.published || !!d.buildError || d.photos > 0 || !!d.slug || secs > 25) || secs > 180;
  const live = !!d?.published;
  const events = d?.events || [];
  const photos = d?.photos || 0;
  const name = profile?.name || "Your hotel";

  const rows: Row[] = noSite ? [
    { key: "save", now: "Saving your hotel details", done: "Hotel details saved" },
    { key: "cal", now: "Planning your holiday calendar", done: "A year of holidays planned", detail: "Each one with a send-by date" },
    { key: "designs", now: "Getting your email designs ready", done: "30 email designs ready", detail: "In your hotel's colors" },
  ] : [
    { key: "read", now: `Reading ${site || "your website"}`, done: `Read ${site || "your website"}`, detail: d?.buildError ? "Some of it was blocked; you can add the rest yourself." : "Your rooms, story and contact details" },
    // Until the site has been read, this line can't know the count yet.
    built ? { key: "photos", now: "Picking your best photos", done: photos ? `${photos} photo${photos === 1 ? "" : "s"} found` : "No photos we could use", warn: photos < 3, detail: photos < 3 ? "Large hotel sites sometimes block this. You'll add a few of your own." : undefined }
      : { key: "photos", now: "Picking your best photos", done: "Photos gathered" },
    { key: "write", now: "Writing your page in your voice", done: "Description written" },
    { key: "book", now: "Finding your booking link", done: d?.bookingUrl ? "Booking link found" : "No booking link yet", detail: d?.bookingUrl ? "Book now goes straight to your engine" : "Add it later so travellers book you direct" },
    live ? { key: "live", now: "Putting your page live", done: "Your hotel page is live", detail: d?.slug ? <Link href={`/stays/hotel/${d.slug}`} target="_blank" className="wx-link">View your page ↗</Link> : undefined }
      : { key: "live", now: "Putting your page live", done: "One thing before it goes live", warn: true, detail: (d?.problems || []).join(" ") || "Add a few photos and a short description.", action: <Link href="/hotel-page?setup=1" className="btn btn-sm">Add photos and publish →</Link> },
    ...(live ? [{ key: "events", now: "Finding concerts, games and shows near you", done: events.length ? `${d?.eventsCount || events.length} events near you, each with a page` : "No big events nearby yet", detail: events.length ? <>First up: <b>{events[0].name}</b>, {day(events[0].date)}{events[0].miles != null ? ` · ${distShort(events[0].miles, events[0].country)}` : ""}</> : "We check every day and add pages as events are announced." }] : []),
  ];

  // How many lines are finished. Lines finish one at a time, never faster than a beat apart, and never
  // ahead of the real work: the first three follow the clock while the site is read, the rest wait for it.
  const target = (() => {
    if (!d) return 0;
    if (noSite) return rows.length;
    if (!built) return Math.min(3, Math.floor(secs / 9));
    if (!live) return 5;
    return events.length || secs > 75 ? 6 : 5;
  })();
  const [stage, setStage] = useState(0);
  const last = useRef(0);
  useEffect(() => {
    if (stage >= target) return;
    const wait = Math.max(0, (reduced.current ? 0 : noSite ? 900 : 750) - (Date.now() - last.current));
    const t = setTimeout(() => { last.current = Date.now(); setStage((s) => Math.min(s + 1, target)); }, wait);
    return () => clearTimeout(t);
  }, [stage, target, noSite, now]);
  const finished = stage >= rows.length;
  const shownRows = rows.slice(0, Math.min(rows.length, stage + 1));

  const inboxDone = !!inboxMeta?.email;
  const inboxSettled = inboxDone || skipInbox || ui.flags.skipped?.includes("inbox");
  const finish = async (skipEmail = false) => {
    await ui.set({ gettingStartedHidden: true, welcomeDone: true, skipped: [...new Set([...(ui.flags.skipped || []), ...(skipInbox ? ["inbox"] : []), ...(skipEmail ? ["email"] : [])])] });
    router.push("/dashboard");
  };

  const pct = Math.round((Math.min(stage, rows.length) / rows.length) * 100);
  const slug = (d?.slug || name).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  const p = noSite ? 9 : stage; // preview builds with the lines

  return (
    <div className="wx">
      <header className="wx-head">
        <span className="wx-kick">{finished ? "All set" : "Setting up"} · {name}</span>
        <h1>{finished ? (live ? "Your hotel is on the map" : "Your studio is ready") : noSite ? "Setting up your studio" : "Building your hotel page"}</h1>
        <p>{finished ? (live ? "Your page is live and events are being matched every day." : "Everything else is ready. Finish your page whenever you like.") : "About a minute. You can leave this page; it keeps going."}</p>
      </header>

      <div className={noSite ? "wx-grid solo" : "wx-grid"}>
        <section className="wx-run" aria-live="polite">
          <div className="wx-prog"><span style={{ width: `${finished ? 100 : Math.max(6, pct)}%` }} /></div>
          <ol className="wx-lines">
            {shownRows.map((r, i) => <Line key={r.key} r={r} state={i < stage ? "done" : "now"} />)}
          </ol>
        </section>

        {!noSite && (
          <aside className={`wx-prev${live ? " is-live" : ""}`} aria-hidden>
            <div className="wx-bar"><i /><i /><i /><span className={p >= 1 ? "on" : ""}>boutiquehotelscmo.com/stays/hotel/{slug}</span>{p >= 5 && <em className={live ? "live" : "draft"}>{live ? "Live" : "Draft"}</em>}</div>
            <div className={`wx-hero${p >= 2 ? " on" : ""}`}>
              {p >= 2 && (d?.cover
                // eslint-disable-next-line @next/next/no-img-element
                ? <img src={d.cover} alt="" />
                : <span className="wx-art"><WillowArt color="#2a4e1c" height={180} /></span>)}
            </div>
            <div className="wx-body">
              {p >= 3 ? <><b className="wx-in">{name}</b><span className="wx-in wx-town">{d?.town || site}</span></> : <><span className="wx-sk" style={{ width: "46%", height: 16 }} /><span className="wx-sk" style={{ width: "30%" }} /></>}
              {[88, 94, 70].map((w, i) => <span key={w} className={`wx-sk${p >= 3 ? " filled" : ""}`} style={{ width: `${w}%`, transitionDelay: `${i * 0.12}s` }} />)}
              <div className="wx-foot">
                {p >= 4 ? <span className="wx-chip wx-in">{d?.bookingUrl ? "Book direct · no fees" : "Booking link to add"}</span> : <span className="wx-sk" style={{ width: 120, height: 24, borderRadius: 999 }} />}
                {p >= 4 ? <span className="wx-book wx-pop">Book now →</span> : <span className="wx-sk" style={{ width: 96, height: 34, borderRadius: 10 }} />}
              </div>
              {live && events.length > 0 && p >= 6 && (
                <div className="wx-evs">{events.slice(0, 2).map((e, i) => <span key={e.slug} className="wx-ev wx-in" style={{ animationDelay: `${i * 0.15}s` }}><b>{day(e.date)}</b>{e.name}</span>)}</div>
              )}
            </div>
          </aside>
        )}
      </div>

      {finished && (
        <section className="wx-next">
          <h2>Two optional steps <span>Do them now or later</span></h2>
          <div className="wx-cards">
            <div className={`wx-card${inboxDone ? " done" : ""}`}>
              <b>{inboxDone ? "Inbox connected ✓" : "Connect your inbox"}</b>
              <span>{inboxDone ? "We'll list enquiries that never got a reply." : "See enquiries from the last 30 days that never got a reply, and what each could be worth."}</span>
              {!inboxDone && <div className="wx-cta">{inboxSettled ? <span className="muted" style={{ fontSize: 13 }}>Saved for later</span> : <><Link href="/inbox?setup=1" className="btn btn-sm btn-o">Connect inbox</Link><button type="button" className="gs-skip" onClick={() => { setSkipInbox(true); ui.set({ skipped: [...new Set([...(ui.flags.skipped || []), "inbox"])] }); }}>Later</button></>}</div>}
            </div>
            <div className="wx-card">
              <b>Write your first email</b>
              <span>A short, well-designed email to bring past guests back, in your hotel&apos;s voice.</span>
              <div className="wx-cta"><Link href="/campaigns/new?setup=1" className="btn btn-sm btn-o" onClick={() => ui.set({ gettingStartedHidden: true, welcomeDone: true })}>Write email</Link></div>
            </div>
          </div>
          <div className="wx-go"><span>Everything stays on your dashboard.</span><button type="button" className="btn" onClick={() => finish(false)}>Go to my dashboard →</button></div>
        </section>
      )}
      {!finished && <button type="button" className="auth-link wx-skip" onClick={() => finish(false)}>Skip to my dashboard →</button>}
    </div>
  );
}
