"use client";
import { useHotelDoc } from "./db";

/** Small per-account UI flags (one-time prompts and dismissed cards). */
export type UiFlags = { inboxPromptDone?: boolean; inboxCardHidden?: boolean; gettingStartedHidden?: boolean; skipped?: string[]; welcomeDone?: boolean; studioTour?: "pending" | "completed" | "skipped" };
export function useUiFlags(uid?: string) {
  const { value, ready, save } = useHotelDoc<UiFlags>(uid, { sub: ["meta", "ui"], localName: "ui" });
  const flags = value || {};
  return { flags, ready, set: (p: UiFlags) => save({ ...flags, ...p }) };
}
