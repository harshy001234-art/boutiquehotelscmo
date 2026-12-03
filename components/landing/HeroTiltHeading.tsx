"use client";

import { useEffect, useRef } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

const lines = ["Grow direct bookings.", "Keep more revenue.", "No booking fees."];

export function HeroTiltHeading() {
  const frameRef = useRef<HTMLDivElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    const frame = frameRef.current;
    const heading = headingRef.current;
    const stage = frame?.closest<HTMLElement>(".hero-scroll-stage");
    if (!frame || !heading || !stage) return;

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

        // The top edge comes toward the viewer. No scale or translateZ is used.
        timeline.to(heading, {
          rotateX: -55,
          transformOrigin: "bottom center",
          force3D: true,
          duration: 0.7,
          ease: "none",
        });
        // Fade before the plane looks paper-thin, then finish the hidden rotation.
        timeline.to(heading, {
          rotateX: -70,
          opacity: 0,
          force3D: true,
          duration: 0.25,
          ease: "none",
        });
        timeline.to(heading, {
          rotateX: -90,
          duration: 0.05,
          ease: "none",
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
      <h1 ref={headingRef} className="h1 hero-2l">
        {lines.map((line) => <span className="hero-line" key={line}>{line}</span>)}
      </h1>
    </div>
  );
}
