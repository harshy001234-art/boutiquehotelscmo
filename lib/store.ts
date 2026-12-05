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
export const useLeads = (uid?: string) => useHotelCollection<Lead>(uid, "leads", { idOf: (l) => l.id, freshOnFocus: true });
export const useStays = (uid?: string) => useHotelCollection<Stay>(uid, "stays", { idOf: (s) => s.id });
export const useCampaigns = (uid?: string) => useHotelCollection<Campaign>(uid, "campaigns", { idOf: (c) => c.id, maxDocBytes: 900_000 });

const EMAIL = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i;

/** Parse pasted text or CSV: one guest per line, "Name, email" or just an email. */
/** Split one CSV line, honouring quotes ("Lopez, Ana"). Tabs and semicolons work too. */
function cells(line: string): string[] {
  const sep = line.includes("\t") ? "\t" : line.split(";").length > line.split(",").length ? ";" : ",";
  const out: string[] = []; let cur = "", q = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') { if (q && line[i + 1] === '"') { cur += '"'; i++; } else q = !q; }
    else if (ch === sep && !q) { out.push(cur); cur = ""; }
    else cur += ch;
  }
  out.push(cur);
  return out.map((c) => c.trim());
}
const looksLikeName = (c: string) => !!c && !EMAIL.test(c) && !/\d/.test(c) && c.length <= 60 && !/^(yes|no|true|false|n\/a)$/i.test(c);
const tidy = (s: string) => s.replace(/[<>"]+/g, " ").replace(/\s+/g, " ").trim();

/**
 * Guests from pasted text or a booking-system CSV. With a header row it reads the name and email columns
 * (First/Last name or Name/Full name/Guest); without one it keeps only the name-like words next to the email.
 */
export function parseGuests(text: string, existing: Guest[], tag: string) {
  const have = new Set(existing.map((g) => g.email.toLowerCase()));
  const added: Guest[] = [];
  let dup = 0, bad = 0;
  const lines = text.split(/\r?\n/).filter((l) => l.trim());
  // A header row: no email in it, and a column called email.
  const head = lines.length && !EMAIL.test(lines[0]) ? cells(lines[0]).map((h) => h.toLowerCase()) : null;
  const col = (re: RegExp) => (head ? head.findIndex((h) => re.test(h)) : -1);
  const iEmail = col(/e-?mail/), iFirst = col(/^(first|given)|first ?name/), iLast = col(/^(last|sur|family)|last ?name/), iName = col(/^(name|full ?name|guest( ?name)?|customer( ?name)?)$/);
  const useHead = !!head && iEmail >= 0;
  for (const [li, line] of (useHead ? lines.slice(1) : lines).entries()) {
    const c = cells(line);
    let email = "", name = "";
    if (useHead) {
      email = (c[iEmail] || "").match(EMAIL)?.[0] || (line.match(EMAIL)?.[0] ?? "");
      const first = iFirst >= 0 ? c[iFirst] : "", last = iLast >= 0 ? c[iLast] : "";
      name = iName >= 0 && c[iName] ? c[iName] : [first, last].filter(Boolean).join(" ");
      // "Lopez, Ana" is last, first.
      const parts = name.split(",").map((x) => x.trim()).filter(Boolean);
      if (parts.length === 2) name = `${parts[1]} ${parts[0]}`;
    } else {
      const m = line.match(EMAIL);
      // Skip a header line without counting it as a mistake.
      if (!m) { if (!(li === 0 && /e-?mail/i.test(line) && cells(line).length > 1)) bad++; continue; }
      email = m[0];
      const rest = c.length > 1 ? c.filter((x) => !EMAIL.test(x) && looksLikeName(x)).slice(0, 2).join(" ") : line.replace(m[0], " ");
      name = rest;
    }
    if (!email) { bad++; continue; }
    email = email.toLowerCase();
    if (have.has(email)) { dup++; continue; }
    added.push({ email, name: tidy(name).slice(0, 80), tag, added: new Date().toISOString() });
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
