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
    // Hold looping animations still while the page glides, without touching CSS (which would restyle the whole page).
    let held: Animation[] = [];
    const loops = () => document.getAnimations().filter((a) => a.playState === "running" && a.effect?.getTiming().iterations === Infinity);
    lenis.on("scroll", () => {
      if (!root.classList.contains("is-scrolling")) {
        root.classList.add("is-scrolling");
        held = loops();
        held.forEach((a) => a.pause());
      }
      clearTimeout(idle);
      idle = setTimeout(() => {
        root.classList.remove("is-scrolling");
        held.forEach((a) => { const el = (a.effect as KeyframeEffect | null)?.target; if (a.playState === "paused" && !el?.closest?.("[data-off]")) a.play(); });
        held = [];
      }, 160);
    });
    let raf = requestAnimationFrame(function loop(t) { lenis.raf(t); raf = requestAnimationFrame(loop); });
    return () => { cancelAnimationFrame(raf); clearTimeout(idle); lenis.destroy(); root.classList.remove("lenis", "is-scrolling"); };
  }, []);
  // New page: start at the top without a long glide.
  useEffect(() => { window.scrollTo(0, 0); }, [path]);
  // Pause looping CSS animations in sections that are off screen, so scrolling has the whole frame budget.
  useEffect(() => {
    if (typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver((es) => es.forEach((e) => {
      const off = !e.isIntersecting;
      e.target.toggleAttribute("data-off", off);
      // Animations already paused or played from script no longer follow the CSS rule, so steer them here too.
      e.target.getAnimations({ subtree: true }).forEach((a) => {
        if (off && a.playState === "running") a.pause();
        else if (!off && a.playState === "paused" && !document.documentElement.classList.contains("is-scrolling")) a.play();
      });
    }), { rootMargin: "200px 0px" });
    const t = setTimeout(() => document.querySelectorAll("main > *, body > div > header").forEach((el) => io.observe(el)), 50);
    return () => { clearTimeout(t); io.disconnect(); };
  }, [path]);
  return null;
}
