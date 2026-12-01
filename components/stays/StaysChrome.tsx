import Link from "next/link";
import { Logo } from "@/components/Logo";
import { FOCUS_STATES, stateName, stateSlug } from "@/lib/stays";

/** Header for travelers: their own simple navigation, with one quiet link for hoteliers. */
export function StaysHeader() {
  return (
    <header style={{ background: "#fbfaf6", borderBottom: "1px solid rgba(0,31,31,.08)", position: "sticky", top: 0, zIndex: 20 }}>
      <div className="container" style={{ minHeight: 64, display: "flex", alignItems: "center", justifyContent: "space-between", gap: 16 }}>
        <span style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <Logo size={18} href="/" />
          <Link href="/stays" className="pill hide-sm" style={{ background: "var(--ink)", color: "#fff", textDecoration: "none", fontSize: 12 }}>Stays</Link>
        </span>
        <nav aria-label="Stays" style={{ display: "flex", gap: 22, fontSize: 14, fontWeight: 500, alignItems: "center" }}>
          <Link href="/stays" style={{ textDecoration: "none" }} className="hide-sm">Explore</Link>
          <Link href="/stays/events" style={{ textDecoration: "none" }} className="hide-sm">Events</Link>
          <Link href={`/stays/${stateSlug("NY")}`} style={{ textDecoration: "none" }} className="hide-sm">{stateName("NY")}</Link>
          <Link href="/signup?from=stays" style={{ textDecoration: "none", color: "#0b3d3a", fontWeight: 600, whiteSpace: "nowrap" }}>List your hotel →</Link>
        </nav>
      </div>
    </header>
  );
}

export function StaysFooter() {
  return (
    <footer style={{ borderTop: "1px solid rgba(0,31,31,.1)", marginTop: 40 }}>
      <div className="container" style={{ padding: "28px 24px 44px", display: "flex", flexWrap: "wrap", gap: "16px 32px", justifyContent: "space-between", fontSize: 14, color: "var(--lichen)" }}>
        <span style={{ maxWidth: 420, lineHeight: 1.5 }}>Independent boutique hotels, published by the hotels themselves. Book direct with the hotel. We never add a booking fee, for travelers or hotels.</span>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 20 }}>
          {FOCUS_STATES.slice(0, 4).map((c) => <Link key={c} href={`/stays/${stateSlug(c)}`} style={{ textDecoration: "none" }}>{stateName(c)}</Link>)}
          <Link href="/signup?from=stays" style={{ textDecoration: "none" }}>List your hotel free</Link>
          <Link href="/privacy" style={{ textDecoration: "none" }}>Privacy</Link>
          <Link href="/terms" style={{ textDecoration: "none" }}>Terms</Link>
        </div>
      </div>
    </footer>
  );
}
