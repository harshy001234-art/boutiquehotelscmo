/** What each plan can do. The hotel page on /stays is free on every plan and isn't listed here. */
export type PlanKey = "trial" | "essential" | "pro" | "expired";
export type Access = {
  inboxVisible: number;   // enquiries shown in full
  inboxSends: number;     // emails to guests from Inbox (manual and automatic) during the plan
  autoReplies: boolean;   // instant replies and quote follow-ups
  proposals: number;      // proposals that can be sent
  journeyEmails: number;  // automatic guest emails (welcome, thank-you, come back)
  briefing: boolean;
  monthly: boolean;
};
const ALL = Number.POSITIVE_INFINITY;
export const ACCESS: Record<PlanKey, Access> = {
  // The 30-day trial has every feature with no allowances; only the guest list is capped (200).
  trial: { inboxVisible: ALL, inboxSends: ALL, autoReplies: true, proposals: ALL, journeyEmails: ALL, briefing: true, monthly: true },
  essential: { inboxVisible: ALL, inboxSends: ALL, autoReplies: false, proposals: ALL, journeyEmails: ALL, briefing: false, monthly: false },
  pro: { inboxVisible: ALL, inboxSends: ALL, autoReplies: true, proposals: ALL, journeyEmails: ALL, briefing: true, monthly: true },
  expired: { inboxVisible: 5, inboxSends: 0, autoReplies: false, proposals: 0, journeyEmails: 0, briefing: false, monthly: false },
};
export const accessFor = (plan?: string | null): Access => ACCESS[(plan as PlanKey) in ACCESS ? (plan as PlanKey) : "pro"];
export type QuotaKey = "inboxSends" | "proposals" | "journeyEmails";
