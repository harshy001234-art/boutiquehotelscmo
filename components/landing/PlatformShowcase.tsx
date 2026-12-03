"use client";

import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import Link from "next/link";
import { Button } from "@astryxdesign/core/Button";
import { Card } from "@astryxdesign/core/Card";
import gsap from "gsap";
import { Observer } from "gsap/Observer";
import { ScrollTrigger } from "gsap/ScrollTrigger";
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
  const current = useRef(0);
  const workspace = useRef<HTMLElement>(null);
  const content = useRef<HTMLElement>(null);
  const { title, Component } = features[active];

  function select(index: number) {
    current.current = index;
    setActive(index);
  }

  useEffect(() => {
    gsap.registerPlugin(ScrollTrigger, Observer);
    const media = gsap.matchMedia();
    media.add("(prefers-reduced-motion: no-preference) and (min-width: 1000px) and (min-height: 760px)", () => {
      const panel = workspace.current;
      if (!panel) return;
      let nextGesture = 0;
      const observer = Observer.create({
        type: "wheel,touch",
        preventDefault: true,
        allowClicks: true,
        tolerance: 12,
        onChangeY: ({ deltaY }) => {
          const now = performance.now();
          const blocked = now < nextGesture;
          nextGesture = now + 550;
          if (blocked) return;
          const next = current.current + Math.sign(deltaY);
          if (next >= 0 && next < features.length) {
            select(next);
            return;
          }
          observer.disable();
          if (next >= features.length) {
            window.dispatchEvent(new CustomEvent("platform-snap-request", { detail: { index: 0 } }));
          } else {
            window.scrollTo({ top: Math.max(0, trigger.start - 48), behavior: "smooth" });
          }
        },
      });
      observer.disable();
      const trigger = ScrollTrigger.create({
        trigger: panel,
        start: "top 80px",
        end: "+=360",
        pin: true,
        onEnter: () => {
          if (panel.offsetHeight < window.innerHeight - 100) observer.enable();
        },
        onEnterBack: () => {
          if (panel.offsetHeight < window.innerHeight - 100) observer.enable();
        },
        onLeave: () => observer.disable(),
        onLeaveBack: () => observer.disable(),
      });
      const release = () => observer.disable();
      window.addEventListener("keydown", release);
      return () => {
        window.removeEventListener("keydown", release);
        observer.kill();
      };
    });
    return () => media.revert();
  }, []);

  useEffect(() => {
    const media = gsap.matchMedia();
    media.add("(prefers-reduced-motion: no-preference)", () => {
      gsap.from(content.current, { opacity: 0, y: 18, duration: .38, ease: "power3.out", clearProps: "transform,opacity" });
    });
    return () => media.revert();
  }, [active]);

  function onTabKey(event: KeyboardEvent<HTMLDivElement>) {
    const { key } = event;
    let next: number;
    if (key === "Home") next = 0;
    else if (key === "End") next = features.length - 1;
    else if (["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(key)) {
      const forward = key === "ArrowRight" || key === "ArrowDown";
      next = (active + (forward ? 1 : -1) + features.length) % features.length;
    } else return;
    event.preventDefault();
    select(next);
    event.currentTarget.querySelectorAll("button")[next]?.focus();
  }

  return (
    <section id="platform" className="container showcase" aria-labelledby="showcase-title">
      <div className="showcase-intro">
        <div>
          <span className="showcase-label">Platform overview</span>
          <h2 className="h2" id="showcase-title">More bookings from guests you already have.</h2>
        </div>
        <p className="lead">Set up your hotel once, in about five minutes. Every reply, offer, guest email and review answer is then written in your voice, ready to send.</p>
      </div>
      <section ref={workspace} className="showcase-workspace" aria-label="Platform feature preview">
       <Card padding={0} width="100%">
        <section className="showcase-layout" aria-label="Feature tabs and preview">
        <div className="showcase-tabs" role="tablist" aria-label="Explore platform features" onKeyDown={onTabKey}>
          {features.map(({ label }, i) => (
            <button key={label} type="button" role="tab" id={`showcase-tab-${i}`}
              aria-selected={active === i} aria-controls="showcase-preview"
              tabIndex={active === i ? 0 : -1} onClick={() => select(i)}>
              {label}
            </button>
          ))}
        </div>
        <div className="showcase-preview" id="showcase-preview" role="tabpanel" aria-labelledby={`showcase-tab-${active}`} tabIndex={0}>
          <section ref={content} className="showcase-content" key={active}>
            <h3>{title}</h3>
            <div className="showcase-demo"><Component /></div>
          </section>
          <div className="showcase-footer">
            <span>Made for independent hospitality.</span>
            <Button as={Link} href="/signup" variant="ghost" label="Start free trial" />
          </div>
        </div>
        </section>
       </Card>
      </section>
    </section>
  );
}
