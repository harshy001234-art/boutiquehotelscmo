"use client";
import { useCallback, useEffect, useState } from "react";
import type { LetterContent } from "@/components/EmailLetter";
import type { Design } from "./templates";

export type Guest = { email: string; name: string; tag: string; added: string };
export type Campaign = { id: string; occasion: string; audience: string; subject: string; content: LetterContent; subjects: string[]; savedAt: string; design?: Design;
  /** Set once sent through the app. */
  status?: "draft" | "sent" | "scheduled"; sentAt?: string; brevoId?: number; recipients?: number; via?: "platform" | "own" };

/** Small per-user store in this browser. Replace with Firestore collections later. */
function useStored<T>(uid: string | undefined, name: string, initial: T) {
  const [value, setValue] = useState<T>(initial);
  const k = uid ? `bhcmo-${name}-${uid}` : "";
  useEffect(() => {
    if (!k) return;
    try { const raw = localStorage.getItem(k); if (raw) setValue(JSON.parse(raw)); } catch {}
  }, [k]);
  const save = useCallback((v: T) => {
    setValue(v);
    if (k) try { localStorage.setItem(k, JSON.stringify(v)); } catch {}
  }, [k]);
  return [value, save] as const;
}

export const useGuests = (uid?: string) => useStored<Guest[]>(uid, "guests", []);
export const useCampaigns = (uid?: string) => useStored<Campaign[]>(uid, "campaigns", []);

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
