import type { StayEvent } from "./eventsServer";

export type EventArtwork = { url: string; credit: string; sourceUrl: string; poster?: boolean };
export type TicketmasterImage = { url?: string; width?: number; height?: number; fallback?: boolean; attribution?: string };

export function ticketmasterArtwork(images: TicketmasterImage[] | undefined, sourceUrl: string): EventArtwork | undefined {
  if (!/^https:\/\//i.test(sourceUrl)) return;
  const usable = (images ?? []).filter(({ url, width, height, fallback }) =>
    !fallback && !!width && width >= 480 && !!height && height >= 270 && !!url && /^https:\/\/[a-z0-9]+\.ticketm\.net\//i.test(url),
  );
  // Prefer a comfortably sized horizontal image. Keep portrait artwork available when it is the only match.
  const score = ({ width = 0, height = 1 }: TicketmasterImage) =>
    Math.abs(width / height - 1.45) + Math.abs(width - 1024) / 3500;
  const best = usable.sort((a, b) => score(a) - score(b))[0];
  if (!best?.url) return;
  return { url: best.url, credit: best.attribution?.trim().slice(0, 140) || "Ticketmaster", sourceUrl };
}

export async function getEventArtwork(event: StayEvent): Promise<EventArtwork | undefined> {
  if (event.date === "2026-12-10" && event.city.toLowerCase() === "charleston" &&
      event.name.trim().toLowerCase() === "hannah wicklund" && /^charleston pour house\b/i.test(event.venue)) {
    return {
      url: "https://charlestonpourhouse.com/wp-content/uploads/2026/09/121026_HannahWicklund_Website.webp",
      sourceUrl: "https://charlestonpourhouse.com/event/hannah-wicklund/",
      credit: "Charleston Pour House",
      poster: true,
    };
  }
  if (event.artwork) return event.artwork;
  // Older Ticketmaster rows predate artwork ingestion. Resolve only the ID already attached to the event.
  const id = /^tm-([a-z0-9_-]{1,80})$/i.exec(event.id)?.[1];
  const key = process.env.TICKETMASTER_API_KEY;
  if (!id || !key || event.source !== "ticketmaster" || event.at <= Date.now()) return;
  const url = new URL(`https://app.ticketmaster.com/discovery/v2/events/${id}/images.json`);
  url.searchParams.set("apikey", key);
  try {
    const response = await fetch(url, { next: { revalidate: 12 * 3600 }, signal: AbortSignal.timeout(2500) });
    if (!response.ok) return;
    const { images } = await response.json() as { images?: TicketmasterImage[] };
    return ticketmasterArtwork(images, event.ticketUrl);
  } catch {
    return;
  }
}
