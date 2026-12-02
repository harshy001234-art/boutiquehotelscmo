"use client";
import { useLayoutEffect, useState } from "react";

/**
 * A soft pointer that glides to a target inside a card and clicks it.
 * `target` is the element to point at (null = rest in the corner); `press` plays the click.
 */
export function Pointer({ box, target, press }: { box: React.RefObject<HTMLElement | null>; target: HTMLElement | null; press: boolean }) {
  const [pos, setPos] = useState<{ x: number; y: number } | null>(null);
  useLayoutEffect(() => {
    const b = box.current;
    if (!b) return;
    const br = b.getBoundingClientRect();
    if (!target) { setPos({ x: br.width - 34, y: br.height - 30 }); return; }
    const r = target.getBoundingClientRect();
    setPos({ x: r.left - br.left + r.width * 0.62, y: r.top - br.top + r.height * 0.55 });
  }, [box, target]);
  if (!pos) return null;
  return (
    <span aria-hidden className="ptr" style={{ transform: `translate3d(${pos.x}px, ${pos.y}px, 0)`, opacity: target ? 1 : 0 }}>
      {press && <span key={`${pos.x}-${pos.y}`} className="ptr-ring" />}
      <svg width="22" height="22" viewBox="0 0 24 24" className={press ? "ptr-down" : ""}><path d="M5 3l13 8.2-5.6 1.3 3.2 6.3-2.6 1.3-3.2-6.4L5.6 18z" fill="#fff" stroke="#001f1f" strokeWidth="1.5" strokeLinejoin="round" /></svg>
    </span>
  );
}
