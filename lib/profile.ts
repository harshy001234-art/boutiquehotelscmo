"use client";
import { useMemo } from "react";
import { useHotelDoc } from "./db";
import type { CustomOccasion } from "./calendar";
import { sampleBrand, type HotelBrand } from "@/components/EmailLetter";

/** Facts the hotel approves for replies to guest enquiries. Empty fields are never mentioned. */
export type RoomType = { name: string; sleeps?: number | null; price?: number | null };

export type HotelKB = {
  /** Structured room types with "from" prices: the source for replies and value estimates. */
  roomTypes?: RoomType[];
  /** ISO currency of the prices, e.g. USD, EUR, GBP, INR. */
  currency?: string;
  /** Taxes and fees, in the hotel's words. */
  taxes?: string;
  /** Deposit or payment terms, in the hotel's words. */
  deposit?: string;
  /** When we last looked for room types on the hotel's website. */
  roomsTriedAt?: number;
  /** Older free-text room list, still read when roomTypes is empty. */
  rooms?: string;
  sharePrices?: boolean;
  checkIn?: string;
  checkOut?: string;
  cancellation?: string;
  parking?: string;
  pets?: string;
  breakfast?: string;
  events?: string;
  extras?: string;
};

export type HotelProfile = HotelBrand & {
  /** Answers for guest enquiries (Inbox replies). */
  kb?: HotelKB;
  rooms: string;
  type: string;
  voice: string;
  loves: string;
  bookingUrl: string;
  /** Hotel homepage, used for "Visit our website" in the footer. */
  website?: string;
  /** Routes first-run accounts through the setup screen until completion is saved. */
  onboarding?: { next: string };
  /** Where guest replies and the sent-copy go. */
  replyEmail?: string;
  /** Days before each occasion to send, where the hotel changed the default. */
  leadDays?: Record<string, number>;
  /** Average nightly rate in USD, used for enquiry value estimates. */
  avgRate?: number;
  /** The email design every new email starts from. */
  design?: { templateId: string; fontId?: string };
  /** The hotel's own dates (anniversary, local festival…). */
  customOccasions?: CustomOccasion[];
  /** Built-in holidays the hotel doesn't market (hidden from calendar and dashboard). */
  hiddenOccasions?: string[];
};

export const defaultProfile: HotelProfile = {
  ...sampleBrand,
  rooms: "24",
  type: "Boutique hotel",
  voice: "Warm and intimate",
  loves: "Vineyard views, wood-fired restaurant, outdoor soaking tubs, fire pit in the courtyard, walk to the town square",
  bookingUrl: "",
  website: "",
};

/** Hotel profile, stored in Firestore at hotels/{uid}.profile (this browser in demo mode). */
export function useProfile(uid: string | undefined) {
  const { value, ready, save } = useHotelDoc<HotelProfile>(uid, { field: "profile", localName: "profile" });
  const profile = useMemo(() => (value ? { ...defaultProfile, ...value } : null), [value]);
  return { profile, ready: !!uid && ready, save: (p: HotelProfile) => save(p) };
}

/** A real, public https link (not empty, not a placeholder like example.com). */
export const isRealUrl = (u?: string) => !!u && /^https:\/\/[^\s/]+\.[^\s/]+/i.test(u) && !/\/\/([^/]*\.)?example\.(com|org|net)\b|yourhotel|your-hotel/i.test(u);

