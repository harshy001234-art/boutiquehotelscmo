import Link from "next/link";
import { useId } from "react";

export function LogoMark({ size = 34, dark = false }: { size?: number; dark?: boolean }) {
  const id = useId().replace(/:/g, "");
  return (
    <span style={{ position: "relative", display: "inline-flex", flex: "none", width: size, height: size }} aria-hidden="true">
    <svg width={size} height={size} viewBox="0 0 48 48">
      <defs>
        <linearGradient id={`ink${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#0d4542" />
          <stop offset="1" stopColor="#001f1f" />
        </linearGradient>
        <radialGradient id={`glow${id}`} cx="0.5" cy="1" r="0.8">
          <stop offset="0" stopColor="#e8b96a" stopOpacity=".55" />
          <stop offset="1" stopColor="#e8b96a" stopOpacity="0" />
        </radialGradient>
      </defs>
      <path d="M9.5 43V22.5a14.5 14.5 0 0 1 29 0V43z" fill={dark ? "#cdface" : `url(#ink${id})`} />
      {!dark && <path d="M15 43V23.5a9 9 0 0 1 18 0V43z" fill={`url(#glow${id})`} />}
      <path d="M15 43V23.5a9 9 0 0 1 18 0V43" fill="none" stroke={dark ? "#001f1f" : "#cdface"} strokeWidth="1.5" />
      <path d="M15.6 27.5L24 33.6l8.4-6.1" fill="none" stroke={dark ? "#001f1f" : "#cdface"} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M6 43.2h36" stroke={dark ? "#cdface" : "#001f1f"} strokeWidth="2.4" strokeLinecap="round" />
      <circle cx="32.5" cy="6.5" r="1.1" fill="#a9eba9" />
    </svg>
    {/* The sparkle is its own little picture, animated with a GPU transform so it never makes the page re-layout. */}
    <span className="spk" style={{ position: "absolute", left: (size * 20) / 48, top: (size * 1.8) / 48, width: (size * 8) / 48, height: (size * 8) / 48 }}>
      <svg width="100%" height="100%" viewBox="20 1.8 8 8" style={{ display: "block" }}>
        <defs><linearGradient id={`spk${id}`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#67e2eb" /><stop offset=".55" stopColor="#a9eba9" /><stop offset="1" stopColor="#dcc2eb" /></linearGradient></defs>
        <path d="M24 1.8c.5 2.4 1.6 3.5 4 4-2.4.5-3.5 1.6-4 4-.5-2.4-1.6-3.5-4-4 2.4-.5 3.5-1.6 4-4z" fill={`url(#spk${id})`} />
      </svg>
    </span>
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
    <Link href={href} aria-label="boutiquehotelscmo home" style={{ display: "flex", alignItems: "center", gap: 8, textDecoration: "none" }}>
      <LogoMark size={Math.round(size * 1.62)} />
      <Wordmark size={size} />
    </Link>
  );
}
