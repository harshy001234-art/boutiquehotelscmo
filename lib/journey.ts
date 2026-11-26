/**
 * Guest journey: three personal emails around each confirmed stay.
 *   welcome  – a few days before arrival
 *   thanks   – the day after check-out, with a review link
 *   comeback – about 90 days later, inviting them back direct
 * Pure helpers shared by the page and the hourly runner.
 */
export type StepId = "welcome" | "thanks" | "comeback";

export type Step = { on: boolean; days: number; subject: string; body: string };
export type JourneySettings = {
  welcome: Step;
  thanks: Step;
  comeback: Step;
  reviewUrl?: string;
  offer?: string;
};

export type Stay = {
  id: string;
  guestEmail: string;
  guestName: string;
  arrival: string | null; // yyyy-mm-dd
  departure: string | null;
  rooms?: number | null;
  source: "inbox" | "manual";
  leadId?: string;
  createdAt: number;
  sent?: Partial<Record<StepId, number>>;
  /** Guest asked not to get these, or staff turned them off. */
  paused?: boolean;
};

export const STEP_INFO: Record<StepId, { title: string; when: (d: number) => string; dayOptions: number[] }> = {
  welcome: { title: "Welcome before arrival", when: (d) => `${d} day${d === 1 ? "" : "s"} before they arrive`, dayOptions: [1, 2, 3, 5, 7] },
  thanks: { title: "Thank you and review request", when: (d) => `${d} day${d === 1 ? "" : "s"} after check-out`, dayOptions: [1, 2, 3] },
  comeback: { title: "Come back to us", when: (d) => `${d} days after check-out`, dayOptions: [60, 90, 120, 180] },
};

export const defaultJourney = (): JourneySettings => ({
  welcome: { on: false, days: 3, subject: "We're getting ready for you, {first}",
    body: "Hi {first},\n\nWe're looking forward to welcoming you to {hotel} on {arrival}.\n\nIf there's anything that would make your stay better, from a quiet room to a dinner reservation or directions, just reply to this email and we'll take care of it.\n\nSee you soon,\n{signer}" },
  thanks: { on: false, days: 1, subject: "Thank you for staying with us, {first}",
    body: "Hi {first},\n\nThank you for choosing {hotel}. It was a pleasure having you with us.\n\nIf you have a minute, a short review helps other travelers find us and means a lot to our small team:\n{review}\n\nWe hope to see you again soon,\n{signer}" },
  comeback: { on: false, days: 90, subject: "{first}, we'd love to have you back",
    body: "Hi {first},\n\nIt's been a little while since your stay at {hotel}, and we've been thinking of you.\n\n{offer}\n\nJust reply to this email or book directly with us whenever you're ready.\n\nWarmly,\n{signer}" },
  reviewUrl: "",
  offer: "",
});

export const mergeJourney = (j?: Partial<JourneySettings> | null): JourneySettings => {
  const d = defaultJourney();
  return { ...d, ...(j || {}), welcome: { ...d.welcome, ...(j?.welcome || {}) }, thanks: { ...d.thanks, ...(j?.thanks || {}) }, comeback: { ...d.comeback, ...(j?.comeback || {}) } };
};

const first = (n: string) => { const f = (n || "").split(/\s+/)[0]; return /^[A-Za-z][a-z'-]+$/.test(f) ? f : "there"; };
const longDate = (iso: string | null) => (iso ? new Date(iso + "T12:00:00").toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" }) : "your arrival date");

/** Fill the placeholders. Lines whose placeholder has nothing to say are dropped. */
export function fillStep(step: Step, stay: Pick<Stay, "guestName" | "arrival" | "departure">, h: { name: string; signer?: string; signerRole?: string; bookingUrl?: string }, j: Pick<JourneySettings, "reviewUrl" | "offer">) {
  const signer = [h.signer, [h.signerRole, h.name].filter(Boolean).join(", ")].filter(Boolean).join("\n") || h.name;
  const vars: Record<string, string> = {
    first: first(stay.guestName), hotel: h.name, arrival: longDate(stay.arrival), departure: longDate(stay.departure),
    signer, review: (j.reviewUrl || "").trim(), offer: (j.offer || "").trim(), booking: (h.bookingUrl || "").trim(),
  };
  const fill = (t: string) => t.split("\n").filter((line) => !/\{(review|offer|booking)\}/.test(line) || line.replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? "").trim()).join("\n")
    .replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? `{${k}}`).replace(/\n{3,}/g, "\n\n").trim();
  // If the review link is missing, soften the sentence that introduces it.
  let body = fill(step.body);
  if (!vars.review) body = body.replace(/\n?If you have a minute, a short review[^\n]*\n?/i, "\n");
  return { subject: fill(step.subject), body: body.replace(/\n{3,}/g, "\n\n").trim() };
}

const day = (iso: string) => new Date(iso + "T12:00:00").getTime();
const addDays = (iso: string, n: number) => { const d = new Date(iso + "T12:00:00"); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); };

/** The send date for a step, or null when the stay has no dates for it. */
export function stepDate(id: StepId, stay: Stay, j: JourneySettings): string | null {
  const dep = stay.departure || (stay.arrival ? addDays(stay.arrival, 1) : null);
  if (id === "welcome") return stay.arrival ? addDays(stay.arrival, -j.welcome.days) : null;
  if (id === "thanks") return dep ? addDays(dep, j.thanks.days) : null;
  return dep ? addDays(dep, j.comeback.days) : null;
}

/** Steps due today (hotel's local date). Late windows stop old stays from getting stale emails. */
export function dueSteps(stay: Stay, j: JourneySettings, today: string): StepId[] {
  if (stay.paused) return [];
  const out: StepId[] = [];
  const t = day(today);
  for (const id of ["welcome", "thanks", "comeback"] as StepId[]) {
    if (!j[id].on || stay.sent?.[id]) continue;
    const at = stepDate(id, stay, j);
    if (!at) continue;
    const lateBy = (t - day(at)) / 864e5;
    const window = id === "welcome" ? Math.max(0, j.welcome.days - 1) : id === "thanks" ? 5 : 14;
    if (lateBy < 0 || lateBy > window) continue;
    if (id === "welcome" && stay.arrival && t >= day(stay.arrival)) continue;
    out.push(id);
  }
  return out;
}

/** Next email for a stay, for the list on the page. */
export function nextStep(stay: Stay, j: JourneySettings): { id: StepId; date: string } | null {
  if (stay.paused) return null;
  for (const id of ["welcome", "thanks", "comeback"] as StepId[]) {
    if (!j[id].on || stay.sent?.[id]) continue;
    const at = stepDate(id, stay, j);
    if (at) return { id, date: at };
  }
  return null;
}

export const stayFromLead = (l: { id: string; guestEmail: string; guestName: string; arrival: string | null; departure: string | null; rooms: number | null }): Stay => ({
  id: `lead-${l.id}`, guestEmail: l.guestEmail, guestName: l.guestName, arrival: l.arrival, departure: l.departure, rooms: l.rooms, source: "inbox", leadId: l.id, createdAt: Date.now(),
});
