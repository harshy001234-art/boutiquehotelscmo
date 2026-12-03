"use client";

import { useEffect, useRef } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

const lines = ["Grow direct bookings.", "Keep more revenue.", "No booking fees."];

export function HeroTiltHeading() {
  const frameRef = useRef<HTMLDivElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const revealRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    const frame = frameRef.current;
    const heading = headingRef.current;
    const reveal = revealRef.current;
    const stage = frame?.closest<HTMLElement>(".hero-scroll-stage");
    if (!frame || !heading || !reveal || !stage) return;
    const lines = Array.from(heading.querySelectorAll<HTMLElement>(".hero-line"));

    gsap.registerPlugin(ScrollTrigger);
    const media = gsap.matchMedia();
    const context = gsap.context(() => {
      // The reduced-motion query creates no timeline, leaving the heading readable.
      media.add("(prefers-reduced-motion: no-preference)", () => {
        const timeline = gsap.timeline({
          scrollTrigger: {
            trigger: stage,
            start: "top top",
            end: () => `+=${parseFloat(getComputedStyle(stage).getPropertyValue("--hero-tilt-distance"))}`,
            scrub: 0.8,
            invalidateOnRefresh: true,
          },
        });

        gsap.set(lines, { rotateX: -22, opacity: 1, transformOrigin: "bottom center", force3D: true });
        gsap.set(reveal, { rotateX: 75, opacity: 0, transformOrigin: "bottom center", force3D: true });

        // Each line behaves like a hinged panel: it stays solid until -75deg,
        // then fades during the final 15deg. No scale/zoom is used.
        lines.forEach((line, index) => {
          const at = index * 0.12;
          timeline.to(line, { rotateX: -75, duration: 0.42, ease: "none" }, at);
          timeline.to(line, { rotateX: -90, opacity: 0, duration: 0.13, ease: "none" }, at + 0.42);
        });
        timeline.to(reveal, { rotateX: 0, opacity: 1, duration: 0.34, ease: "none" }, 0.48);
      });
    }, frame);

    return () => {
      media.revert();
      context.revert();
    };
  }, []);

  return (
    <div ref={frameRef} className="hero-heading-frame">
      <div className="hero-heading-slot">
      <h1 ref={headingRef} className="h1 hero-2l">
        {lines.map((line) => <span className="hero-line" key={line}>{line}</span>)}
      </h1>
      <h2 ref={revealRef} className="h1 hero-2l hero-reveal" aria-hidden="true">30 Days Free Trial</h2>
      </div>
    </div>
  );
}
