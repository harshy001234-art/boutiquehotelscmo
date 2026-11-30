"use client";
import { useCallback, useEffect, useState } from "react";
import { useAuth } from "./auth";

export type Demand = {
  building: boolean; problems: string[]; website: string; published: boolean; slug: string | null; bookingUrl: boolean; photos: number;
  clicksMonth: number; eventsCount?: number; fromEvents: number; clicksTotal: number; builtAt: number | null;
  events: { slug: string; name: string; date: string; venue: string; country?: string; miles: number | null }[];
};

/** The hotel's page, event and click status (one request, shared by the dashboard cards and the welcome screen). */
export function useDemand(pollMs = 0) {
  const { user, getToken } = useAuth();
  const [d, setD] = useState<Demand | null>(null);
  const [tick, setTick] = useState(0);
  const load = useCallback(async () => {
    if (!user) return;
    const r = await fetch("/api/stays", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action: "demand", idToken: await getToken() }) }).catch(() => null);
    if (r?.ok) setD(await r.json());
  }, [user, getToken]);
  useEffect(() => { load(); }, [load, tick]);
  useEffect(() => { if (!pollMs) return; const t = setInterval(() => setTick((x) => x + 1), pollMs); return () => clearInterval(t); }, [pollMs]);
  return { d, reload: () => setTick((x) => x + 1) };
}
