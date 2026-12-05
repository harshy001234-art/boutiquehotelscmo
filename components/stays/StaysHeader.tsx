"use client";

import Link from "next/link";
import { Suspense, useEffect, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { LanguageLinks } from "@/components/LanguageLinks";
import { Logo } from "@/components/Logo";

function StaysLanguage({ pathname }: { pathname: string }) {
  const params = useSearchParams();
  const path = pathname.startsWith("/stays/events") ? "/stays/events" : "/stays";
  const pageParam = params.get("page") || "";
  const filtered = ["q", "s", "category", "stay"].some((key) => params.get(key));
  const page = pathname === path && !filtered && /^\d{1,5}$/.test(pageParam) ? Number(pageParam) : 1;
  const query = params.toString();
  return <LanguageLinks key={pathname} path={path} page={page} compact currentHref={pathname + (query ? `?${query}` : "")} />;
}

export function StaysHeader() {
  const [scrolled, setScrolled] = useState(false);
  const pathname = usePathname();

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
          <Link href="/stays" aria-current={pathname === "/stays" ? "page" : undefined}>Explore hotels</Link>
          <Link href="/stays/events" aria-current={pathname === "/stays/events" ? "page" : undefined}>Events</Link>
        </nav>
        <div className="stays-language">
          <Suspense fallback={<LanguageLinks path={pathname.startsWith("/stays/events") ? "/stays/events" : "/stays"} compact />}>
            <StaysLanguage pathname={pathname} />
          </Suspense>
        </div>
        <Link href="/signup?from=stays" className="stays-list-link">List <span className="stays-list-optional">your </span>hotel <span aria-hidden>↗</span></Link>
      </div>
    </header>
  );
}
