"use client";
import Link from "next/link";
import { useEffect, useId, useState } from "react";

/** Sticky contents list that highlights the section being read. */
export function GuideToc({ items }: { items: { id: string; title: string }[] }) {
  const [open, setOpen] = useState(false);
  const contentsId = useId();
  const [active, setActive] = useState(items[0]?.id);
  useEffect(() => {
    if (typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver((es) => {
      const vis = es.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
      if (vis[0]) setActive(vis[0].target.id);
    }, { rootMargin: "-90px 0px -65% 0px" });
    items.forEach((i) => { const el = document.getElementById(i.id); if (el) io.observe(el); });
    return () => io.disconnect();
  }, [items]);
  return (
    <div className="guide-local-nav">
      <button type="button" className="guide-toc-toggle" aria-expanded={open} aria-controls={contentsId} onClick={() => setOpen(!open)}>On this page <span aria-hidden>{open ? "−" : "+"}</span></button>
      <nav aria-label="Guide sections" className="guide-toc" id={contentsId} data-open={open}>
        <span className="label" style={{ marginBottom: 8 }}>On this page</span>
        {items.map((s, i) => (
          <a key={s.id} href={`#${s.id}`} aria-current={active === s.id ? "true" : undefined}>
            <span className="guide-toc-n">{String(i + 1).padStart(2, "0")}</span>{s.title}
          </a>
        ))}
        <Link href="/contact" className="btn btn-o btn-sm" style={{ marginTop: 16, alignSelf: "flex-start" }}>Still stuck? Contact us</Link>
      </nav>
    </div>
  );
}
