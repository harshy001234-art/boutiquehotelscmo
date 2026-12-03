"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import Link from "next/link";
import gsap from "gsap";
import { Observer } from "gsap/Observer";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { ScrollToPlugin } from "gsap/ScrollToPlugin";
import { useReducedMotion } from "@/lib/useInView";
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
  const [scrollEnabled, setScrollEnabled] = useState(false);
  const reduced = useReducedMotion();
  const track = useRef<HTMLDivElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const demoRef = useRef<HTMLDivElement>(null);
  const activeRef = useRef(0);
  const mountedRef = useRef(false);

  // The sidebar, keyboard and scroll observer all write through one index.
  const select = (index: number) => {
    const next = Math.max(0, Math.min(features.length - 1, index));
    if (next === activeRef.current) return;
    activeRef.current = next;
    setActive(next);
  };

  useLayoutEffect(() => {
    if (!mountedRef.current) {
      mountedRef.current = true;
      return;
    }
    if (reduced || !titleRef.current || !demoRef.current) return;
    // Animate only the changing content. The workspace and its height never move.
    const tween = gsap.fromTo(
      [titleRef.current, demoRef.current],
      { autoAlpha: 0, y: 12 },
      { autoAlpha: 1, y: 0, duration: 0.32, stagger: 0.04, ease: "power3.out", clearProps: "transform,opacity,visibility" },
    );
    return () => { tween.kill(); gsap.set([titleRef.current, demoRef.current].filter(Boolean), { clearProps: "transform,opacity,visibility" }); };
  }, [active, reduced]);

  useEffect(() => {
    const query = window.matchMedia("(min-width: 801px) and (min-height: 600px) and (prefers-reduced-motion: no-preference)");
    const update = () => setScrollEnabled(query.matches);
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);

  useEffect(() => {
    const node = track.current;
    if (!node || !scrollEnabled) return;
    gsap.registerPlugin(ScrollTrigger, Observer, ScrollToPlugin);

    let inputLocked = false;
    let lastInput = 0;
    let unlockAt = 0;
    let unlockTimer: ReturnType<typeof setTimeout> | undefined;
    let pinned = false;
    let pin: ScrollTrigger;

    const unlockAfterMomentum = () => {
      clearTimeout(unlockTimer);
      const remaining = Math.max(unlockAt - performance.now(), 100 - (performance.now() - lastInput));
      if (remaining > 0) unlockTimer = setTimeout(unlockAfterMomentum, remaining);
      else inputLocked = false;
    };

    const release = (direction: number) => {
      pinned = false;
      observer.disable();
      window.dispatchEvent(new Event("platform-scroll-resume"));
      if (direction > 0) {
        window.dispatchEvent(new CustomEvent("platform-snap-request", { detail: { index: 0 } }));
        return;
      }
      // Cross the pin boundary ourselves: the boundary gesture was prevented by Observer.
      const y = direction > 0 ? pin.end + 2 : pin.start - 2;
      window.dispatchEvent(new CustomEvent("platform-scroll-jump", { detail: { y } }));
    };

    const observer = Observer.create({
      type: "wheel,touch",
      preventDefault: true,
      allowClicks: true,
      tolerance: 15,
      onChangeY: (self) => {
        if (!pinned) return;
        const direction = Math.sign(self.deltaY);
        if (!direction) return;
        lastInput = performance.now();
        if (inputLocked) {
          unlockAfterMomentum();
          return;
        }
        // One gesture starts one step, even when it produces many wheel events.
        inputLocked = true;
        unlockAt = lastInput + 350; // Match the transition, then wait for a brief quiet gap in trackpad input.
        unlockAfterMomentum();
        const next = activeRef.current + direction;
        if (next < 0 || next >= features.length) release(direction);
        else select(next);
      },
    });
    observer.disable();

    const context = gsap.context(() => {
      pin = ScrollTrigger.create({
        trigger: node,
        start: "top 96px",
        end: "+=500",
        pin: true,
        anticipatePin: 1,
        invalidateOnRefresh: true,
        onEnter: (self) => {
          pinned = true;
          select(0);
          // ScrollTrigger may call onEnter during create(), before `pin` is assigned.
          window.dispatchEvent(new CustomEvent("platform-scroll-lock", { detail: { y: self.start + 2 } }));
          observer.enable();
        },
        onEnterBack: (self) => {
          pinned = true;
          select(features.length - 1);
          window.dispatchEvent(new CustomEvent("platform-scroll-lock", { detail: { y: self.end - 2 } }));
          observer.enable();
        },
        onLeave: () => { pinned = false; observer.disable(); window.dispatchEvent(new Event("platform-scroll-resume")); },
        onLeaveBack: () => { pinned = false; observer.disable(); window.dispatchEvent(new Event("platform-scroll-resume")); },
      });
    }, node);

    return () => {
      clearTimeout(unlockTimer);
      observer.kill();
      context.revert();
      window.dispatchEvent(new Event("platform-scroll-resume"));
    };
  }, [scrollEnabled]);

  const { title, Component } = features[active];
  return <section id="platform" className="container showcase" aria-labelledby="showcase-title"
    onKeyDown={(event) => {
      if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
      event.preventDefault();
      select(activeRef.current + (event.key === "ArrowDown" ? 1 : -1));
    }}>
    <div className="showcase-intro"><div><span className="showcase-label">BUILT AROUND YOUR HOTEL</span><h2 className="h2" id="showcase-title">More bookings from guests you already have.</h2></div><p className="lead">Set up your hotel once, in about five minutes. Every reply, offer, guest email and review answer is then written in your voice, ready to send.</p></div>
    <div ref={track} className={`showcase-track${scrollEnabled ? " is-scroll-sequence" : ""}`}><div className="showcase-workspace"><nav className="showcase-nav" aria-label="Explore platform features">{features.map((f, i) => <button type="button" key={f.label} aria-pressed={active === i} aria-controls="showcase-preview" onClick={() => select(i)}>{f.label}<span aria-hidden="true">↗</span></button>)}<Link href="/signup">Explore with a free trial</Link></nav>
    <div className="showcase-preview" id="showcase-preview" role="region" aria-label={features[active].label} aria-live="polite"><span className="showcase-label">PLATFORM OVERVIEW</span><h3 ref={titleRef}>{title}</h3><div ref={demoRef} className="showcase-demo" key={active}><Component /></div><div className="showcase-footer"><span>Made for independent hospitality.</span><Link href="/signup">Start free trial</Link></div></div></div>
    </div>
  </section>;
}
