"use client";
import Link from "next/link";

export function LogoMark({ size = 34, dark = false }: { size?: number; dark?: boolean }) {
  const line = dark ? "#cdface" : "#003d3d";
  const growth = dark ? "#67e2eb" : "#a9eba9";
  const star = dark ? "#a9eba9" : "#67e2eb";
  return (
    <span style={{ display: "inline-flex", flex: "none", width: size, height: size }} aria-hidden="true">
      <svg width={size} height={size} viewBox="0 0 48 48">
        <path d="M7 42V23a17 17 0 0 1 34 0v19" fill="none" stroke={line} strokeWidth="2.3" strokeLinecap="round" />
        <path d="M13 42V24a11 11 0 0 1 22 0v18" fill="none" stroke={line} strokeWidth="1.35" opacity=".9" />
        <path d="M5 43h38" fill="none" stroke={line} strokeWidth="2.2" strokeLinecap="round" />
        <path d="M19 42V29a5 5 0 0 1 10 0v13" fill="none" stroke={line} strokeWidth="2" strokeLinecap="round" />
        <circle cx="25.5" cy="35" r="1.1" fill={growth} />
        <path d="M32 8c.45 2.2 1.45 3.25 3.7 3.7-2.25.45-3.25 1.5-3.7 3.7-.45-2.2-1.45-3.25-3.7-3.7 2.25-.45 3.25-1.5 3.7-3.7z" fill={star} />
      </svg>
    </span>
  );
}

export function Wordmark({ size = 21, dark = false }: { size?: number; dark?: boolean }) {
  return (
    <span style={{ fontSize: size, fontWeight: 500, letterSpacing: "-0.035em", color: dark ? "#fff" : "var(--ink)" }}>
      boutiquehotels
      <span style={{ fontFamily: "var(--serif)", fontStyle: "italic", fontWeight: 600, fontSize: Math.round(size * 1.16), letterSpacing: "-0.01em", color: dark ? "#cdface" : "#2a8a7f", marginLeft: 1 }}>cmo</span>
    </span>
  );
}

export function Logo({ href = "/", size = 21 }: { href?: string; size?: number }) {
  return (
    <Link href={href} aria-label="boutiquehotelscmo home" onClick={() => { if (typeof window !== "undefined" && window.location.pathname === href) window.scrollTo({ top: 0, left: 0, behavior: "auto" }); }} style={{ display: "flex", alignItems: "center", gap: 8, textDecoration: "none" }}>
      <LogoMark size={Math.round(size * 1.62)} />
      <Wordmark size={size} />
    </Link>
  );
}
