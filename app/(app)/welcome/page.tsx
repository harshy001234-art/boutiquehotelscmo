"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useAuth } from "@/lib/auth";
import { useProfile } from "@/lib/profile";
import { useDemand } from "@/lib/useDemand";
import { distShort } from "@/lib/stays";

const GREEN = "#1e7a46";
const day = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });

function Step({ state, title, detail }: { state: "done" | "now" | "wait" | "warn"; title: string; detail?: React.ReactNode }) {
  return (
    <li className={`wl-step wl-${state}`}>
      <span className="wl-dot" aria-hidden>{state === "done" ? "✓" : state === "warn" ? "!" : ""}</span>
      <div style={{ display: "flex", flexDirection: "column", gap: 3, minWidth: 0 }}>
        <b>{title}</b>
        {detail && <span className="muted" style={{ fontSize: 14, lineHeight: 1.5 }}>{detail}</span>}
      </div>
    </li>
  );
}

/** First screen after sign-up: shows the hotel page and event pages being made, then points to the next best step. */
export default function Welcome() {
  const { user } = useAuth();
  const { profile } = useProfile(user?.uid);
  const [since] = useState(() => Date.now());
  const [now, setNow] = useState(since);
  const { d } = useDemand(4000);
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, []);
  const secs = Math.round((now - since) / 1000);

  const site = d?.website?.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "");
  const noSite = d && !d.website && !d.building && secs > 8;
  const reading = !d || d.building || (!d.published && !d.problems.length) || (secs < 6 && !d.published);
  const live = !!d?.published;
  const events = d?.events || [];
  const looking = live && !events.length && secs < 240;

  return (
    <div style={{ maxWidth: 720, margin: "0 auto", width: "100%", display: "flex", flexDirection: "column", gap: 24, paddingTop: 8 }}>
      <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
        <span className="label">Welcome{profile?.name ? `, ${profile.name}` : ""}</span>
        <h1 style={{ fontSize: "clamp(34px,4.4vw,50px)", lineHeight: 1.04 }}>{live && events.length ? "You're on the map." : "Setting up your hotel"}</h1>
        <p className="muted" style={{ fontSize: 16 }}>{live && events.length ? "Travellers can now find you through your page and the events near you. Here's what's next." : "This takes about a minute. You can leave this page; it keeps going."}</p>
      </div>

      <ol className="wl-steps">
        {noSite ? (
          <Step state="warn" title="Add your website" detail={<>We build your page from it. <Link href="/dashboard">Add it on your dashboard →</Link></>} />
        ) : <>
          <Step state={reading ? "now" : "done"} title={reading ? `Reading ${site || "your website"}…` : `Read ${site || "your website"}`} detail={!reading && d ? `${d.photos} photo${d.photos === 1 ? "" : "s"} and your description` : undefined} />
          <Step state={live ? "done" : reading ? "wait" : "warn"} title={live ? "Your hotel page is live" : reading ? "Building your hotel page" : "Your page needs one more thing"}
            detail={live ? <><Link href={`/stays/hotel/${d!.slug}`} target="_blank">boutiquehotelscmo.com/stays/hotel/{d!.slug} ↗</Link></> : !reading && d?.problems.length ? <>{d.problems.join(" ")} <Link href="/hotel-page">Finish on Hotel page →</Link></> : undefined} />
          <Step state={events.length ? "done" : live ? "now" : "wait"} title={events.length ? `${d?.eventsCount || events.length} events near you, each with a page` : live ? "Finding concerts, games and shows near you…" : "Finding events near you"}
            detail={events.length ? <>First up: <b style={{ fontWeight: 600 }}>{events[0].name}</b>, {day(events[0].date)} at {events[0].venue}{events[0].miles != null ? ` (${distShort(events[0].miles, events[0].country)})` : ""}.</> : live && !looking ? "Nothing big nearby right now. We check every day and add pages as events are announced." : undefined} />
        </>}
      </ol>

      {(live || noSite || (d && !reading)) && (
        <section className="card" style={{ padding: 24, display: "flex", flexDirection: "column", gap: 12 }}>
          <span className="label" style={{ color: GREEN }}>Next, 1 minute</span>
          <h2 style={{ fontSize: 24 }}>See the bookings waiting in your inbox</h2>
          <p className="muted" style={{ fontSize: 15 }}>Connect your reservations email and we list the guest enquiries from the last 30 days that never got a reply, with what each could be worth.</p>
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
            <Link href="/inbox" className="btn">Connect my inbox</Link>
            <Link href="/dashboard" className="btn btn-o">Go to my dashboard</Link>
          </div>
        </section>
      )}
    </div>
  );
}
