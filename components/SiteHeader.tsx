"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Logo, LogoMark, Wordmark } from "./Logo";
import { useAuth } from "@/lib/auth";
import { LanguageLinks } from "./LanguageLinks";

const chevron = (
  <svg width="10" height="10" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><path d="M3 4.5L6 7.5L9 4.5" /></svg>
);
const mobileLinks = [
  ["/#platform", "Platform"], ["/#how", "How it works"], ["/#pricing", "Pricing"],
  ["/blog", "Blogs"], ["/#faq", "FAQ"], ["/stays", "Find a hotel"],
] as const;

export function SiteHeader() {
  const path = usePathname();
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const menuButton = useRef<HTMLButtonElement>(null);
  const header = useRef<HTMLElement>(null);
  useEffect(() => setOpen(false), [path]);
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  useEffect(() => {
    if (!open) return;
    const desktop = window.matchMedia("(min-width: 861px)");
    const closeOnResize = () => { if (desktop.matches) setOpen(false); };
    const closeOutside = (event: PointerEvent) => {
      if (event.target instanceof Node && !header.current?.contains(event.target)) setOpen(false);
    };
    desktop.addEventListener("change", closeOnResize);
    document.addEventListener("pointerdown", closeOutside);
    return () => {
      desktop.removeEventListener("change", closeOnResize);
      document.removeEventListener("pointerdown", closeOutside);
    };
  }, [open]);
  const link = (href: string, label: React.ReactNode, active = false) => (
    <Link href={href} className="nav-pill" aria-current={active ? "page" : undefined}>{label}</Link>
  );
  return (
    <>
      <header ref={header} className={`site-header${scrolled ? " is-scrolled" : ""}`} style={{ position: "sticky", top: 0, zIndex: 20 }}
        onKeyDown={(e) => {
          if (e.key !== "Escape" || !open) return;
          e.stopPropagation();
          setOpen(false);
          menuButton.current?.focus();
        }}>
        <div className="container" style={{ minHeight: 72, display: "flex", flexWrap: "nowrap", alignItems: "center", gap: "12px 40px" }}>
          <Logo />
          <nav aria-label="Main" className="site-nav" style={{ display: "flex", flexWrap: "wrap", gap: 6, flex: 1, justifyContent: "center", alignItems: "center", fontSize: 14, fontWeight: 500 }}>
            {link("/#platform", <>Platform{chevron}</>)}
            {link("/#how", "How it works")}
            {link("/#pricing", "Pricing")}
            {link("/blog", <>Blogs <span className="pill" style={{ background: "var(--meadow)", color: "var(--forest)", padding: "1px 7px", fontSize: 11 }}>New</span></>, path?.startsWith("/blog"))}
            {link("/#faq", "FAQ")}
          </nav>
          <div className="site-actions" style={{ display: "flex", alignItems: "center", gap: 18, fontSize: 14, fontWeight: 500 }}>
            {user ? (
              <Link href="/dashboard" className="btn btn-sm" style={{ borderRadius: 11.5 }}>Open studio</Link>
            ) : (
              <>
                <Link href="/login" style={{ textDecoration: "none" }}>Log in</Link>
                <Link href="/signup" className="btn btn-sm" style={{ borderRadius: 11.5 }}>Start free trial</Link>
              </>
            )}
          </div>
          <button ref={menuButton} type="button" className="menu-btn" aria-controls="site-mobile-nav" aria-label={open ? "Close menu" : "Open menu"} aria-expanded={open} onClick={() => setOpen((o) => !o)}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden>{open ? <path d="M6 6l12 12M18 6L6 18" /> : <path d="M4 7h16M4 12h16M4 17h16" />}</svg>
          </button>
        </div>
        <nav id="site-mobile-nav" aria-label="Main" className="mobile-menu" hidden={!open} data-lenis-prevent>
          <ul>
            {mobileLinks.map(([href, label]) => (
              <li key={href}>
                <Link href={href} aria-current={href === "/blog" && path.startsWith("/blog") ? "page" : undefined}
                  onClick={() => { setOpen(false); menuButton.current?.focus({ preventScroll: true }); }}>
                  {label}<span aria-hidden="true">→</span>
                </Link>
              </li>
            ))}
          </ul>
          <div className="mobile-menu-actions" onClick={() => setOpen(false)}>
            {user ? <Link href="/dashboard" className="btn">Open studio</Link> : <><Link href="/login" className="btn btn-o">Log in</Link><Link href="/signup" className="btn">Start free trial</Link></>}
          </div>
        </nav>
      </header>
    </>
  );
}

const FOOT: [string, [string, string][]][] = [
  ["Product", [["Enquiry inbox", "/#enquiry-inbox"], ["Instant offers", "/#instant-offers"], ["Email campaigns", "/#designs"], ["Event Radar", "/#event-radar"], ["Free inbox audit", "/#inbox-audit"], ["Pricing", "/#pricing"]]],
  ["For hotels", [["Studio guide", "/guide"], ["Get a free hotel page", "/signup?next=/hotel-page"], ["Savings calculator", "/#calc"], ["How it works", "/#how"], ["Questions", "/#faq"]]],
  ["For guests", [["Find a boutique hotel", "/stays"], ["Events near hotels", "/stays/events"]]],
  ["Company", [["Blog", "/blog"], ["Contact", "/contact"], ["Privacy", "/privacy"], ["Terms", "/terms"]]],
];

export function SiteFooter({ showLanguages = false }: { showLanguages?: boolean }) {
  const { user } = useAuth();
  return (
    <footer className="site-footer">
      <div aria-hidden className="ft-glow" />
      <div className="container ft-inner">
        <div className="ft-intro">
          <div style={{ display: "flex", flexDirection: "column", gap: 12, maxWidth: 560 }}>
            <span style={{ fontFamily: "var(--display)", fontSize: "clamp(34px,4.4vw,56px)", lineHeight: 1, letterSpacing: "-0.03em", fontWeight: 652 }}>Fill your rooms <span style={{ color: "var(--meadow)" }}>direct.</span></span>
            <span className="ft-description">Answer every enquiry, bring past guests back and keep the commission.</span>
          </div>
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
            <Link href={user ? "/dashboard" : "/signup"} className="btn btn-meadow ft-cta">{user ? "Open studio" : "Start free trial"} <span aria-hidden className="ft-arrow">→</span></Link>
            <Link href="/contact" className="btn btn-o" style={{ color: "#fff", borderColor: "rgba(255,255,255,.5)", background: "transparent" }}>Talk to us</Link>
          </div>
        </div>
        <div className="ft-grid">
          <div className="ft-brand">
            <Link href="/" aria-label="boutiquehotelscmo home" style={{ display: "flex", alignItems: "center", gap: 8, textDecoration: "none" }}><LogoMark size={32} dark /><Wordmark size={19} dark /></Link>
            <span className="ft-description">Direct bookings and guest email for boutique hotels, inns and B&amp;Bs, wherever they are.</span>
            <a href="mailto:send@boutiquehotelscmo.com" className="ft-link">send@boutiquehotelscmo.com</a>
          </div>
          {FOOT.map(([h, links]) => (
            <nav key={h} aria-label={h} style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              <span className="ft-label">{h}</span>
              {links.map(([l, href]) => href === "/#enquiry-inbox" || href === "/#instant-offers"
                ? <a key={l} href={href} className="ft-link">{l}</a>
                : <Link key={l} href={href} className="ft-link">{l}</Link>)}
            </nav>
          ))}
        </div>
        <div className="ft-word" aria-hidden>boutiquehotels<span>cmo</span></div>
        <div className="ft-bottom">
          <span>© {new Date().getFullYear()} boutiquehotelscmo.com</span>
          <span>Every email carries an unsubscribe link and your address, as anti-spam laws require.</span>
          {showLanguages && <LanguageLinks path="/" footer />}
        </div>
      </div>
    </footer>
  );
}
