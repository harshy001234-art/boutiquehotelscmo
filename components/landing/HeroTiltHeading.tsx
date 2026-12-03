"use client";

import { useEffect, useRef } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

const lines = ["Grow direct bookings.", "Keep more revenue.", "No booking fees."];

export function HeroTiltHeading() {
  const frameRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const frame = frameRef.current;
    const stage = frame?.closest<HTMLElement>(".hero-scroll-stage");
    if (!frame || !stage) return;

    gsap.registerPlugin(ScrollTrigger);
    const media = gsap.matchMedia();
    const context = gsap.context(() => {
      // The reduced-motion query creates no timeline, leaving the heading readable.
      media.add("(prefers-reduced-motion: no-preference)", () => {
        const headingLines = gsap.utils.toArray<HTMLElement>(".hero-line");
        const timeline = gsap.timeline({
          scrollTrigger: {
            trigger: stage,
            start: "top top",
            end: () => `+=${parseFloat(getComputedStyle(stage).getPropertyValue("--hero-tilt-distance"))}`,
            scrub: 0.8,
            invalidateOnRefresh: true,
          },
        });

        headingLines.forEach((line, index) => {
          const start = index * 0.12;
          // Hold full opacity through 75 degrees, then fade during the final 15.
          timeline.to(line, {
            rotateX: -75,
            transformOrigin: "bottom center",
            force3D: true,
            duration: 0.83,
            ease: "none",
          }, start);
          timeline.to(line, {
            rotateX: -90,
            opacity: 0,
            force3D: true,
            duration: 0.17,
            ease: "none",
          }, start + 0.83);
        });
      });
    }, frame);

    return () => {
      media.revert();
      context.revert();
    };
  }, []);

  return (
    <div ref={frameRef} className="hero-heading-frame">
      <h1 className="h1 hero-2l">
        {lines.map((line) => <span className="hero-line" key={line}>{line}</span>)}
      </h1>
    </div>
  );
}
