/* eslint-disable @next/next/no-img-element */
import type { ReactNode } from "react";
import { CURRENCY_NAME, lineTotal, money, nightsBetween, proposalTotal, type Proposal, type ProposalLine } from "@/lib/proposal";

type Doc = Pick<Proposal, "title" | "intro" | "guestName" | "arrival" | "departure" | "rooms" | "extras" | "terms" | "validUntil" | "hotel"> & Partial<Pick<Proposal, "guests" | "currency" | "id">>;

const long = (iso: string | null) => (iso ? new Date(iso + "T12:00:00").toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" }) : "");
const dm = (iso: string | null) => (iso ? new Date(iso + "T12:00:00").toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" }) : "");
const town = (t?: string) => (t && !/\d/.test(t) ? t.split(",")[0].trim() : "");
const ACR = /\b(Nyc|Usa|Uk|Uae|Dc|Sf)\b/g;
/** "Heritage Hotel Nyc" → "Heritage Hotel NYC". */
export const tidyName = (n = "") => n.replace(ACR, (m) => m.toUpperCase());
const cap = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
/** "Cancellation: free up to 7 days" → ["Cancellation", "Free up to 7 days"]. */
const term = (l: string) => { const m = /^([^:]{2,28}):\s*(.+)$/.exec(l.trim()); return m ? [m[1], cap(m[2])] : ["", cap(l.trim())]; };

/** The proposal as the guest sees it: quiet, editorial, the hotel's own photographs, no decoration. */
export function ProposalDoc({ p, respond, expired, footer }: { p: Doc; respond?: ReactNode; expired?: boolean; footer?: ReactNode }) {
  const cur = p.currency || "USD";
  const nights = nightsBetween(p.arrival, p.departure) || p.rooms.find((r) => r.nights)?.nights || 0;
  const roomCount = p.rooms.reduce((t, r) => t + (r.qty || 0), 0);
  const total = proposalTotal(p);
  const photos = p.hotel.photos || [];
  const [cover, ...more] = photos;
  const hotel = tidyName(p.hotel.name);
  const place = town(p.hotel.town);
  const terms = (p.terms || "").split(/\n+/).map((l) => l.trim()).filter(Boolean).map(term);
  const ref = p.id ? p.id.slice(0, 6).toUpperCase() : "";
  const line = (l: ProposalLine, i: number) => (
    <div className="pd-line" key={i}>
      <div className="pd-line-n">
        <b>{l.label}</b>
        <span>{[l.detail, l.nights ? `${l.qty} ${l.qty === 1 ? "room" : "rooms"}, ${l.nights} ${l.nights === 1 ? "night" : "nights"}` : l.qty > 1 ? `${l.qty} in total` : "", l.price && l.nights ? `${money(l.price, cur)} per night` : ""].filter(Boolean).join("  ·  ")}</span>
      </div>
      <div className="pd-line-t">{l.price ? money(lineTotal(l), cur) : "Included"}</div>
    </div>
  );

  return (
    <article className="pd">
      <header className="pd-mast">
        <span>{place || " "}</span>
        <b>{hotel}</b>
        <span>{ref ? `No. ${ref}` : "Proposal"}</span>
      </header>

      {cover && <figure className="pd-cover"><img src={cover} alt={hotel} /></figure>}

      <section className="pd-open">
        <span className="pd-kick">A proposal for {p.guestName || "you"}</span>
        <h1>{p.title}</h1>
        {p.arrival && <p className="pd-when">{long(p.arrival)}{p.departure ? <> <i>to</i> {long(p.departure)}</> : null}</p>}
      </section>

      <dl className="pd-facts">
        <div><dt>Arrival</dt><dd>{p.arrival ? dm(p.arrival) : "To be agreed"}</dd></div>
        <div><dt>Departure</dt><dd>{p.departure ? dm(p.departure) : "To be agreed"}</dd></div>
        <div><dt>Nights</dt><dd>{nights || "—"}</dd></div>
        <div><dt>{p.guests ? "Guests" : "Rooms"}</dt><dd>{p.guests || roomCount || "—"}</dd></div>
      </dl>

      {p.intro && (
        <section className="pd-letter">
          {p.intro.split(/\n{2,}/).map((para, i) => <p key={i}>{para}</p>)}
          {p.hotel.signer && <footer><span>{p.hotel.signer}</span><small>{[p.hotel.signerRole, hotel].filter(Boolean).join(", ")}</small></footer>}
        </section>
      )}

      {more.length > 0 && (
        <div className={`pd-gal n${Math.min(more.length, 2)}`}>
          {more.slice(0, 2).map((src, i) => <img key={src} src={src} alt={`${hotel}, photograph ${i + 2}`} loading="lazy" />)}
        </div>
      )}

      <section className="pd-sec">
        <h2>Your stay</h2>
        <div className="pd-lines">
          {p.rooms.map(line)}
          {p.extras.length > 0 && <h3>Also arranged for you</h3>}
          {p.extras.map(line)}
        </div>
        <div className="pd-total">
          <div><span>Total for your stay</span><small>In {CURRENCY_NAME[cur] || cur}. Taxes and fees as set out below.</small></div>
          <b>{money(total, cur)}</b>
        </div>
      </section>

      {terms.length > 0 && (
        <section className="pd-sec">
          <h2>Good to know</h2>
          <dl className="pd-terms">{terms.map(([k, v], i) => <div key={i}>{k && <dt>{k}</dt>}<dd>{v}</dd></div>)}</dl>
        </section>
      )}

      {(p.validUntil || respond) && (
        <section className="pd-close">
          {p.validUntil && <p className={expired ? "pd-held exp" : "pd-held"}>{expired ? `This proposal expired on ${long(p.validUntil)}.` : `Held for you until ${long(p.validUntil)}`}</p>}
          {respond}
        </section>
      )}

      <footer className="pd-foot">
        <b>{hotel}</b>
        {(p.hotel.address || place) && <span>{[p.hotel.address, place && !(p.hotel.address || "").includes(place) ? place : ""].filter(Boolean).join(", ")}</span>}
        <span>{[p.hotel.email, p.hotel.website?.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "")].filter(Boolean).join("   ·   ")}</span>
        {footer && <div className="pd-foot-r">{footer}</div>}
      </footer>
    </article>
  );
}
