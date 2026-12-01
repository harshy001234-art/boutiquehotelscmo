/* eslint-disable @next/next/no-img-element */
import type { ReactNode } from "react";
import { CURRENCY_NAME, lineTotal, money, nightsBetween, proposalTotal, type Proposal, type ProposalLine } from "@/lib/proposal";

type Doc = Pick<Proposal, "title" | "intro" | "guestName" | "arrival" | "departure" | "rooms" | "extras" | "terms" | "validUntil" | "hotel"> & Partial<Pick<Proposal, "guests" | "currency" | "id">>;

const day = (iso: string | null) => (iso ? new Date(iso + "T12:00:00").toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" }) : "");
const short = (iso: string | null) => (iso ? new Date(iso + "T12:00:00").toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) : "");
const town = (t?: string) => (t && !/\d/.test(t) ? t.split(",")[0].trim() : "");
/** "Cancellation: free up to 7 days" → ["Cancellation", "free up to 7 days"]. */
const cap = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
const term = (l: string) => { const m = /^([^:]{2,28}):\s*(.+)$/.exec(l.trim()); return m ? [m[1], cap(m[2])] : ["", cap(l.trim())]; };

/** The proposal as the guest sees it: the hotel's own photos, its colour, and nothing that looks generated. */
export function ProposalDoc({ p, respond, expired, footer }: { p: Doc; respond?: ReactNode; expired?: boolean; footer?: ReactNode }) {
  const c = p.hotel.color || "#1f3b33";
  const cur = p.currency || "USD";
  const nights = nightsBetween(p.arrival, p.departure) || p.rooms.find((r) => r.nights)?.nights || 0;
  const roomCount = p.rooms.reduce((t, r) => t + (r.qty || 0), 0);
  const total = proposalTotal(p);
  const photos = p.hotel.photos || [];
  const [cover, ...more] = photos;
  const place = town(p.hotel.town);
  const first = (p.guestName || "").trim();
  const terms = (p.terms || "").split(/\n+/).map((l) => l.trim()).filter(Boolean).map(term);
  const ref = p.id ? p.id.slice(0, 6).toUpperCase() : "";
  const line = (l: ProposalLine, i: number) => (
    <div className="pd-line" key={i}>
      <div className="pd-line-n">
        <b>{l.label}</b>
        {l.detail && <span>{l.detail}</span>}
      </div>
      <div className="pd-line-q">{l.qty > 1 || l.nights ? <>{l.qty} {l.nights ? `room${l.qty === 1 ? "" : "s"}` : ""}{l.nights ? ` · ${l.nights} night${l.nights === 1 ? "" : "s"}` : ""}</> : null}{l.price ? <em>{money(l.price, cur)}{l.nights ? " a night" : " each"}</em> : null}</div>
      <div className="pd-line-t">{l.price ? money(lineTotal(l), cur) : "Included"}</div>
    </div>
  );

  return (
    <article className="pd" style={{ ["--pd-c" as string]: c }}>
      <header className={cover ? "pd-hero" : "pd-hero plain"}>
        {cover && <img src={cover} alt={p.hotel.name} className="pd-hero-img" />}
        <div className="pd-hero-top">
          <span className="pd-mark">{p.hotel.name}</span>
          {place && <span>{place}</span>}
        </div>
        <div className="pd-hero-in">
          <span className="pd-kick">A proposal for {first || "you"}</span>
          <h1>{p.title}</h1>
          {p.arrival && <span className="pd-when">{day(p.arrival)}{p.departure ? ` to ${day(p.departure)}` : ""}</span>}
        </div>
      </header>

      <div className="pd-sheet">
        <dl className="pd-facts">
          <div><dt>Arrival</dt><dd>{p.arrival ? short(p.arrival) : "To confirm"}</dd></div>
          <div><dt>Departure</dt><dd>{p.departure ? short(p.departure) : "To confirm"}</dd></div>
          <div><dt>Nights</dt><dd>{nights || "—"}</dd></div>
          <div><dt>{p.guests ? "Guests" : "Rooms"}</dt><dd>{p.guests || roomCount || "—"}</dd></div>
        </dl>

        {p.intro && (
          <section className="pd-letter">
            {p.intro.split(/\n{2,}/).map((para, i) => <p key={i}>{para}</p>)}
            {p.hotel.signer && <div className="pd-sign"><span>{p.hotel.signer}</span><small>{[p.hotel.signerRole, p.hotel.name].filter(Boolean).join(", ")}</small></div>}
          </section>
        )}

        {more.length > 0 && (
          <div className={`pd-gal n${Math.min(more.length, 3)}`}>
            {more.slice(0, 3).map((src, i) => <img key={src} src={src} alt={`${p.hotel.name}, photo ${i + 2}`} loading="lazy" />)}
          </div>
        )}

        <section className="pd-sec">
          <h2>Your stay</h2>
          {p.rooms.map(line)}
          {p.extras.length > 0 && <h3>Also included</h3>}
          {p.extras.map(line)}
          <div className="pd-total">
            <span>Total{roomCount ? ` for ${roomCount} room${roomCount === 1 ? "" : "s"}` : ""}{nights ? `, ${nights} night${nights === 1 ? "" : "s"}` : ""}</span>
            <b>{money(total, cur)}</b>
          </div>
          <p className="pd-note">In {CURRENCY_NAME[cur] || cur}. Taxes and fees are as set out in the terms.</p>
        </section>

        {terms.length > 0 && (
          <section className="pd-sec">
            <h2>Good to know</h2>
            <dl className="pd-terms">{terms.map(([k, v], i) => <div key={i}>{k && <dt>{k}</dt>}<dd>{v}</dd></div>)}</dl>
          </section>
        )}

        {p.validUntil && <p className={expired ? "pd-held exp" : "pd-held"}>{expired ? `This proposal expired on ${day(p.validUntil)}.` : `We are holding this for you until ${day(p.validUntil)}.`}</p>}

        {respond}

        <footer className="pd-foot">
          <div>
            <b>{p.hotel.name}</b>
            <span>{[p.hotel.address, place && !(p.hotel.address || "").includes(place) ? place : ""].filter(Boolean).join(", ")}</span>
            <span>{[p.hotel.email, p.hotel.website?.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "")].filter(Boolean).join(" · ")}</span>
          </div>
          <div className="pd-foot-r">{ref && <span>Ref. {ref}</span>}{footer}</div>
        </footer>
      </div>
    </article>
  );
}
