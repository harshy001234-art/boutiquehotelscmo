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
  const step = useRef(480);
  const activeRef = useRef(0);
  const lockUntil = useRef(0);
  // Native page scrolling drives the sequence; no wheel cancellation or scroll lock.
  useEffect(() => {
    const query = window.matchMedia("(min-height: 480px)");
    const update = () => setScrollEnabled(query.matches && !reduced);
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, [reduced]);
  useEffect(() => {
    if (!scrollEnabled || !track.current) return;
    let frame = 0;
    const measure = () => {
      frame = 0;
      const node = track.current;
      if (!node) return;
      step.current = Math.max(360, window.innerHeight * .65);
      node.style.setProperty("--showcase-travel", `${step.current * features.length}px`);
      const distance = 96 - node.getBoundingClientRect().top;
      const index = Math.max(0, Math.min(features.length - 1, Math.floor(distance / step.current)));
      activeRef.current = index;
      setActive(index);
    };
    const schedule = () => { if (!frame) frame = requestAnimationFrame(measure); };
    measure();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    return () => { cancelAnimationFrame(frame); window.removeEventListener("scroll", schedule); window.removeEventListener("resize", schedule); };
  }, [scrollEnabled]);
  useEffect(() => {
    if (!scrollEnabled) return;
    const onWheel = (event: WheelEvent) => {
      const node = track.current;
      if (!node || event.ctrlKey || Math.abs(event.deltaY) < 5) return;
      const rect = node.getBoundingClientRect();
      if (rect.top > 100 || rect.bottom < window.innerHeight - 24) return;
      const direction = Math.sign(event.deltaY);
      if ((direction < 0 && activeRef.current === 0) || (direction > 0 && activeRef.current === features.length - 1)) return;
      event.preventDefault();
      if (performance.now() < lockUntil.current) return;
      lockUntil.current = performance.now() + 750;
      const next = Math.max(0, Math.min(features.length - 1, activeRef.current + direction));
      activeRef.current = next;
      setActive(next);
      const top = window.scrollY + rect.top - 96;
      window.scrollTo({ top: top + (next + .12) * step.current, behavior: "instant" });
    };
    window.addEventListener("wheel", onWheel, { passive: false, capture: true });
    return () => window.removeEventListener("wheel", onWheel, true);
  }, [scrollEnabled]);
  const select = (index: number) => {
    activeRef.current = index;
    setActive(index);
    if (scrollEnabled && track.current) {
      const top = window.scrollY + track.current.getBoundingClientRect().top - 96;
      window.scrollTo({ top: top + (index + .1) * step.current, behavior: "instant" });
    }
  };
  const { title, Component } = features[active];
  return <section id="platform" className="container showcase" aria-labelledby="showcase-title">
    <div className="showcase-intro"><div><span className="showcase-label">BUILT AROUND YOUR HOTEL</span><h2 className="h2" id="showcase-title">More bookings from guests you already have.</h2></div><p className="lead">Set up your hotel once, in about five minutes. Every reply, offer, guest email and review answer is then written in your voice, ready to send.</p></div>
    <div ref={track} data-lenis-prevent className={`showcase-track${scrollEnabled ? " is-scroll-sequence" : ""}`}><div className="showcase-workspace"><nav className="showcase-nav" aria-label="Explore platform features">{features.map((f,i) => <button type="button" key={f.label} aria-pressed={active === i} aria-controls="showcase-preview" onClick={() => select(i)}>{f.label}<span aria-hidden="true">↗</span></button>)}<Link href="/signup">Explore with a free trial</Link></nav>
    <div className="showcase-preview" id="showcase-preview" role="region" aria-label={features[active].label}><span className="showcase-label">PLATFORM OVERVIEW</span><h3>{title}</h3><div className="showcase-demo" key={active}><Component /></div><div className="showcase-footer"><span>Made for independent hospitality.</span><Link href="/signup">Start free trial</Link></div></div></div>
    </div>
  </section>;
}
