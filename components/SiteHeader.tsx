"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Logo } from "./Logo";
import { useAuth } from "@/lib/auth";

const chevron = (
  <svg width="10" height="10" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><path d="M3 4.5L6 7.5L9 4.5" /></svg>
);

export function SiteHeader() {
  const path = usePathname();
  const { user } = useAuth();
  const link = (href: string, label: React.ReactNode, active = false) => (
    <Link href={href} style={{ textDecoration: "none", color: active ? "var(--ink)" : "var(--slate)", display: "inline-flex", alignItems: "center", gap: 6, borderBottom: active ? "1.5px solid var(--ink)" : "none", paddingBottom: active ? 2 : 0 }}>{label}</Link>
  );
  return (
    <>
      <div style={{ background: "var(--mint)", padding: "10px 16px", display: "flex", justifyContent: "center", gap: 14, fontSize: 13, flexWrap: "wrap" }}>
        <span>The 2027 US campaign calendar is ready</span>
        <span style={{ width: 1, height: 14, background: "var(--lichen)" }} className="hide-sm" />
        <Link href="/signup" style={{ fontWeight: 500, textDecoration: "none" }}>See every date →</Link>
      </div>
      <header style={{ background: "var(--parch)", position: "sticky", top: 0, zIndex: 20 }}>
        <div className="container" style={{ minHeight: 76, display: "flex", flexWrap: "wrap", alignItems: "center", gap: "12px 40px" }}>
          <Logo />
          <nav aria-label="Main" style={{ display: "flex", flexWrap: "wrap", gap: 32, flex: 1, justifyContent: "center", alignItems: "center", fontSize: 14, fontWeight: 500 }}>
            {link("/#platform", <>Platform{chevron}</>)}
            {link("/#how", "How it works")}
            {link("/#pricing", "Pricing")}
            {link("/blog", <>Blog <span className="pill" style={{ background: "var(--meadow)", color: "var(--forest)", padding: "1px 7px", fontSize: 11 }}>New</span></>, path?.startsWith("/blog"))}
            {link("/#faq", "FAQ")}
          </nav>
          <div style={{ display: "flex", alignItems: "center", gap: 18, fontSize: 14, fontWeight: 500 }}>
            {user ? (
              <Link href="/dashboard" className="btn btn-sm" style={{ borderRadius: 11.5 }}>Open studio</Link>
            ) : (
              <>
                <Link href="/login" style={{ textDecoration: "none" }}>Log in</Link>
                <Link href="/signup" className="btn btn-sm" style={{ borderRadius: 11.5 }}>Start free</Link>
              </>
            )}
          </div>
        </div>
      </header>
    </>
  );
}

export function SiteFooter() {
  return (
    <footer className="container" style={{ padding: "28px 24px 48px", display: "flex", flexWrap: "wrap", gap: "16px 32px", justifyContent: "space-between", fontSize: 14, color: "var(--lichen)", borderTop: "1px solid rgba(0,31,31,.1)" }}>
      <span>© 2026 boutiquehotelscmo.com</span>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 24 }}>
        <Link href="/#platform" style={{ textDecoration: "none" }}>Platform</Link>
        <Link href="/#pricing" style={{ textDecoration: "none" }}>Pricing</Link>
        <Link href="/blog" style={{ textDecoration: "none" }}>Blog</Link>
        <Link href="/privacy" style={{ textDecoration: "none" }}>Privacy</Link>
        <Link href="/terms" style={{ textDecoration: "none" }}>Terms</Link>
      </div>
    </footer>
  );
}
