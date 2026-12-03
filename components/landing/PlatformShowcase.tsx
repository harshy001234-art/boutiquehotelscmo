"use client";
import { useState } from "react";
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
  const { title, Component } = features[active];
  return <section id="platform" className="container showcase" aria-labelledby="showcase-title">
    <div className="showcase-intro"><div><span className="showcase-label">BUILT AROUND YOUR HOTEL</span><h2 className="h2" id="showcase-title">More bookings from guests you already have.</h2></div><p className="lead">Set up your hotel once, in about five minutes. Every reply, offer, guest email and review answer is then written in your voice, ready to send.</p></div>
    <div className="showcase-workspace"><nav className="showcase-nav" aria-label="Explore platform features">{features.map((f,i) => <button type="button" key={f.label} aria-pressed={active === i} aria-controls="showcase-preview" onClick={() => setActive(i)}>{f.label}<span aria-hidden="true">↗</span></button>)}<Link href="/signup">Explore with a free trial</Link></nav>
    <div className="showcase-preview" id="showcase-preview" role="region" aria-label={features[active].label}><span className="showcase-label">PLATFORM OVERVIEW</span><h3>{title}</h3><div className="showcase-demo" key={active}><Component /></div><div className="showcase-footer"><span>Made for independent hospitality.</span><Link href="/signup">Start free trial</Link></div></div></div>
  </section>;
}
