import Link from "next/link";
import { Logo } from "@/components/Logo";
import { FOCUS_STATES, stateName, stateSlug } from "@/lib/stays";

/** Header for travelers: their own simple navigation, with one quiet link for hoteliers. */
export function StaysHeader() {
  return (
    <header className="stays-header">
      <div className="container stays-header-inner">
        <Logo size={16} />
        <nav aria-label="Stays" className="stays-nav">
          <Link href="/stays">Explore hotels</Link>
          <Link href="/stays/events">Events</Link>
        </nav>
        <Link href="/signup?from=stays" className="stays-list-link">List <span className="stays-list-optional">your </span>hotel <span aria-hidden>↗</span></Link>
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
