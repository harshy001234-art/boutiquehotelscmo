"use client";
import { useEffect } from "react";
import { useReducedMotion } from "@/lib/useInView";
import { observeReveals } from "@/lib/reveal";

/** Explicit section reveals; platform cards own their separate, non-overlapping reveal batch. */
export function ScrollReveal() {
  const reduced = useReducedMotion();
  useEffect(() => {
    if (reduced) return;
    return observeReveals([...document.querySelectorAll<HTMLElement>("[data-rv]")]);
  }, [reduced]);
  return null;
}
