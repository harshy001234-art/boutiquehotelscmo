"use client";
import Link from "next/link";
import { useId } from "react";

export function LogoMark({ size = 34, dark = false }: { size?: number; dark?: boolean }) {
  const id = useId().replace(/:/g, "");
  const line = dark ? "#cdface" : "#003d3d";
  const growth = dark ? "#67e2eb" : "#a9eba9";
  const star = dark ? "#a9eba9" : "#67e2eb";
  return (
    <span style={{ display: "inline-flex", flex: "none", width: size, height: size }} aria-hidden="true">
      <svg width={size} height={size} viewBox="0 0 48 48">
        <path d="M6 42V23a18 18 0 0 1 36 0v19" fill="none" stroke={line} strokeWidth="2" strokeLinecap="round" />
        <path d="M11 42V24a13 13 0 0 1 26 0v18" fill="none" stroke={line} strokeWidth="1.1" opacity=".85" />
        <path d="M9 28v14M39 28v14M4 43h40" fill="none" stroke={line} strokeWidth="1.4" strokeLinecap="round" />
        <path d="M20 42V27a4 4 0 0 1 8 0v15" fill="none" stroke={line} strokeWidth="1.5" strokeLinecap="round" />
        <path d="M13 40c4-5 9-8 13-12 4-4 7-8 9-13" fill="none" stroke={growth} strokeWidth="1.35" strokeLinecap="round" />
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
