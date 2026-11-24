"use client";
import { useEffect } from "react";
import { usePathname } from "next/navigation";
import Lenis from "lenis";

/** Soft, weighted page scrolling (Lenis). Off for people who ask their device for less motion. */
export function SmoothScroll() {
  const path = usePathname();
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const lenis = new Lenis({
      // Frame-rate independent easing: stays smooth even if a frame is late.
      lerp: 0.11,
      smoothWheel: true,
      wheelMultiplier: 1,
      touchMultiplier: 1,
      anchors: { offset: -84 },
      // Let modals, text boxes and side-scrolling strips scroll on their own.
      prevent: (node) => !!node.closest?.(".gallery-overlay, textarea, select, [data-lenis-prevent], .thumb-strip"),
    });
    document.documentElement.classList.add("lenis");
    // Mark the page as scrolling so hover effects and looping animations pause until it settles.
    const root = document.documentElement;
    let idle: ReturnType<typeof setTimeout> | undefined;
    lenis.on("scroll", () => {
      if (!root.classList.contains("is-scrolling")) root.classList.add("is-scrolling");
      clearTimeout(idle);
      idle = setTimeout(() => root.classList.remove("is-scrolling"), 160);
    });
    let raf = requestAnimationFrame(function loop(t) { lenis.raf(t); raf = requestAnimationFrame(loop); });
    return () => { cancelAnimationFrame(raf); clearTimeout(idle); lenis.destroy(); root.classList.remove("lenis", "is-scrolling"); };
  }, []);
  // New page: start at the top without a long glide.
  useEffect(() => { window.scrollTo(0, 0); }, [path]);
  // Pause looping CSS animations in sections that are off screen, so scrolling has the whole frame budget.
  useEffect(() => {
    if (typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver((es) => es.forEach((e) => e.target.toggleAttribute("data-off", !e.isIntersecting)), { rootMargin: "200px 0px" });
    const t = setTimeout(() => document.querySelectorAll("main > *, body > div > header").forEach((el) => io.observe(el)), 50);
    return () => { clearTimeout(t); io.disconnect(); };
  }, [path]);
  return null;
}
