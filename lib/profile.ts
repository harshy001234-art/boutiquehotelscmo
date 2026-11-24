"use client";
import { useMemo } from "react";
import { useHotelDoc } from "./db";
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

/** Hotel profile, stored in Firestore at hotels/{uid}.profile (this browser in demo mode). */
export function useProfile(uid: string | undefined) {
  const { value, ready, save } = useHotelDoc<HotelProfile>(uid, { field: "profile", localName: "profile" });
  const profile = useMemo(() => (value ? { ...defaultProfile, ...value } : null), [value]);
  return { profile, ready: !!uid && ready, save: (p: HotelProfile) => save(p) };
}
