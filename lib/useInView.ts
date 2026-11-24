"use client";
import { useEffect, useState, type RefObject } from "react";

/** True while the element is on (or near) the screen. Used to pause demo animations when nobody can see them. */
export function useInView(ref: RefObject<Element | null>, margin = "120px") {
  const [on, setOn] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") { setOn(true); return; }
    const io = new IntersectionObserver(([e]) => setOn(e.isIntersecting), { rootMargin: margin });
    io.observe(el);
    return () => io.disconnect();
  }, [ref, margin]);
  return on;
}
