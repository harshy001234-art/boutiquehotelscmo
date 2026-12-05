"use client";
import { useEffect } from "react";
import { usePathname } from "next/navigation";
import "lenis/dist/lenis.css";

/** Page helpers and Lenis scrolling for the public site. */
const APP = ["/dashboard", "/inbox", "/campaigns", "/templates", "/guests", "/reviews", "/settings", "/billing", "/calendar", "/hotel-page", "/google", "/welcome", "/events", "/email-template", "/admin"];

export function SmoothScroll() {
  const path = usePathname();
  // Inside the studio, forms, lists and dropdowns feel best with the browser's own scrolling.
  const inApp = APP.some((p) => path === p || path?.startsWith(p + "/"));
  useEffect(() => {
    if (inApp) return;
    let disposed = false;
    let anchorFrame = 0;
    let instance: import("lenis").default | undefined;
    const anchorClick = (event: MouseEvent) => {
      if (!instance || instance.prefersReducedMotion || event.defaultPrevented || event.button !== 0 ||
          event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const link = event.target instanceof Element ? event.target.closest<HTMLAnchorElement>("a[href]") : null;
      if (!link || link.hasAttribute("download") || (link.target && link.target !== "_self")) return;
      const to = new URL(link.href);
      if (!to.hash || to.origin !== location.origin || to.pathname !== location.pathname || to.search !== location.search) return;
      let id: string;
      try { id = decodeURIComponent(to.hash.slice(1)); } catch { return; }
      const target = document.getElementById(id);
      if (!target) return;
      event.preventDefault();
      if (to.hash !== location.hash) {
        const oldURL = location.href;
        history.pushState(null, "", to.hash);
        window.dispatchEvent(new HashChangeEvent("hashchange", { oldURL, newURL: location.href }));
      }
      if (!target.hasAttribute("tabindex") && target.tabIndex < 0) {
        target.setAttribute("tabindex", "-1");
        target.addEventListener("blur", () => target.removeAttribute("tabindex"), { once: true });
      }
      // Let the mobile menu close before measuring the anchor position.
      cancelAnimationFrame(anchorFrame);
      anchorFrame = requestAnimationFrame(() => {
        target.focus({ preventScroll: true });
        instance?.scrollTo(target);
      });
    };
    document.addEventListener("click", anchorClick, true);
    import("lenis").then(({ default: Lenis }) => {
      if (disposed) return;
      instance = new Lenis({
        autoRaf: true,
        lerp: .2,
        wheelMultiplier: .82,
        syncTouch: false,
        // These can scroll independently. The page itself needs no nested layout checks on every wheel event.
        prevent: (node) => node.matches("dialog, textarea, select, .guide-toc, .sh-suggest ul"),
        stopInertiaOnNavigate: true,
        virtualScroll: ({ event, deltaX, deltaY }) => {
          if (event.defaultPrevented || instance?.prefersReducedMotion) return false;
          if (!(event instanceof WheelEvent)) return true;
          return event.cancelable && !event.shiftKey && event.deltaMode !== WheelEvent.DOM_DELTA_PAGE
            && Math.abs(deltaY) >= Math.abs(deltaX);
        },
      });
    }).catch(() => { /* The page remains natively scrollable if the scroll chunk fails. */ });
    return () => {
      disposed = true;
      cancelAnimationFrame(anchorFrame);
      document.removeEventListener("click", anchorClick, true);
      instance?.destroy();
    };
  }, [inApp, path]);
  // Pause decorative loops while the tab is hidden.
  useEffect(() => {
    const update = () => document.body.toggleAttribute("data-motion-hidden", document.hidden);
    update();
    document.addEventListener("visibilitychange", update);
    return () => { document.removeEventListener("visibilitychange", update); document.body.removeAttribute("data-motion-hidden"); };
  }, []);
  // Start every document and route at the top; hash links retain their intended anchor position.
  useEffect(() => {
    if (typeof window === "undefined") return;
    if ("scrollRestoration" in history) history.scrollRestoration = "manual";
    if (!window.location.hash) window.scrollTo({ top: 0, left: 0, behavior: "auto" });
    return () => {};
  }, [path]);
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
    const observed = new Map<HTMLElement, number | undefined>();
    const io = new IntersectionObserver((es) => es.forEach((e) => {
      if (!e.isIntersecting) return;
      const el = e.target as HTMLElement;
      el.dataset.reveal = "in";
      io.unobserve(el);
      // Hand the element back to its own hover transitions once it has arrived.
      observed.set(el, window.setTimeout(() => { el.dataset.reveal = "done"; el.style.transitionDelay = ""; }, 1000));
    }), { rootMargin: "0px 0px -16px 0px" });
    const t = setTimeout(() => {
      const revealWhenVisible = (el: HTMLElement, delay = 0) => {
        const r = el.getBoundingClientRect();
        // Very tall blocks would cost a big repaint to fade; their inner cards move on their own instead.
        if (el.dataset.reveal || r.top < window.innerHeight || r.height > window.innerHeight * 1.1) return;
        if (delay) el.style.transitionDelay = `${delay}s`;
        el.dataset.reveal = "wait";
        observed.set(el, undefined);
        io.observe(el);
      };
      document.querySelectorAll<HTMLElement>("main > section > *").forEach((el) => {
        const cards = el.matches(".grid-2") ? Array.from(el.children).filter((c): c is HTMLElement => c.tagName === "ARTICLE") : [];
        if (cards.length) cards.forEach((card, index) => revealWhenVisible(card, (index % 2) * 0.12));
        else revealWhenVisible(el);
      });
    }, 60);
    return () => {
      clearTimeout(t);
      io.disconnect();
      for (const [el, timer] of observed) {
        window.clearTimeout(timer);
        delete el.dataset.reveal;
        el.style.transitionDelay = "";
      }
    };
  }, [path, inApp]);
  return null;
}
