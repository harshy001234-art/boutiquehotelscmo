"use client";
import { useEffect, useRef } from "react";
import { useReducedMotion } from "@/lib/useInView";

export function HeroHeading() {
  const heading = useRef<HTMLHeadingElement>(null);
  const reduced = useReducedMotion();
  useEffect(() => {
    const element = heading.current;
    if (!element || reduced) return;
    let frame = 0;
    // Absolute scroll progress makes the zoom fully reversible, without timers.
    const render = () => {
      frame = 0;
      const range = Math.max(240, window.innerHeight * .42);
      const progress = Math.min(1, Math.max(0, window.scrollY / range));
      const mobile = window.innerWidth < 800;
      // Counter the page's upward travel so the headline advances straight toward the viewer.
      element.style.transform = `translate3d(0,${window.scrollY * progress * .6}px,0) scale(${1 + progress * (mobile ? 1.4 : 1.9)})`;
      element.style.opacity = String(1 - Math.min(1, Math.max(0, (progress - .15) / .55)));
    };
    const schedule = () => { if (!frame) frame = requestAnimationFrame(render); };
    render();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      element.style.removeProperty("transform");
      element.style.removeProperty("opacity");
    };
  }, [reduced]);
  return <div className="hero-heading-frame"><h1 ref={heading} className="h1 hero-2l hero-scroll-heading"><span>Grow direct bookings.</span> <span>Keep more revenue.</span> <span>No booking fees.</span></h1></div>;
}
