"use client";
import { useCallback, useEffect, useState } from "react";
import { useAuth } from "./auth";
import { regionFor, regionFromTimeZone, type CalendarRegion } from "./calendar";
import type { SetupEventStatus, StudioEvent } from "./setupStatus";

export type Demand = {
  building: boolean; problems: string[]; website: string; published: boolean; slug: string | null; bookingUrl: boolean; photos: number;
  clicksMonth: number; eventsCount?: number; fromEvents: number; clicksTotal: number; builtAt: number | null;
  eventState?: SetupEventStatus["state"]; linkedEventsCount?: number;
  setupAttempts?: number;
  months?: { month: string; clicks: number; event: number }[];
  sources?: { event: number; page: number; other: number };
  lastMonth?: number;
  cover?: string | null; town?: string; country?: string; buildError?: string | null;
  /** Steps the current page build has really finished. */
  stage?: { read: boolean; write: boolean; photos: boolean }; descOk?: boolean;
  events: StudioEvent[];
};
export type NearEvent = StudioEvent;
type NearEvents = { town: string; events: NearEvent[]; count: number; state?: Demand["eventState"]; refreshing?: boolean };

/** One request shared by the sidebar, Home and the welcome screen (cached for 30 seconds). */
let cache: { at: number; uid: string; p: Promise<Demand | null> } | null = null;
/** Every mounted hook hears a fresh answer, so the sidebar updates when Home or the welcome screen polls. */
const subs = new Set<(d: Demand) => void>();
/** Drop the cached answer, so the next screen (e.g. the dashboard after setup) loads fresh numbers. */
export const forgetDemand = () => { cache = null; };
const post = async (body: object) => {
  const r = await fetch("/api/stays", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }).catch(() => null);
  return r?.ok ? r.json() : null;
};

/** The hotel's page, event and click status. */
export function useDemand(pollMs = 0) {
  const { user, getToken } = useAuth();
  const [d, setD] = useState<Demand | null>(null);
  const [tick, setTick] = useState(0);
  const load = useCallback(async (fresh: boolean) => {
    if (!user) return;
    if (fresh || !cache || cache.uid !== user.uid || Date.now() - cache.at > 30_000) {
      cache = { at: Date.now(), uid: user.uid, p: (async () => (await post({ action: "demand", idToken: await getToken() })) as Demand | null)() };
    }
    const v = await cache.p.catch(() => null);
    if (v) subs.forEach((f) => f(v));
  }, [user, getToken]);
  useEffect(() => { subs.add(setD); return () => { subs.delete(setD); }; }, []);
  useEffect(() => { load(tick > 0); }, [load, tick]);
  useEffect(() => { if (!pollMs) return; const t = setInterval(() => setTick((x) => x + 1), pollMs); return () => clearInterval(t); }, [pollMs]);
  const reload = useCallback(() => setTick((x) => x + 1), []);
  return { d, reload };
}

/** Every upcoming event near the hotel (for the Events calendar and Home). Loads again when `again` changes. */
export function useNearEvents(again?: unknown) {
  const { user, getToken } = useAuth();
  const [v, setV] = useState<NearEvents | null>(null);
  useEffect(() => {
    if (!user) return;
    let live = true;
    let timer: ReturnType<typeof setTimeout>;
    const load = async () => {
      const r = await post({ action: "events", idToken: await getToken() }) as NearEvents | null;
      if (!live) return;
      setV(r || { town: "", events: [], count: 0, state: "unavailable" });
      if (r?.refreshing) timer = setTimeout(load, 3500);
    };
    void load();
    return () => { live = false; clearTimeout(timer); };
  }, [user, getToken, again]);
  return v;
}

export function nearbyEmptyMessage(state?: Demand["eventState"]) {
  if (state === "needs-location") return "Add your hotel location to find nearby events.";
  if (state === "searching") return "Checking nearby event listings…";
  if (state === "unavailable") return "Event listings couldn’t be checked.";
  if (state === "empty") return "No upcoming matches in the last scan.";
  return "Nearby events will show here after the first scan.";
}

/** A link that opens the email writer for one event. */
export const eventEmailHref = (e: { name: string; date: string; venue: string }) =>
  `/campaigns/new?event=${encodeURIComponent(e.name)}&when=${encodeURIComponent(e.date)}&venue=${encodeURIComponent(e.venue)}`;

/** The holiday calendar for this hotel: its listing's country once known, else a guess from the device's time zone. */
export function useCalendarRegion(): CalendarRegion {
  const { d } = useDemand();
  if (d?.country) return regionFor(d.country);
  return (typeof window !== "undefined" && regionFromTimeZone()) || "US";
}
