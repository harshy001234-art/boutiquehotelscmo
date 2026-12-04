import { NextResponse } from "next/server";
import { fmtDay } from "@/components/stays/EventStays";
import type { StaySuggestion } from "@/components/stays/StaysSearch";
import { citySlug, venueSlug } from "@/lib/eventHubs";
import { eventSearchText, normalizeEventQuery } from "@/lib/eventSearch";
import { upcomingEvents } from "@/lib/eventsServer";
import { noCity, placeName } from "@/lib/stays";

export async function GET(request: Request) {
  const query = normalizeEventQuery((new URL(request.url).searchParams.get("q") || "").slice(0, 100));
  if (query.length < 2) return NextResponse.json([]);

  const words = query.split(" ");
  const now = Date.now();
  const matches = new Map<string, { item: StaySuggestion; rank: number }>();
  const add = (item: StaySuggestion, extra = "") => {
    const label = normalizeEventQuery(item.label);
    const text = normalizeEventQuery([item.label, item.detail, extra].join(" "));
    if (!words.every((word) => text.includes(word))) return;
    const rank = label === query ? 0 : label.startsWith(query) ? 1 : label.includes(query) ? 2 : 3;
    const previous = matches.get(item.href);
    if (!previous || rank < previous.rank) matches.set(item.href, { item, rank });
  };
  const performances = new Set<string>();
  for (const event of await upcomingEvents()) {
    if (event.at <= now) continue;
    const place = placeName({ town: event.city, state: event.state, country: event.country });
    const venue = noCity(event.venue, event.city);
    if (event.city) add({ label: event.city, detail: place === event.city ? "City" : `City · ${place}`, href: `/stays/whats-on/${citySlug(event)}` });
    if (venue) add({ label: venue, detail: `Venue · ${place}`, href: `/stays/near/${venueSlug(event)}` });
    const label = noCity(event.name, event.city);
    const performance = [label, venueSlug(event), citySlug(event)].join("|");
    // Keep recurring shows from crowding out other options. A date search can still match any performance.
    if (performances.has(performance) && !/\d/.test(query)) continue;
    performances.add(performance);
    add({ label, detail: `${fmtDay(event.date)} · ${venue}, ${place}`, href: `/stays/events/${event.slug}` }, eventSearchText(event));
  }
  const items = [...matches.values()].sort((a, b) => a.rank - b.rank).slice(0, 7).map(({ item }) => item);
  return NextResponse.json(items, { headers: { "Cache-Control": "public, max-age=60, s-maxage=180" } });
}
