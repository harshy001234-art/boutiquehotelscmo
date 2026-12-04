import type { Listing } from "./stays";

export type SetupProgress = {
  building?: number;
  buildStart?: number;
  builtAt?: number;
  setupAttempts?: number;
  stRead?: number;
  stWrite?: number;
  stPhotos?: number;
  built?: { error?: string; fromSite?: boolean; draftedWithAi?: boolean } | null;
};

export const SETUP_BUILD_SECONDS = 300;
export const BUILD_LEASE_MS = (SETUP_BUILD_SECONDS + 15) * 1000;

export function setupProgress(stats: SetupProgress, published: boolean, managed: boolean, now = Date.now()) {
  const start = stats.buildStart || stats.building || 0;
  const running = !!stats.building && now - stats.building < BUILD_LEASE_MS;
  const phase = published ? "live" : running ? "building" : !managed || start || stats.builtAt || stats.setupAttempts ? "review" : "idle";
  return {
    phase,
    stage: [stats.stRead, stats.stWrite, stats.stPhotos].map((at) => !!start && (at || 0) >= start),
    interrupted: phase === "review" && !!(stats.building || stats.built?.error),
    readSite: stats.built?.fromSite,
    draftedWithAi: !!stats.built?.draftedWithAi,
  } as const;
}

export type SetupStatus = ReturnType<typeof setupProgress> & { listing: Partial<Listing> };
