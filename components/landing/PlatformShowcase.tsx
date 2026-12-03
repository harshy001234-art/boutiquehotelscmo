"use client";

import { useEffect, useState, type KeyboardEvent } from "react";
import Link from "next/link";
import { InboxCard, ProposalCard, EventRadarCard, GuestListCard, ResultsCard, CalendarCard, AutoReplyCard, StaysCard, JourneyCard } from "./PlatformCards";

const features = [
  { label: "Enquiry inbox", title: "Win the enquiry.", Component: InboxCard },
  { label: "Instant offers", title: "Make every offer personal.", Component: ProposalCard },
  { label: "Event Radar", title: "Find your next opportunity.", Component: EventRadarCard },
  { label: "Guest list", title: "Build lasting relationships.", Component: GuestListCard },
  { label: "Results", title: "See what worked.", Component: ResultsCard },
  { label: "Calendar", title: "Stay one step ahead.", Component: CalendarCard },
  { label: "Auto replies", title: "Reply in your voice.", Component: AutoReplyCard },
  { label: "Hotel page", title: "Welcome direct bookings.", Component: StaysCard },
  { label: "Guest journeys", title: "Bring guests back.", Component: JourneyCard },
];

export function PlatformShowcase() {
  const [active, setActive] = useState(0);
  useEffect(() => {
    const syncFeature = () => {
      if (window.location.hash === "#enquiry-inbox") setActive(0);
      if (window.location.hash === "#instant-offers") setActive(1);
    };
    syncFeature();
    window.addEventListener("hashchange", syncFeature);
    return () => window.removeEventListener("hashchange", syncFeature);
  }, []);
  const { title, Component } = features[active];

  function onTabKey(event: KeyboardEvent<HTMLDivElement>) {
    const { key } = event;
    let next: number;
    if (key === "Home") next = 0;
    else if (key === "End") next = features.length - 1;
    else if (key === "ArrowLeft" || key === "ArrowRight") {
      next = (active + (key === "ArrowRight" ? 1 : -1) + features.length) % features.length;
    } else return;
    event.preventDefault();
    setActive(next);
    event.currentTarget.querySelectorAll("button")[next]?.focus();
  }

  return (
    <section id="platform" className="container showcase" aria-labelledby="showcase-title">
      <div className="showcase-intro">
        <div>
          <span className="badge showcase-badge">Platform overview<span className="dot" aria-hidden="true">→</span></span>
          <h2 className="h2" id="showcase-title">More bookings from guests you already have.</h2>
        </div>
        <p className="lead">Set up your hotel once, in about five minutes. Every reply, offer, guest email and review answer is then written in your voice, ready to send.</p>
      </div>
      <div className="showcase-workspace">
        <div className="showcase-tabs" role="tablist" aria-label="Explore platform features" onKeyDown={onTabKey}>
          {features.map(({ label }, i) => (
            <button key={label} type="button" role="tab" id={["enquiry-inbox", "instant-offers"][i] ?? `showcase-tab-${i}`}
              aria-selected={active === i} aria-controls="showcase-preview"
              tabIndex={active === i ? 0 : -1} onClick={() => setActive(i)}>
              {label}
            </button>
          ))}
        </div>
        <div className="showcase-preview" id="showcase-preview" role="tabpanel" aria-labelledby={["enquiry-inbox", "instant-offers"][active] ?? `showcase-tab-${active}`} tabIndex={0}>
          <div className="showcase-content" key={active}>
            <h3>{title}</h3>
            <div className="showcase-demo"><Component /></div>
          </div>
          <div className="showcase-footer">
            <span>Made for independent hospitality.</span>
            <Link href="/signup">Start free trial</Link>
          </div>
        </div>
      </div>
    </section>
  );
}
