"use client";
import { useEffect, useRef } from "react";

/** A number that counts up when `on` turns true. It writes the text directly, so React never re-renders while it runs. */
export function CountUp({ to, on, ms = 1200, prefix = "" }: { to: number; on: boolean; ms?: number; prefix?: string }) {
  const el = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const node = el.current;
    if (!node) return;
    const show = (v: number) => { node.textContent = prefix + v.toLocaleString("en-US"); };
    if (!on || window.matchMedia("(prefers-reduced-motion: reduce)").matches) { show(to); return; }
    let raf = 0, last = -1;
    const t0 = performance.now();
    const step = (t: number) => {
      const k = Math.min(1, (t - t0) / ms);
      const v = Math.round(to * (1 - Math.pow(1 - k, 3)));
      if (v !== last) { show(v); last = v; }
      if (k < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [on, to, ms, prefix]);
  return <span ref={el} style={{ fontVariantNumeric: "tabular-nums" }}>{prefix + to.toLocaleString("en-US")}</span>;
}
