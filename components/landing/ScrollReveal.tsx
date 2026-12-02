"use client";
import { useEffect } from "react";

/** Landing sections marked data-rv rise into place as they scroll into view. data-rv="2" waits a beat. */
export function ScrollReveal() {
  useEffect(() => {
    if (typeof IntersectionObserver === "undefined" || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const els = [...document.querySelectorAll<HTMLElement>("[data-rv]")].filter((e) => e.dataset.rvDone !== "1");
    const io = new IntersectionObserver((entries) => {
      entries.forEach((en) => {
        if (!en.isIntersecting) return;
        const el = en.target as HTMLElement;
        io.unobserve(el);
        el.dataset.rvDone = "1";
        el.style.setProperty("--rv-d", `${(Number(el.dataset.rv) || 1) * 0.12 - 0.12}s`);
        el.classList.add("rv-up");
        el.classList.remove("rv-wait");
        const done = (ev: AnimationEvent) => { if (ev.target !== el) return; el.classList.remove("rv-up"); el.removeEventListener("animationend", done); };
        el.addEventListener("animationend", done);
      });
    }, { rootMargin: "0px 0px -12% 0px", threshold: 0.06 });
    els.forEach((e) => { e.classList.add("rv-wait"); io.observe(e); });
    return () => io.disconnect();
  }, []);
  return null;
}
