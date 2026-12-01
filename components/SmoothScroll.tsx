"use client";
import { useEffect } from "react";
import { usePathname } from "next/navigation";
import Lenis from "lenis";

/** Soft, weighted page scrolling (Lenis). Off for people who ask their device for less motion. */
const APP = ["/dashboard", "/inbox", "/campaigns", "/templates", "/guests", "/reviews", "/settings", "/billing", "/calendar", "/hotel-page", "/google", "/welcome", "/events", "/email-template"];

export function SmoothScroll() {
  const path = usePathname();
  // Inside the studio, forms, lists and dropdowns feel best with the browser's own scrolling.
  const inApp = APP.some((p) => path === p || path?.startsWith(p + "/"));
  useEffect(() => {
    if (inApp || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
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
    // While gliding, card hover effects hold still (see .is-scrolling in globals.css). Animations keep running.
    const root = document.documentElement;
    let idle: ReturnType<typeof setTimeout> | undefined;
    lenis.on("scroll", () => {
      if (!root.classList.contains("is-scrolling")) root.classList.add("is-scrolling");
      clearTimeout(idle);
      idle = setTimeout(() => root.classList.remove("is-scrolling"), 180);
    });
    let raf = requestAnimationFrame(function loop(t) { lenis.raf(t); raf = requestAnimationFrame(loop); });
    return () => { cancelAnimationFrame(raf); clearTimeout(idle); lenis.destroy(); root.classList.remove("lenis", "is-scrolling"); };
  }, [inApp]);
  // New page: start at the top without a long glide.
  useEffect(() => { window.scrollTo(0, 0); }, [path]);
  // Pause looping CSS animations in sections that are off screen, so scrolling has the whole frame budget.
  useEffect(() => {
    if (typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver((es) => es.forEach((e) => e.target.toggleAttribute("data-off", !e.isIntersecting)), { rootMargin: "200px 0px" });
    const t = setTimeout(() => document.querySelectorAll("main > *, body > div > header, footer.site-footer").forEach((el) => io.observe(el)), 50);
    return () => { clearTimeout(t); io.disconnect(); };
  }, [path]);
  // Blocks below the fold rise into place the first time they scroll into view.
  useEffect(() => {
    if (inApp || typeof IntersectionObserver === "undefined" || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const io = new IntersectionObserver((es) => es.forEach((e) => {
      if (!e.isIntersecting) return;
      const el = e.target as HTMLElement;
      el.dataset.reveal = "in";
      io.unobserve(el);
      // Hand the element back to its own hover transitions once it has arrived.
      setTimeout(() => { el.dataset.reveal = "done"; el.style.transitionDelay = ""; }, 1000);
    }), { threshold: 0.08, rootMargin: "0px 0px -40px 0px" });
    const t = setTimeout(() => {
      const items: HTMLElement[] = [];
      document.querySelectorAll<HTMLElement>("main > section > *, body > footer > *, body footer > div").forEach((el) => {
        const cards = el.matches(".grid-2") ? Array.from(el.children).filter((c): c is HTMLElement => c.tagName === "ARTICLE") : [];
        if (cards.length) cards.forEach((c, k) => { c.style.transitionDelay = `${(k % 2) * 0.12}s`; items.push(c); });
        else items.push(el);
      });
      items.forEach((el) => {
        const r = el.getBoundingClientRect();
        // Very tall blocks would cost a big repaint to fade; their inner cards move on their own instead.
        if (el.dataset.reveal || r.top < window.innerHeight || r.height > window.innerHeight * 1.1) return;
        el.dataset.reveal = "wait";
        io.observe(el);
      });
    }, 60);
    return () => { clearTimeout(t); io.disconnect(); };
  }, [path, inApp]);
  return null;
}
