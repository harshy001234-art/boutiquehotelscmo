import type { StayEvent } from "./eventsServer";
import { countryName, stateName } from "./stays";

export function normalizeEventQuery(value: string) {
  return value.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase()
    .replace(/[^\p{Letter}\p{Number}]+/gu, " ").trim();
}

export function eventSearchText(event: StayEvent) {
  const date = new Date(`${event.date}T12:00:00Z`);
  const readableDate = Number.isFinite(+date) ? date.toLocaleDateString("en-US", { month: "long", day: "numeric", timeZone: "UTC" }) : "";
  return normalizeEventQuery([event.name, event.venue, event.city, event.state, stateName(event.state), countryName(event.country), event.segment, event.genre, event.date, readableDate].join(" "));
}
