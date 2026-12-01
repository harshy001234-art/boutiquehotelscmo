import Link from "next/link";
import { upcomingEvents, type StayEvent } from "@/lib/eventsServer";
import { publishedListings } from "@/lib/staysServer";
import { countryName, distShort, stateName, noCity } from "@/lib/stays";

export const fmtDay = (iso: string) => new Date(`${iso}T12:00:00Z`).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", timeZone: "UTC" });
export const fmtTime = (t?: string) => { if (!t) return ""; const [h, m] = t.split(":").map(Number); return `${((h + 11) % 12) + 1}:${String(m).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`; };
const SEG: Record<string, string> = { Music: "#6d3fd1", Sports: "#1e7a46", "Arts & Theatre": "#b4461f", Miscellaneous: "#2f5d8a" };
export const segColor = (s: string) => SEG[s] || "#2f5d8a";

/** Upcoming events with a place to stay nearby. Used in blog posts and hotel pages. Shows nothing when there is nothing real to show. */
export async function EventStays({ state, country, hotel, title, limit = 4 }: { state?: string; country?: string; hotel?: string; title?: string; limit?: number }) {
  const [all, listings] = await Promise.all([upcomingEvents().catch(() => [] as StayEvent[]), publishedListings().catch(() => [])]);
  const now = Date.now();
  let list = all.filter((e) => e.at > now);
  if (hotel) list = list.filter((e) => e.hotels.some((h) => h.slug === hotel));
  else if (country) list = list.filter((e) => (e.country || "US") === country);
  else if (state) list = list.filter((e) => e.state === state && (e.country || "US") === "US");
  // Spread across the calendar: one per name.
  const seen = new Set<string>();
  list = list.filter((e) => { const k = e.name.toLowerCase(); if (seen.has(k)) return false; seen.add(k); return true; }).slice(0, limit);
  if (!list.length) return null;
  const byslug = new Map(listings.map((l) => [l.slug, l]));
  return (
    <aside className="event-stays" aria-label="Upcoming events and where to stay">
      <div className="es-head">
        <span className="es-kicker">Event Radar</span>
        <b>{title || (state ? `Coming up in ${stateName(state)}` : hotel ? "Coming up nearby" : "Coming up: events and where to stay")}</b>
      </div>
      <ul>
        {list.map((e) => {
          const h = e.hotels.map((x) => ({ ...x, l: byslug.get(x.slug) })).find((x) => x.l && (!hotel || x.slug === hotel));
          return (
            <li key={e.slug}>
              <Link href={`/stays/events/${e.slug}`} className="es-row">
                <span className="es-date" style={{ borderColor: segColor(e.segment) }}>
                  <small>{new Date(`${e.date}T12:00:00Z`).toLocaleDateString("en-US", { month: "short", timeZone: "UTC" })}</small>
                  <b>{Number(e.date.slice(8, 10))}</b>
                </span>
                <span className="es-main">
                  <b>{noCity(e.name, e.city)}</b>
                  <span className="muted">{noCity(e.venue, e.city)}, {e.city}{e.country && e.country !== "US" ? `, ${countryName(e.country)}` : ""}{e.time ? ` · ${fmtTime(e.time)}` : ""}</span>
                  {h?.l && <span className="es-stay">Stay {distShort(h.miles, e.country)} away at {h.l.name}{e.hotels.length > 1 ? ` +${e.hotels.length - 1} more` : ""}</span>}
                </span>
                <span className="es-go" aria-hidden>→</span>
              </Link>
            </li>
          );
        })}
      </ul>
      <Link href="/stays/events" className="es-all">All upcoming events →</Link>
    </aside>
  );
}
