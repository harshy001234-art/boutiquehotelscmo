"use client";
import { useEffect, useRef, useState, useSyncExternalStore, type RefObject } from "react";

type Pool = { observer: IntersectionObserver; targets: Map<Element, { on: boolean; listeners: Set<(on: boolean) => void> }> };
const pools = new Map<string, Pool>();

function observe(el: Element, margin: string, notify: (on: boolean) => void) {
  if (typeof IntersectionObserver === "undefined") { notify(true); return () => {}; }
  let pool = pools.get(margin);
  if (!pool) {
    const targets: Pool["targets"] = new Map();
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        const target = targets.get(entry.target);
        if (!target || target.on === entry.isIntersecting) continue;
        target.on = entry.isIntersecting;
        target.listeners.forEach((listener) => listener(target.on));
      }
    }, { rootMargin: margin });
    pool = { observer, targets };
    pools.set(margin, pool);
  }
  const p = pool;
  let target = p.targets.get(el);
  if (!target) {
    target = { on: false, listeners: new Set() };
    p.targets.set(el, target);
    p.observer.observe(el);
  }
  target.listeners.add(notify);
  notify(target.on);
  return () => {
    target.listeners.delete(notify);
    if (!target.listeners.size) { p.observer.unobserve(el); p.targets.delete(el); }
    if (!p.targets.size) { p.observer.disconnect(); pools.delete(margin); }
  };
}

const visibilityListeners = new Set<() => void>();
const visibilityChanged = () => visibilityListeners.forEach((listener) => listener());
function subscribeVisibility(listener: () => void) {
  if (!visibilityListeners.size) document.addEventListener("visibilitychange", visibilityChanged);
  visibilityListeners.add(listener);
  return () => {
    visibilityListeners.delete(listener);
    if (!visibilityListeners.size) document.removeEventListener("visibilitychange", visibilityChanged);
  };
}
const visibleSnapshot = () => document.visibilityState === "visible";
const serverVisible = () => true;

let media: MediaQueryList | undefined;
const reducedQuery = () => (media ??= window.matchMedia("(prefers-reduced-motion: reduce)"));
const subscribeReduced = (listener: () => void) => {
  const query = reducedQuery();
  query.addEventListener("change", listener);
  return () => query.removeEventListener("change", listener);
};
const reducedSnapshot = () => reducedQuery().matches;
const serverReduced = () => true;

/** Follow preference changes as well as the initial setting. */
export function useReducedMotion() {
  return useSyncExternalStore(subscribeReduced, reducedSnapshot, serverReduced);
}

/** Share observers; stop demo work outside the viewport and in background tabs.
 * Re-check the ref after commits, since a filtered card can disappear and return without remounting its owner. */
export function useInView(ref: RefObject<Element | null>, margin = "0px") {
  const [on, setOn] = useState(false);
  const visible = useSyncExternalStore(subscribeVisibility, visibleSnapshot, serverVisible);
  const subscription = useRef<{ el: Element | null; margin: string; stop: () => void } | null>(null);
  useEffect(() => {
    const el = ref.current;
    const previous = subscription.current;
    if (previous?.el === el && previous.margin === margin) return;
    previous?.stop();
    setOn(false);
    subscription.current = { el, margin, stop: el ? observe(el, margin, setOn) : () => {} };
  });
  useEffect(() => () => { subscription.current?.stop(); subscription.current = null; }, []);
  return on && visible;
}
