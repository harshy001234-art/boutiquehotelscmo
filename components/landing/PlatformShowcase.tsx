"use client";
import { useEffect, useRef, useState } from "react";
import { useReducedMotion } from "@/lib/useInView";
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
  const track = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();
  const [scrollEnabled, setScrollEnabled] = useState(false);
  const activeRef = useRef(0);
  const gesture = useRef({ last: 0, direction: 0, consumed: false });
  useEffect(() => {
    const query = window.matchMedia("(min-width: 801px) and (min-height: 600px)");
    const update = () => setScrollEnabled(query.matches && !reduced);
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, [reduced]);
  useEffect(() => {
    if (!scrollEnabled) return;
    const onWheel = (event: WheelEvent) => {
      const node = track.current;
      if (!node || event.ctrlKey || Math.abs(event.deltaY) < 5) return;
      const rect = node.getBoundingClientRect();
      if (rect.top > 100 || rect.bottom < window.innerHeight - 24) return;
      const direction = Math.sign(event.deltaY);
      const now = performance.now();
      const current = gesture.current;
      if (now - current.last > 260 || current.direction !== direction) current.consumed = false;
      current.last = now;
      current.direction = direction;
      if ((direction < 0 && activeRef.current === 0) || (direction > 0 && activeRef.current === features.length - 1)) return;
      event.preventDefault();
      if (current.consumed) return;
      current.consumed = true;
      const next = Math.max(0, Math.min(features.length - 1, activeRef.current + direction));
      activeRef.current = next;
      setActive(next);
    };
    window.addEventListener("wheel", onWheel, { passive: false, capture: true });
    return () => window.removeEventListener("wheel", onWheel, true);
  }, [scrollEnabled]);
  const select = (index: number) => {
    activeRef.current = index;
    setActive(index);
  };
  const { title, Component } = features[active];
  return <section id="platform" className="container showcase" aria-labelledby="showcase-title">
    <div className="showcase-intro"><div><span className="showcase-label">BUILT AROUND YOUR HOTEL</span><h2 className="h2" id="showcase-title">More bookings from guests you already have.</h2></div><p className="lead">Set up your hotel once, in about five minutes. Every reply, offer, guest email and review answer is then written in your voice, ready to send.</p></div>
    <div ref={track} data-lenis-prevent className={`showcase-track${scrollEnabled ? " is-scroll-sequence" : ""}`}><div className="showcase-workspace"><nav className="showcase-nav" aria-label="Explore platform features">{features.map((f,i) => <button type="button" key={f.label} aria-pressed={active === i} aria-controls="showcase-preview" onClick={() => select(i)}>{f.label}<span aria-hidden="true">↗</span></button>)}<Link href="/signup">Explore with a free trial</Link></nav>
    <div className="showcase-preview" id="showcase-preview" role="region" aria-label={features[active].label}><span className="showcase-label">PLATFORM OVERVIEW</span><h3>{title}</h3><div className="showcase-demo" key={active}><Component /></div><div className="showcase-footer"><span>Made for independent hospitality.</span><Link href="/signup">Start free trial</Link></div></div></div>
    </div>
  </section>;
}
