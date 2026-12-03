"use client";

import React, { useEffect, useRef } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

const lines = ["Grow direct bookings.", "Keep more revenue.", "No booking fees."];

export function HeroTiltHeading() {
  const frameRef = useRef<HTMLDivElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const revealRef = useRef<HTMLHeadingElement>(null);
  const leftCardRef = useRef<HTMLDivElement>(null);
  const rightCardRef = useRef<HTMLDivElement>(null);
  const leftArtRef = useRef<SVGSVGElement>(null);
  const rightArtRef = useRef<SVGSVGElement>(null);
  const leftCountRef = useRef<HTMLSpanElement>(null);
  const directCountRef = useRef<HTMLSpanElement>(null);
  const feesCountRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const frame = frameRef.current;
    const heading = headingRef.current;
    const reveal = revealRef.current;
    const stage = frame?.closest<HTMLElement>(".hero-scroll-stage");
    if (!frame || !heading || !reveal || !stage) return;
    const lines = Array.from(heading.querySelectorAll<HTMLElement>(".hero-line"));
    const leftCard = leftCardRef.current;
    const rightCard = rightCardRef.current;
    const leftArt = leftArtRef.current;
    const rightArt = rightArtRef.current;
    const paths = [...(leftArt ? Array.from(leftArt.querySelectorAll<SVGPathElement>("path")) : []), ...(rightArt ? Array.from(rightArt.querySelectorAll<SVGPathElement>("path")) : [])];
    const cards = [leftCard, rightCard].filter(Boolean) as HTMLDivElement[];
    const art = [leftArt, rightArt].filter(Boolean) as SVGSVGElement[];

    gsap.registerPlugin(ScrollTrigger);
    const media = gsap.matchMedia();
    const context = gsap.context(() => {
      const allVisuals = [...cards, ...art];
      // The reduced-motion query creates no timeline, leaving the heading readable.
      media.add("(prefers-reduced-motion: no-preference)", () => {
        gsap.set(paths, { strokeDasharray: 900, strokeDashoffset: 900 });
        gsap.to(frame.querySelectorAll(".hero-spark-line"), { strokeDashoffset: 0, duration: .9, delay: .25, stagger: .12, ease: "power2.out" });
        gsap.set(lines, { rotateX: -22, opacity: 1, transformOrigin: "bottom center", force3D: true });
        gsap.set(reveal, { rotateX: 75, opacity: 0, transformOrigin: "bottom center", force3D: true });
        gsap.fromTo(cards, { y: 24, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: .8, stagger: .14, ease: "power3.out", delay: .18 });
        gsap.fromTo(art, { y: 18, autoAlpha: 0 }, { y: 0, autoAlpha: .42, duration: 1.1, stagger: .12, ease: "power2.out", delay: .18 });
        gsap.to(paths, { strokeDashoffset: 0, duration: 1.8, stagger: .08, ease: "power2.out", delay: .25 });
        gsap.to(leftCard, { y: "+=7", duration: 4.5, repeat: -1, yoyo: true, ease: "sine.inOut", delay: .3 });
        gsap.to(rightCard, { y: "-=7", duration: 4.5, repeat: -1, yoyo: true, ease: "sine.inOut", delay: .75 });

        const count = { bookings: 0, direct: 0, fees: 0 };
        gsap.to(count, { bookings: 42, direct: 84, fees: 4820, duration: 1.4, delay: .35, ease: "power2.out", onUpdate: () => {
          if (leftCountRef.current) leftCountRef.current.textContent = `+${Math.round(count.bookings)}%`;
          if (directCountRef.current) directCountRef.current.textContent = `${Math.round(count.direct)}% direct`;
          if (feesCountRef.current) feesCountRef.current.textContent = `Saved $${Math.round(count.fees).toLocaleString("en-US")}/mo`;
        } });

        const moveLeft = gsap.quickTo(leftCard, "x", { duration: .55, ease: "power3.out" });
        const moveRight = gsap.quickTo(rightCard, "x", { duration: .55, ease: "power3.out" });
        const moveArtLeft = gsap.quickTo(leftArt, "x", { duration: .7, ease: "power3.out" });
        const moveArtRight = gsap.quickTo(rightArt, "x", { duration: .7, ease: "power3.out" });
        const onPointerMove = (event: PointerEvent) => {
          const rect = frame.getBoundingClientRect();
          const px = (event.clientX - rect.left) / rect.width - .5;
          moveLeft(px * -14); moveRight(px * 14); moveArtLeft(px * -8); moveArtRight(px * 8);
        };
        stage.addEventListener("pointermove", onPointerMove, { passive: true });

        const timeline = gsap.timeline({
          scrollTrigger: {
            trigger: stage,
            start: "top top",
            end: () => `+=${parseFloat(getComputedStyle(stage).getPropertyValue("--hero-tilt-distance"))}`,
            scrub: 0.8,
            invalidateOnRefresh: true,
          },
        });

        // Each line behaves like a hinged panel: it stays solid until -75deg,
        // then fades during the final 15deg. No scale/zoom is used.
        lines.forEach((line, index) => {
          const at = index * 0.12;
          timeline.to(line, { rotateX: -75, duration: 0.42, ease: "none" }, at);
          timeline.to(line, { rotateX: -90, opacity: 0, duration: 0.13, ease: "none" }, at + 0.42);
        });
        timeline.to(reveal, { rotateX: 0, opacity: 1, duration: 0.34, ease: "none" }, 0.48);
        timeline.fromTo(leftCard, { x: 0, autoAlpha: 1 }, { x: -45, autoAlpha: 0, duration: .5, ease: "none" }, 0);
        timeline.fromTo(rightCard, { x: 0, autoAlpha: 1 }, { x: 45, autoAlpha: 0, duration: .5, ease: "none" }, 0);
        timeline.fromTo(leftArt, { x: 0, autoAlpha: .42 }, { x: -35, autoAlpha: .16, duration: .5, ease: "none" }, 0);
        timeline.fromTo(rightArt, { x: 0, autoAlpha: .42 }, { x: 35, autoAlpha: .16, duration: .5, ease: "none" }, 0);
        return () => stage.removeEventListener("pointermove", onPointerMove);
      });
      media.add("(prefers-reduced-motion: reduce)", () => {
        gsap.set([...cards, ...paths, ...lines], { clearProps: "transform,visibility", opacity: 1 });
        gsap.set(reveal, { autoAlpha: 0 });
        gsap.set(art, { clearProps: "transform,visibility", autoAlpha: .42 });
      });
    }, frame);

    return () => {
      media.revert();
      context.revert();
    };
  }, []);

  return (
    <div ref={frameRef} className="hero-heading-frame">
      <div className="hero-decoration-layer" aria-hidden="true">
        <ForwardMetricCard ref={leftCardRef} side="left" countRef={leftCountRef} detailRef={directCountRef} tone="mint" badge="+42%" title="Direct Bookings ↑" />
        <ForwardMetricCard ref={rightCardRef} side="right" countRef={feesCountRef} tone="stone" badge="↓ 0% fees" title="OTA Fees ↓" />
        <HotelSilhouette ref={leftArtRef} side="left" />
        <HotelSilhouette ref={rightArtRef} side="right" />
      </div>
      <div className="hero-heading-slot">
      <h1 ref={headingRef} className="h1 hero-2l">
        {lines.map((line) => <span className="hero-line" key={line}>{line}</span>)}
      </h1>
      <h2 ref={revealRef} className="h1 hero-2l hero-reveal" aria-hidden="true">30 Days Free Trial</h2>
      </div>
    </div>
  );
}

type MetricProps = { side: "left" | "right"; tone: "mint" | "stone"; badge: string; title: string; countRef: React.RefObject<HTMLSpanElement | null>; detailRef?: React.RefObject<HTMLSpanElement | null> };
const MetricCard = ({ side, tone, badge, title, countRef, detailRef }: MetricProps, ref: React.ForwardedRef<HTMLDivElement>) => (
  <div ref={ref} className={`hero-metric-card hero-metric-${side} hero-metric-${tone}`}>
    <div className="hero-metric-top"><span className="hero-metric-kicker">{side === "left" ? "This month" : "Saved this month"}</span><span ref={side === "left" ? countRef : undefined} className="hero-metric-badge">{badge}</span></div>
    <svg className="hero-spark" viewBox="0 0 180 72" preserveAspectRatio="none" aria-hidden="true">
      <defs><linearGradient id={`spark-${side}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#a9eba9" stopOpacity=".55" /><stop offset="1" stopColor="#a9eba9" stopOpacity="0" /></linearGradient></defs>
      <path className="hero-spark-fill" d={side === "left" ? "M0 64 C28 58 38 52 57 55 S90 38 112 43 S151 16 180 10 V72 H0Z" : "M0 12 C30 18 47 20 66 28 S104 30 126 44 S158 54 180 64 V72 H0Z"} fill={side === "left" ? "url(#spark-left)" : "none"} />
      <path className="hero-spark-line" d={side === "left" ? "M0 64 C28 58 38 52 57 55 S90 38 112 43 S151 16 180 10" : "M0 12 C30 18 47 20 66 28 S104 30 126 44 S158 54 180 64"} />
      <circle className="hero-spark-dot" cx={side === "left" ? "180" : "180"} cy={side === "left" ? "10" : "64"} r="4" />
    </svg>
    <div className="hero-metric-bottom"><span className="hero-metric-title">{title}</span><span ref={side === "left" ? detailRef : countRef} className="hero-metric-detail">{side === "left" ? "0% direct" : "Saved $0/mo"}</span></div>
  </div>
);

const ForwardMetricCard = React.forwardRef(MetricCard);

const HotelSilhouette = React.forwardRef<SVGSVGElement, { side: "left" | "right" }>(({ side }, ref) => (
  <svg ref={ref} className={`hero-hotel-art hero-hotel-${side}`} viewBox="0 0 360 230" aria-hidden="true">
    <g fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round">
      <path d="M18 211h324M42 211V94h76v117M118 211V67h100v144M218 211v-91h94v91M35 94h90M110 67h116M226 120h98" />
      <path d="M56 112h18v18H56zM87 112h18v18H87zM56 145h18v18H56zM87 145h18v18H87zM139 90h18v18h-18zM174 90h18v18h-18zM139 124h18v18h-18zM174 124h18v18h-18zM139 158h18v18h-18zM174 158h18v18h-18zM242 140h17v17h-17zM274 140h17v17h-17zM242 170h17v17h-17zM274 170h17v17h-17z" />
      <path d="M10 211v-30M24 211v-42M10 181h14M10 169h14M25 169c-8-16-8-16 0-29M25 140c-8-14-8-14 0-24M335 211v-30M321 211v-42M335 181h-14M335 169h-14M320 169c8-16 8-16 0-29M320 140c8-14 8-14 0-24" />
    </g>
  </svg>
));
