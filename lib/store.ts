"use client";
import type { Review } from "./reviewReply";
import type { Lead } from "./inbox/analyze";
import type { Stay } from "./journey";
import { useHotelCollection } from "./db";
import type { LetterContent } from "@/components/EmailLetter";
import type { Design } from "./templates";

export type Guest = { email: string; name: string; tag: string; added: string };
export type Campaign = { id: string; occasion: string; audience: string; subject: string; content: LetterContent; subjects: string[]; savedAt: string; design?: Design;
  /** Set once sent through the app. */
  status?: "draft" | "sent" | "scheduled"; sentAt?: string; brevoId?: number; recipients?: number; via?: "platform" | "own" };

export const useGuests = (uid?: string) => useHotelCollection<Guest>(uid, "guests", { idOf: (g) => g.email.toLowerCase() });
export const useReviews = (uid?: string) => useHotelCollection<Review>(uid, "reviews", { idOf: (r) => r.id });
export const useLeads = (uid?: string) => useHotelCollection<Lead>(uid, "leads", { idOf: (l) => l.id });
export const useStays = (uid?: string) => useHotelCollection<Stay>(uid, "stays", { idOf: (s) => s.id });
export const useCampaigns = (uid?: string) => useHotelCollection<Campaign>(uid, "campaigns", { idOf: (c) => c.id, maxDocBytes: 900_000 });

const EMAIL = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i;

/** Parse pasted text or CSV: one guest per line, "Name, email" or just an email. */
export function parseGuests(text: string, existing: Guest[], tag: string) {
  const have = new Set(existing.map((g) => g.email));
  const added: Guest[] = [];
  let dup = 0, bad = 0;
  for (const line of text.split(/\r?\n/)) {
    if (!line.trim()) continue;
    const m = line.match(EMAIL);
    if (!m) { if (!/name|email/i.test(line)) bad++; continue; }
    const email = m[0].toLowerCase();
    if (have.has(email)) { dup++; continue; }
    const name = line.replace(m[0], "").replace(/[,;"<>\t]+/g, " ").replace(/\s+/g, " ").trim();
    added.push({ email, name, tag, added: new Date().toISOString() });
    have.add(email);
  }
  return { added, dup, bad };
}

const DEF = "bhcmo-default-design";
export function getDefaultDesign(): Design {
  try { const d = JSON.parse(localStorage.getItem(DEF) || "null"); if (d?.templateId) return d; } catch {}
  return { templateId: "willow-letter" };
}
export function setDefaultDesign(d: Design) { try { localStorage.setItem(DEF, JSON.stringify(d)); } catch {} }
