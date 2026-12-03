"use client";
import Link from "next/link";
import { LogoArt } from "./LogoArt";

export function LogoMark({ size = 34, dark = false }: { size?: number; dark?: boolean }) {
  return (
    <span style={{ display: "inline-flex", flex: "none", width: size, height: size }} aria-hidden="true">
      <LogoArt size={size} dark={dark} />
    </span>
  );
}

export function Wordmark({ size = 21, dark = false }: { size?: number | string; dark?: boolean }) {
  return (
    <span style={{ fontSize: size, fontWeight: 500, letterSpacing: "-0.035em", color: dark ? "#fff" : "var(--ink)" }}>
      boutiquehotels
      <span style={{ fontFamily: "var(--serif)", fontStyle: "italic", fontWeight: 600, fontSize: "1.12em", letterSpacing: "-0.01em", color: dark ? "#cdface" : "#247a6f", marginLeft: 1 }}>cmo</span>
    </span>
  );
}

export function Logo({ href = "/", size = 21 }: { href?: string; size?: number }) {
  return (
    <Link href={href} aria-label="boutiquehotelscmo home" scroll={true} onClick={() => { if (typeof window !== "undefined") window.scrollTo({ top: 0, left: 0, behavior: "auto" }); }} style={{ display: "flex", alignItems: "center", gap: 8, textDecoration: "none" }}>
      <LogoMark size={Math.round(size * 1.62)} />
      <Wordmark size={size} />
    </Link>
  );
}
