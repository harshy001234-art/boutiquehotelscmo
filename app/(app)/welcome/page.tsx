"use client";
import Link from "next/link";
import { BuildSteps } from "@/components/DemandEngine";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useAuth } from "@/lib/auth";
import { useProfile } from "@/lib/profile";
import { useDemand } from "@/lib/useDemand";
import { useHotelDoc } from "@/lib/db";
import { useUiFlags } from "@/lib/ui";
import { distShort } from "@/lib/stays";
import { leaveSetupFocus } from "@/lib/setupFocus";

const day = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
type State = "done" | "now" | "wait" | "warn" | "skip" | "ask";

function Step({ state, title, detail, children }: { state: State; title: React.ReactNode; detail?: React.ReactNode; children?: React.ReactNode }) {
  return (
    <li className={`wl-step wl-${state} gs-row`}>
      <span className="wl-dot" aria-hidden>{state === "done" ? "✓" : state === "warn" ? "!" : state === "skip" ? "–" : ""}</span>
      <div style={{ display: "flex", flexDirection: "column", gap: 4, minWidth: 0, flex: 1 }}>
        <b>{state === "now" ? <span className="gs-shimmer">{title}</span> : title}</b>
        {detail && <span className="muted" style={{ fontSize: 14, lineHeight: 1.5 }}>{detail}</span>}
        {children && <div className="wl-actions">{children}</div>}
      </div>
    </li>
  );
}

/** First screen after sign-up, one line after another: website read, page live, events found (in the background), then two optional steps. */
export default function Welcome() {
  const router = useRouter();
  const { user } = useAuth();
  const { profile } = useProfile(user?.uid);
  const ui = useUiFlags(user?.uid);
  const { value: inboxMeta } = useHotelDoc<{ email?: string }>(user?.uid, { sub: ["meta", "inbox"], localName: "inbox" });
  const [since] = useState(() => Date.now());
  const [now, setNow] = useState(since);
  const [skipInbox, setSkipInbox] = useState(false);
  const { d } = useDemand(6000);
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, []);
  useEffect(() => { leaveSetupFocus(); }, []);
  const secs = Math.round((now - since) / 1000);

  const site = d?.website?.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "");
  const noSite = d && !d.website && !d.building && secs > 8;
  // Still building, or the build hasn't started reporting yet. Never wait more than three minutes.
  const reading = secs < 180 && (!d || d.building || (!d.published && !d.buildError && secs < 25));
  const live = !!d?.published;
  const events = d?.events || [];
  const looking = live && !events.length && secs < 300;
  const ready = live || noSite || (d && !reading);
  const inboxDone = !!inboxMeta?.email;
  const inboxSettled = inboxDone || skipInbox || ui.flags.skipped?.includes("inbox");

  // Leaving the welcome screen: Home shows no setup card after this.
  const finish = async (skipEmail = false) => {
    await ui.set({ gettingStartedHidden: true, welcomeDone: true, skipped: [...new Set([...(ui.flags.skipped || []), ...(skipInbox ? ["inbox"] : []), ...(skipEmail ? ["email"] : [])])] });
    router.push("/dashboard");
  };
  const skipStep = (id: "inbox") => { setSkipInbox(true); ui.set({ skipped: [...new Set([...(ui.flags.skipped || []), id])] }); };

  return (
    <div className={reading && !noSite ? "wl-wrap wl-busy" : "wl-wrap"}>
      <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
        <span className="label">Welcome{profile?.name ? `, ${profile.name}` : ""}</span>
        <h1 style={{ fontSize: "clamp(34px,4.4vw,50px)", lineHeight: 1.04 }}>{live && events.length ? "You're on the map." : reading && !noSite ? "Building your hotel page" : "Your studio is ready"}</h1>
        <p className="muted" style={{ fontSize: 16 }}>{live ? "Your page is live. While we finish finding events, two optional steps." : reading && !noSite ? "About a minute. You can leave this page; we keep building and it shows on your dashboard." : "Two optional steps, then you're in."}</p>
      </div>

      {reading && !noSite ? (
        <div className="wl-build">
          <BuildSteps site={site || ""} light />
          <div className="wl-prev" aria-hidden>
            <div className="wl-bar"><i /><i /><i /><span>boutiquehotelscmo.com/stays/hotel/{(profile?.name || "your-hotel").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")}</span></div>
            <div className="wl-hero sk-shine" />
            <div className="wl-body">
              <b>{profile?.name || "Your hotel"}</b>
              <span className="wl-line sk-shine" style={{ width: "62%" }} />
              <span className="wl-line sk-shine" style={{ width: "88%" }} />
              <span className="wl-line sk-shine" style={{ width: "74%" }} />
              <div className="wl-row"><span className="wl-chip sk-shine" /><span className="wl-chip sk-shine" /><span className="wl-book">Book now →</span></div>
            </div>
          </div>
        </div>
      ) : <ol className="wl-steps">
        {noSite ? (
          <Step state="ask" title={<>Add your website <span className="wl-opt">Recommended</span></>} detail="We build your free hotel page, your photos and your emails from it, so travellers can find and book you.">
            <Link href="/hotel-page?setup=1" className="btn btn-sm">Add website</Link>
          </Step>
        ) : <>
          {reading ? null : <Step state={d?.photos || live ? "done" : "warn"} title={`Read ${site || "your website"}`} detail={d ? `${d.photos} photo${d.photos === 1 ? "" : "s"} and your description` : undefined} />}
          {!reading && <Step state={live ? "done" : "warn"} title={live ? "Your hotel page is live" : "Your page needs one more thing"}
            detail={live ? <Link href={`/stays/hotel/${d!.slug}`} target="_blank" className="wl-link">View your page ↗</Link> : <>{d?.buildError || !d?.photos ? `We couldn't read everything from ${site || "your website"} (some large hotel sites block it). ` : ""}{d?.problems.length ? d.problems.join(" ") : "Add a few photos and a short description, then publish."} <Link href="/hotel-page?setup=1" className="btn btn-sm" style={{ marginTop: 8 }}>Add photos and publish →</Link></>} />}
          {live && <Step state={events.length ? "done" : looking ? "now" : "skip"} title={events.length ? `${d?.eventsCount || events.length} events near you, each with a page` : looking ? "Finding concerts, games and shows near you…" : "No big events nearby right now"}
            detail={events.length ? <>First up: <b style={{ fontWeight: 600 }}>{events[0].name}</b>, {day(events[0].date)} at {events[0].venue}{events[0].miles != null ? ` (${distShort(events[0].miles, events[0].country)})` : ""}.</>
              : looking ? "This runs in the background. Carry on below; it keeps going." : "We check every day and add pages as events are announced."} />}
        </>}

        {ready && (
          <Step state={inboxDone ? "done" : inboxSettled ? "skip" : "ask"} title={<>Connect your inbox <span className="wl-opt">Optional</span></>}
            detail={inboxDone ? "Connected. We'll list enquiries that never got a reply." : inboxSettled ? "Skipped. You can connect it any time from Inbox." : "See guest enquiries from the last 30 days that never got a reply, and what each could be worth."}>
            {!inboxSettled && <><Link href="/inbox?setup=1" className="btn btn-sm btn-o">Connect inbox</Link><button type="button" className="gs-skip" onClick={() => skipStep("inbox")}>Later</button></>}
          </Step>
        )}

        {ready && (
          <Step state="ask" title={<>Write your first email <span className="wl-opt">Optional</span></>} detail="A short, well-designed email to bring past guests back, in your hotel's voice. You can do this later.">
            <Link href="/campaigns/new?setup=1" className="btn btn-sm btn-o" onClick={() => ui.set({ gettingStartedHidden: true, welcomeDone: true })}>Write email</Link>
          </Step>
        )}
      </ol>}

      {ready
        ? <div className="wl-done"><span className="muted">The optional steps can wait. Everything stays on your dashboard.</span><button type="button" className="btn" onClick={() => finish(false)}>Go to my dashboard →</button></div>
        : <button type="button" className="auth-link" style={{ alignSelf: "center", fontSize: 14 }} onClick={() => finish(false)}>Skip to my dashboard →</button>}
    </div>
  );
}
