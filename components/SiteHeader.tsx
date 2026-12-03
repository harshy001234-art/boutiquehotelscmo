"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Button } from "@astryxdesign/core/Button";
import { useEntryAnimation } from "@astryxdesign/core/hooks";
import { props as styleProps } from "@stylexjs/stylex";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { Logo, LogoMark, Wordmark } from "./Logo";
import { useAuth } from "@/lib/auth";

const chevron = (
  <svg width="10" height="10" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><path d="M3 4.5L6 7.5L9 4.5" /></svg>
);

function MobileMenu({ close, children }: { close: () => void; children: React.ReactNode }) {
  const motion = styleProps(useEntryAnimation("slideDown"));
  return <nav aria-label="Mobile" className={`mobile-menu ${motion.className ?? ""}`} style={motion.style} onClick={close}>{children}</nav>;
}

export function SiteHeader() {
  const path = usePathname();
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const header = useRef<HTMLElement>(null);
  useEffect(() => setOpen(false), [path]);
  useEffect(() => {
    const element = header.current;
    if (!element) return;
    gsap.registerPlugin(ScrollTrigger);
    const context = gsap.context(() => {
      element.classList.toggle("is-scrolled", window.scrollY > 8);
      ScrollTrigger.create({
        start: 8,
        end: "max",
        onToggle: (trigger) => element.classList.toggle("is-scrolled", trigger.scroll() > 8),
      });
    }, element);
    return () => context.revert();
  }, [path]);
  const link = (href: string, label: React.ReactNode, active = false) => (
    <Link href={href} className="nav-pill" aria-current={active ? "page" : undefined}>{label}</Link>
  );
  return (
    <>
      <header ref={header} className="site-header" style={{ position: "sticky", top: 0, zIndex: 20 }}>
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
              <Button as={Link} href="/dashboard" variant="primary" label="Open studio" />
            ) : (
              <>
                <Link href="/login" style={{ textDecoration: "none" }}>Log in</Link>
                <Button as={Link} href="/signup" variant="primary" label="Start free trial" />
              </>
            )}
          </div>
          <button type="button" className="menu-btn" aria-label={open ? "Close menu" : "Open menu"} aria-expanded={open} onClick={() => setOpen((o) => !o)}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden>{open ? <path d="M6 6l12 12M18 6L6 18" /> : <path d="M4 7h16M4 12h16M4 17h16" />}</svg>
          </button>
        </div>
        {open && (
          <MobileMenu close={() => setOpen(false)}>
            <Link href="/#platform">Platform</Link>
            <Link href="/#how">How it works</Link>
            <Link href="/#pricing">Pricing</Link>
            <Link href="/blog">Blogs</Link>
            <Link href="/#faq">FAQ</Link>
            <div style={{ display: "flex", gap: 10, paddingTop: 14 }}>
              {user ? <Link href="/dashboard" className="btn" style={{ flex: 1, border: 0 }}>Open studio</Link> : <><Link href="/login" className="btn btn-o" style={{ flex: 1, border: "1.5px solid var(--ink)" }}>Log in</Link><Link href="/signup" className="btn" style={{ flex: 1, border: 0 }}>Start free trial</Link></>}
            </div>
          </MobileMenu>
        )}
      </header>
    </>
  );
}

const FOOT: [string, [string, string][]][] = [
  ["Product", [["Enquiry inbox", "/#platform"], ["Instant offers", "/#platform"], ["Email campaigns", "/#platform"], ["Event Radar", "/#event-radar"], ["Free inbox audit", "/#inbox-audit"], ["Pricing", "/#pricing"]]],
  ["For hotels", [["Studio guide", "/guide"], ["Get a free hotel page", "/signup"], ["Savings calculator", "/#calc"], ["How it works", "/#how"], ["Questions", "/#faq"]]],
  ["For guests", [["Find a boutique hotel", "/stays"], ["Events near hotels", "/stays/events"]]],
  ["Company", [["Blog", "/blog"], ["Contact", "/contact"], ["Privacy", "/privacy"], ["Terms", "/terms"]]],
];

export function SiteFooter() {
  const { user } = useAuth();
  return (
    <footer className="site-footer">
      <div aria-hidden className="ft-glow" />
      <div className="container" style={{ position: "relative", display: "flex", flexDirection: "column", gap: 56, padding: "72px 24px 32px" }}>
        <div data-footer-cta style={{ display: "flex", flexWrap: "wrap", gap: 24, justifyContent: "space-between", alignItems: "flex-end", paddingBottom: 48, borderBottom: "1px solid rgba(255,255,255,.12)" }}>
          <div style={{ display: "flex", flexDirection: "column", gap: 12, maxWidth: 560 }}>
            <span data-footer-heading style={{ display: "block", fontFamily: "var(--display)", fontSize: "clamp(34px,4.4vw,56px)", lineHeight: 1, letterSpacing: "-0.03em", fontWeight: 652 }}>Fill your rooms <span style={{ color: "var(--meadow)" }}>direct.</span></span>
            <span style={{ fontSize: 17, color: "#b9cbc9" }}>Answer every enquiry, bring past guests back and keep the commission.</span>
          </div>
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
            <Link href={user ? "/dashboard" : "/signup"} className="btn btn-meadow ft-cta">{user ? "Open studio" : "Start free trial"} <span aria-hidden className="ft-arrow">→</span></Link>
            <Link href="/contact" className="btn btn-o" style={{ color: "#fff", borderColor: "rgba(255,255,255,.5)", background: "transparent" }}>Talk to us</Link>
          </div>
        </div>
        <div data-footer-columns style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))", gap: 36 }}>
          <div style={{ display: "flex", flexDirection: "column", gap: 14, gridColumn: "span 1", minWidth: 220 }}>
            <Link href="/" aria-label="boutiquehotelscmo home" style={{ display: "flex", alignItems: "center", gap: 8, textDecoration: "none" }}><LogoMark size={32} dark /><Wordmark size={19} dark /></Link>
            <span style={{ fontSize: 14, lineHeight: 1.5, color: "#9fb3b1", maxWidth: 260 }}>Direct bookings and guest email for boutique hotels, inns and B&amp;Bs, wherever they are.</span>
            <a href="mailto:send@boutiquehotelscmo.com" className="ft-link" style={{ fontSize: 14 }}>send@boutiquehotelscmo.com</a>
          </div>
          {FOOT.map(([h, links]) => (
            <nav key={h} aria-label={h} style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              <span style={{ fontSize: 12, letterSpacing: ".12em", textTransform: "uppercase", color: "#7f9896" }}>{h}</span>
              {links.map(([l, href]) => <Link key={l} href={href} className="ft-link" style={{ fontSize: 15 }}>{l}</Link>)}
            </nav>
          ))}
        </div>
        <div className="ft-word" aria-hidden>boutiquehotels<span>cmo</span></div>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 12, justifyContent: "space-between", fontSize: 13, color: "#7f9896", borderTop: "1px solid rgba(255,255,255,.12)", paddingTop: 20 }}>
          <span>© {new Date().getFullYear()} boutiquehotelscmo.com</span>
          <span>Every email carries an unsubscribe link and your address, as anti-spam laws require.</span>
        </div>
      </div>
    </footer>
  );
}
