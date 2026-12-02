"use client";
import { useEffect, useRef } from "react";
import { useReducedMotion } from "@/lib/useInView";

/** One count per mount, confined to this text node instead of re-rendering the product demo every frame. */
export function CountUp({ to, on, ms = 1200, prefix = "", suffix = "", decimals = 0 }: {
  to: number; on: boolean; ms?: number; prefix?: string; suffix?: string; decimals?: number;
}) {
  const el = useRef<HTMLSpanElement>(null);
  const played = useRef(false);
  const reduced = useReducedMotion();
  useEffect(() => {
    const node = el.current;
    if (!node) return;
    const format = (value: number) => prefix + value.toLocaleString("en-US", { minimumFractionDigits: decimals, maximumFractionDigits: decimals }) + suffix;
    const show = (value: number) => { const text = format(value); if (node.textContent !== text) node.textContent = text; };
    if (!on || reduced || played.current) { show(to); return; }
    played.current = true;
    let raf = 0;
    const start = performance.now();
    const step = (now: number) => {
      const k = Math.min(1, (now - start) / Math.max(1, ms));
      show(to * (1 - Math.pow(1 - k, 3)));
      if (k < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => { cancelAnimationFrame(raf); show(to); };
  }, [on, reduced, to, ms, prefix, suffix, decimals]);
  return <span ref={el} style={{ fontVariantNumeric: "tabular-nums" }}>{prefix + to.toLocaleString("en-US", { minimumFractionDigits: decimals, maximumFractionDigits: decimals }) + suffix}</span>;
}
