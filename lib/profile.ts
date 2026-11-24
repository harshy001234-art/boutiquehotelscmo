"use client";
import { useCallback, useEffect, useState } from "react";
import { sampleBrand, type HotelBrand } from "@/components/EmailLetter";

export type HotelProfile = HotelBrand & {
  rooms: string;
  type: string;
  voice: string;
  loves: string;
  bookingUrl: string;
  /** Where guest replies and the sent-copy go. */
  replyEmail?: string;
};

export const defaultProfile: HotelProfile = {
  ...sampleBrand,
  rooms: "24",
  type: "Boutique hotel",
  voice: "Warm and intimate",
  loves: "Vineyard views, wood-fired restaurant, outdoor soaking tubs, fire pit in the courtyard, walk to the town square",
  bookingUrl: "https://example.com/book",
};

const key = (uid: string) => `bhcmo-profile-${uid}`;

/** Hotel profile, kept in this browser for now. Swap for Firestore once the database is set up. */
export function useProfile(uid: string | undefined) {
  const [profile, setProfile] = useState<HotelProfile | null>(null);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    if (!uid) return;
    try {
      const raw = localStorage.getItem(key(uid));
      setProfile(raw ? { ...defaultProfile, ...JSON.parse(raw) } : null);
    } catch {
      setProfile(null);
    }
    setReady(true);
  }, [uid]);
  const save = useCallback((p: HotelProfile) => {
    if (!uid) return;
    try { localStorage.setItem(key(uid), JSON.stringify(p)); } catch {}
    setProfile(p);
  }, [uid]);
  return { profile, ready, save };
}
