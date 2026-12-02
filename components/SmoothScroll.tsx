"use client";
import { useEffect } from "react";
import { usePathname } from "next/navigation";

/** Page helpers for the public site: start new pages at the top, pause animations that are off screen,
 *  and let blocks rise into view. Scrolling itself is the browser's own: it runs off the main thread,
 *  so it never catches on a busy frame (a JS scroller such as Lenis does). */
const APP = ["/dashboard", "/inbox", "/campaigns", "/templates", "/guests", "/reviews", "/settings", "/billing", "/calendar", "/hotel-page", "/google", "/welcome", "/events", "/email-template"];

export function SmoothScroll() {
  const path = usePathname();
  // Inside the studio, forms, lists and dropdowns feel best with the browser's own scrolling.
  const inApp = APP.some((p) => path === p || path?.startsWith(p + "/"));
  // Next owns navigation scroll and history restoration; do not reset restored positions.
  useEffect(() => {
    const update = () => document.body.toggleAttribute("data-motion-hidden", document.hidden);
    update();
    document.addEventListener("visibilitychange", update);
    return () => { document.removeEventListener("visibilitychange", update); document.body.removeAttribute("data-motion-hidden"); };
  }, []);
  // Keep the reader at the same position after a hard refresh, while leaving client navigation to Next.
  useEffect(() => {
    if (typeof window === "undefined") return;
    const key = `scroll:${window.location.pathname}`;
    const restore = () => {
      const saved = Number(sessionStorage.getItem(key) || 0);
      if (saved > 0) requestAnimationFrame(() => window.scrollTo({ top: saved, left: 0, behavior: "auto" }));
    };
    const save = () => sessionStorage.setItem(key, String(window.scrollY));
    window.addEventListener("beforeunload", save);
    window.addEventListener("pagehide", save);
    window.addEventListener("pageshow", restore);
    restore();
    return () => { window.removeEventListener("beforeunload", save); window.removeEventListener("pagehide", save); window.removeEventListener("pageshow", restore); };
  }, []);
  // Pause looping CSS animations in sections that are off screen, so scrolling has the whole frame budget.
  useEffect(() => {
    if (typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver((es) => es.forEach((e) => e.target.toggleAttribute("data-off", !e.isIntersecting)), { rootMargin: "200px 0px" });
    const t = setTimeout(() => document.querySelectorAll("main > *, main .anim-layer, footer.site-footer").forEach((el) => io.observe(el)), 50);
    return () => { clearTimeout(t); io.disconnect(); };
  }, [path]);
  // Blocks below the fold rise into place the first time they scroll into view.
  useEffect(() => {
    if (path === "/" || inApp || typeof IntersectionObserver === "undefined" || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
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
