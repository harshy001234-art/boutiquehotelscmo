import Link from "next/link";
import { LogoMark, Wordmark } from "@/components/Logo";
import { FOCUS_STATES, stateName, stateSlug } from "@/lib/stays";

export function StaysFooter() {
  return (
    <footer className="stays-footer">
      <div className="container stays-footer-inner">
        <div className="stays-footer-cta">
          <div><h2>Own an independent hotel?</h2><p>List your property for free and send guests straight to your booking page.</p></div>
          <Link href="/signup?from=stays" className="btn btn-meadow">List your hotel <span aria-hidden>→</span></Link>
        </div>
        <div className="stays-footer-grid">
          <div className="stays-footer-brand">
            <Link href="/stays" aria-label="boutiquehotelscmo Stays" className="stays-footer-logo">
              <LogoMark size={34} dark /><Wordmark size={22} dark />
            </Link>
            <p>The hotel sets the rate and confirms your reservation. We never add a booking fee.</p>
          </div>
          <nav aria-label="Explore Stays">
            <h3>Explore</h3>
            <ul>
              <li><Link href="/stays#hotels">Boutique hotels</Link></li>
              <li><Link href="/stays/events">Upcoming events</Link></li>
              <li><Link href="/contact">Contact us</Link></li>
            </ul>
          </nav>
          <nav aria-label="Stays destinations">
            <h3>Destinations</h3>
            <ul>{FOCUS_STATES.slice(0, 4).map((state) => <li key={state}><Link href={`/stays/${stateSlug(state)}`}>{stateName(state)}</Link></li>)}</ul>
          </nav>
        </div>
        <div className="stays-footer-bottom">
          <span>© {new Date().getUTCFullYear()} boutiquehotelscmo</span>
          <nav aria-label="Legal"><Link href="/privacy">Privacy</Link><Link href="/terms">Terms</Link></nav>
        </div>
      </div>
    </footer>
  );
}
