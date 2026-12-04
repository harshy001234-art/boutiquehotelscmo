"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Logo } from "@/components/Logo";

export function StaysHeader() {
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const update = () => setScrolled(window.scrollY > 8);
    update();
    window.addEventListener("scroll", update, { passive: true });
    return () => window.removeEventListener("scroll", update);
  }, []);

  return (
    <header className={`stays-header${scrolled ? " is-scrolled" : ""}`}>
      <div className="container stays-header-inner">
        <div className="stays-brand">
          <Logo size={16} />
          <Link href="/stays" className="stays-brand-badge">Stays</Link>
        </div>
        <nav aria-label="Stays" className="stays-nav">
          <Link href="/stays">Explore hotels</Link>
          <Link href="/stays/events">Events</Link>
        </nav>
        <Link href="/signup?from=stays" className="stays-list-link">List <span className="stays-list-optional">your </span>hotel <span aria-hidden>↗</span></Link>
      </div>
    </header>
  );
}
