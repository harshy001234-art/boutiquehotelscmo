import { publishProblems, type Listing } from "./stays";

export type SetupProgress = {
  building?: number;
  buildStart?: number;
  builtAt?: number;
  setupAttempts?: number;
  stRead?: number;
  stDraft?: number;
  stWrite?: number;
  stPhotos?: number;
  built?: { error?: string; fromSite?: boolean; draftedWithAi?: boolean } | null;
  setupEvents?: SetupEventRun;
};

type SetupEvent = { name: string; date: string; venue: string };
export type StudioEvent = SetupEvent & {
  slug: string; at: number; time: string | null; city: string; country: string; segment: string; miles: number | null; publicSlug?: string;
};
export type SetupEventResult = { state: "found" | "empty" | "unavailable"; count: number; sample: SetupEvent[]; entries?: StudioEvent[] };
export type SetupEventRun = { key: string; startedAt: number; result: SetupEventResult | null; backfillAttempted?: boolean };
export type SetupEventStatus = { state: "idle" | "searching" | "needs-location"; count: 0; sample: [] } | SetupEventResult;
export const SETUP_EVENT_LEASE_MS = 40_000;

export const SETUP_BUILD_SECONDS = 300;
export const BUILD_LEASE_MS = (SETUP_BUILD_SECONDS + 15) * 1000;

export function setupProgress(stats: SetupProgress, published: boolean, managed: boolean, now = Date.now()) {
  const start = stats.buildStart || stats.building || 0;
  const running = !!stats.building && now - stats.building < BUILD_LEASE_MS;
  const phase = published ? "live" : running ? "building" : !managed || start || stats.builtAt || stats.setupAttempts ? "review" : "idle";
  return {
    phase,
    stage: [stats.stRead, stats.stWrite, stats.stPhotos].map((at) => !!start && (at || 0) >= start),
    drafting: phase === "building" && !!start && (stats.stDraft || 0) >= start && (stats.stWrite || 0) < start,
    interrupted: phase === "review" && !!(stats.building || stats.built?.error),
    readSite: stats.built?.fromSite,
    draftedWithAi: !!stats.built?.draftedWithAi,
  } as const;
}

export type SetupStatus = ReturnType<typeof setupProgress> & { listing: Partial<Listing>; aiAvailable: boolean; events: SetupEventStatus };

export function eventLocationKey(listing: Partial<Listing>) {
  const country = listing.country || "US";
  if (!listing.slug || !listing.town?.trim() || (country === "US" && !listing.state)) return "";
  const address = /^Your street address|Example Lane/i.test(listing.address || "") ? "" : listing.address;
  return JSON.stringify([listing.slug, country, listing.state, listing.town, address].map((part) => part?.trim().toLowerCase() || ""));
}

export function setupEventStatus(listing: Partial<Listing>, run?: SetupEventRun, now = Date.now()): SetupEventStatus {
  const key = eventLocationKey(listing);
  if (!key) return { state: "needs-location", count: 0, sample: [] };
  if (run?.key !== key) return { state: "idle", count: 0, sample: [] };
  if (run.result) return run.result;
  return { state: now - run.startedAt < SETUP_EVENT_LEASE_MS ? "searching" : "unavailable", count: 0, sample: [] };
}

/** Five milestones in order. The final outcome is separate from whether the search finished. */
export function setupMilestones(status: SetupStatus) {
  const assembled = status.phase === "live" || (status.phase === "review" && !status.interrupted);
  const eventsPending = status.events.state === "idle" || status.events.state === "searching";
  return [...status.stage, assembled, assembled && !eventsPending];
}

export function setupCanFinish(status?: SetupStatus) {
  if (status?.phase === "live") return true;
  return status?.phase === "review" && !status.interrupted && status.readSite !== false &&
    !!status.listing.slug && !!status.listing.bookingUrl && publishProblems(status.listing).length === 0;
}
