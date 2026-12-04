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
    let scrollLocked = false;
    let anchorFrame = 0;
    let instance: import("lenis").default | undefined;
    const lock = (event: Event) => {
      scrollLocked = true;
      const y = (event as CustomEvent<{ y: number }>).detail?.y;
      if (typeof y === "number") {
        if (instance) instance.scrollTo(y, { immediate: true, force: true });
        else window.scrollTo(0, y);
      }
    };
    const resume = () => { scrollLocked = false; };
    const jump = (event: Event) => {
      const y = (event as CustomEvent<{ y: number }>).detail?.y;
      if (typeof y !== "number") return;
      if (instance) instance.scrollTo(y, { immediate: true, force: true });
      else window.scrollTo(0, y);
    };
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
      if (to.hash !== location.hash) history.pushState(null, "", to.hash);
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
    window.addEventListener("platform-scroll-lock", lock);
    window.addEventListener("platform-scroll-resume", resume);
    window.addEventListener("platform-scroll-jump", jump);
    import("lenis").then(({ default: Lenis }) => {
      if (disposed) return;
      // Observer owns gestures while the platform workspace is pinned. Keep
      // Lenis running so its stop/start overflow toggle cannot jerk the page.
      instance = new Lenis({
        autoRaf: true,
        lerp: .16,
        syncTouch: false,
        allowNestedScroll: true,
        stopInertiaOnNavigate: true,
        virtualScroll: ({ event }) => !scrollLocked && !event.defaultPrevented,
      });
    }).catch(() => { /* The page remains natively scrollable if the scroll chunk fails. */ });
    return () => {
      disposed = true;
      cancelAnimationFrame(anchorFrame);
      document.removeEventListener("click", anchorClick, true);
      window.removeEventListener("platform-scroll-lock", lock);
      window.removeEventListener("platform-scroll-resume", resume);
      window.removeEventListener("platform-scroll-jump", jump);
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
