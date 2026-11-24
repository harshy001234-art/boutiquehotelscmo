/**
 * Review replies, written locally from the review itself (no outside AI service).
 * It reads which parts of the stay the guest liked or disliked, thanks them for the good,
 * owns the bad, and signs off as the hotel's manager. It never promises refunds or fixes
 * the hotel hasn't told us about.
 */
import type { HotelProfile } from "./profile";

export type Platform = "Google" | "Tripadvisor" | "Booking.com" | "Expedia" | "Other";
export const platforms: Platform[] = ["Google", "Tripadvisor", "Booking.com", "Expedia", "Other"];
export const platformLinks: Record<Platform, string> = {
  Google: "https://business.google.com/reviews",
  Tripadvisor: "https://www.tripadvisor.com/Owners",
  "Booking.com": "https://admin.booking.com",
  Expedia: "https://apps.expediapartnercentral.com",
  Other: "",
};

export type Review = {
  id: string;
  guest: string;
  platform: Platform;
  stars: number;
  text: string;
  /** What the hotel changed since, in their words (optional). */
  fix?: string;
  reply: string;
  status: "draft" | "posted";
  savedAt: string;
};

type Topic = { re: RegExp; label: (m: string, good: boolean) => string; team: string };
const topics: Topic[] = [
  { re: /\b(soaking tubs?|hot tubs?|tubs?|bathtubs?|bathrooms?|showers?)\b/i, label: (m) => `the ${m.toLowerCase()}`, team: "housekeeping" },
  { re: /\b(breakfast|brunch|dinner|lunch|restaurant|food|meals?|menu|chef|kitchen)\b/i, label: (m) => (/^(breakfast|brunch|dinner|lunch)$/i.test(m) ? m.toLowerCase() : /^(chef|kitchen)$/i.test(m) ? "the food" : `the ${m.toLowerCase()}`), team: "kitchen" },
  { re: /\b(bar|cocktails?|wine list|wines?|drinks?|coffee)\b/i, label: (m) => (/^bar$/i.test(m) ? "the bar" : m.toLowerCase()), team: "bar" },
  { re: /\b(staff|service|team|front desk|reception|concierge|host|hosts|housekeeping|server|waiter|waitress)\b/i, label: (m) => (/^(service)$/i.test(m) ? "the service" : /^(front desk|reception|concierge|housekeeping)$/i.test(m) ? `our ${m.toLowerCase()}` : "our team"), team: "front desk" },
  { re: /\b(clean|cleanliness|spotless|dirty|dust|dusty|stains?|stained)\b/i, label: (_m, good) => (good ? "how clean everything was" : "the cleanliness of your room"), team: "housekeeping" },
  { re: /\b(beds?|mattress|pillows?|sheets|linens)\b/i, label: (m) => (/^beds?|mattress$/i.test(m) ? "the bed" : `the ${m.toLowerCase()}`), team: "housekeeping" },
  { re: /\b(rooms?|suites?|cottages?|cabins?)\b/i, label: (m) => `your ${m.toLowerCase().replace(/s$/, "")}`, team: "housekeeping" },
  { re: /\b(views?|scenery|sunsets?)\b/i, label: () => "the views", team: "" },
  { re: /\b(location|walk(able|ing distance)?|downtown|town square|neighbou?rhood)\b/i, label: () => "the location", team: "" },
  { re: /\b(quiet|peaceful|noise|noisy|loud|thin walls)\b/i, label: (m, good) => (good && /quiet|peaceful/i.test(m) ? "how quiet it was" : "the noise"), team: "front desk" },
  { re: /\b(spa|massages?|sauna|pool)\b/i, label: (m) => `the ${m.toLowerCase()}`, team: "spa" },
  { re: /\b(check-?in|check-?out|arrival)\b/i, label: (m) => m.toLowerCase().replace("checkin", "check-in").replace("checkout", "check-out"), team: "front desk" },
  { re: /\b(wi-?fi|internet)\b/i, label: () => "the Wi-Fi", team: "front desk" },
  { re: /\b(parking|valet)\b/i, label: (m) => m.toLowerCase(), team: "front desk" },
  { re: /\b(price|value|expensive|overpriced|pricey)\b/i, label: () => "the value", team: "" },
  { re: /\b(fire ?pit|garden|courtyard|grounds|patio|terrace)\b/i, label: (m) => `the ${m.toLowerCase().replace("firepit", "fire pit")}`, team: "" },
  { re: /\b(dogs?|pets?)\b/i, label: () => "your dog", team: "" },
  { re: /\b(air conditioning|a\/c|heating|heat|temperature|too (?:hot|cold))\b/i, label: () => "the room temperature", team: "maintenance" },
];

const POS = /\b(incredible|amazing|great|lovely|beautiful|perfect|loved?|enjoyed|excellent|wonderful|fantastic|best|friendly|delicious|cozy|cosy|comfortable|comfy|clean|spotless|gorgeous|stunning|helpful|quiet|peaceful|charming|relaxing|attentive|welcoming|warm|kind|highlight|superb|outstanding|exceptional|fabulous|immaculate|nice|good|fun|recommend)\b/gi;
const NEG = /\b(slow|cold|dirty|noisy|loud|rude|broken|small|tiny|cramped|late|waited|wait|disappoint\w*|terrible|awful|bad|poor|worst|smell\w*|overpriced|expensive|pricey|uncomfortable|stain\w*|issues?|problems?|lacking|missing|dusty|thin|weak|spotty|hard|lukewarm|bland|unfriendly|unhelpful|mess\w*|mold\w*|bugs?|leak\w*|confus\w*|meh|mediocre|average)\b/gi;
const NOT = /\b(not|never|no|wasn't|weren't|isn't|aren't|didn't|don't|couldn't|hardly)\b|n't\b/i;

type Hit = { label: string; team: string; good: boolean };

/** Which topics the guest liked and which fell short. */
export function readReview(text: string, stars: number): { good: Hit[]; bad: Hit[] } {
  const clauses = text.split(/(?<=[.!?;])\s+|\s*,?\s*\b(?:but|though|although|however|except|yet)\b\s*/i).map((s) => s.trim()).filter(Boolean);
  const good: Hit[] = [], bad: Hit[] = [];
  for (const c of clauses) {
    const pos = (c.match(POS) || []).length, neg = (c.match(NEG) || []).length;
    let score = pos - neg;
    if (NOT.test(c) && pos > neg) score = -1; // "not great", "wasn't clean"
    if (score === 0) score = stars >= 4 ? 1 : stars <= 2 ? -1 : 0;
    if (!score) continue;
    for (const t of topics) {
      const m = c.match(t.re);
      if (!m) continue;
      const hit = { label: t.label(m[1] || m[0], score > 0), team: t.team, good: score > 0 };
      const list = hit.good ? good : bad;
      if (!list.some((h) => h.label === hit.label) && ![...good, ...bad].some((h) => h.label === hit.label)) list.push(hit);
    }
  }
  return { good: good.slice(0, 3), bad: bad.slice(0, 2) };
}

const pick = <T,>(a: T[], v: number) => a[((v % a.length) + a.length) % a.length];
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const join = (a: string[]) => (a.length < 2 ? a.join("") : `${a.slice(0, -1).join(", ")} and ${a[a.length - 1]}`);
const formal = (s: string) => s.replace(/\bWe're\b/g, "We are").replace(/\bwe're\b/g, "we are").replace(/\bWe'd\b/g, "We would").replace(/\bwe'd\b/g, "we would").replace(/\bI'm\b/g, "I am").replace(/\bI've\b/g, "I have").replace(/\bWe've\b/g, "We have").replace(/\bwe've\b/g, "we have").replace(/\bdidn't\b/g, "did not").replace(/\bIt's\b/g, "It is").replace(/\bit's\b/g, "it is").replace(/\bisn't\b/g, "is not").replace(/\bwasn't\b/g, "was not").replace(/\byou're\b/g, "you are").replace(/\bYou're\b/g, "You are");

export function firstName(guest: string) {
  const g = guest.trim();
  if (!g || /google user|anonymous|guest|traveler|traveller/i.test(g)) return "";
  return g.split(/\s+/)[0].replace(/[^\p{L}'-]/gu, "");
}

function fixSentence(fix: string) {
  const f = fix.trim().replace(/[.!\s]+$/, "");
  if (!f) return "";
  if (/^(we|i|our|since|starting|from|as of)\b/i.test(f)) return `${cap(f)}.`;
  if (/^\w+ed\b/i.test(f)) return `We've since ${f.charAt(0).toLowerCase()}${f.slice(1)}.`;
  return `${cap(f)}.`;
}

export function writeReply(r: { guest: string; platform: Platform; stars: number; text: string; fix?: string }, p: HotelProfile, v = 0): string {
  const name = firstName(r.guest);
  const town = (p.town || "").split(",")[0].trim();
  const { good, bad } = readReview(r.text, r.stars);
  const isFormal = p.voice === "Refined and formal";
  const low = r.stars <= 2, mid = r.stars === 3;
  const out: string[] = [];

  // Opening
  if (isFormal || r.platform === "Tripadvisor") out.push(name ? `Dear ${name},` : "Dear guest,");
  const thanks = low
    ? pick([`Thank you for taking the time to tell us about your stay${name && !isFormal && r.platform !== "Tripadvisor" ? `, ${name}` : ""}.`, `Thank you for writing this${name && !isFormal && r.platform !== "Tripadvisor" ? `, ${name}` : ""}. I'm sorry your stay wasn't what you hoped for.`], v)
    : pick([`Thank you${name && !isFormal && r.platform !== "Tripadvisor" ? `, ${name}` : ""}.`, `Thank you so much for staying with us${name && !isFormal && r.platform !== "Tripadvisor" ? `, ${name}` : ""}.`, `What a lovely review${name && !isFormal && r.platform !== "Tripadvisor" ? `, ${name}` : ""}, thank you.`], v);
  out.push(thanks);

  // What they liked
  if (good.length) {
    const g = join(good.map((h) => h.label));
    const plural = good.length > 1 || /s$/.test(good[0].label);
    const hasHow = good.some((h) => h.label.startsWith("how "));
    const lines = [`We're so glad ${g} ${plural ? "were" : "was"} a highlight.`, `It means a lot that you enjoyed ${g}.`, `Thank you for the kind words about ${g}.`];
    out.push(pick(hasHow ? lines.slice(1) : lines, v + 1));
  } else if (!bad.length && !r.text.trim()) {
    out.push(pick([`A ${["", "one", "two", "three", "four", "five"][r.stars] || r.stars}-star review means a great deal to a small team like ours.`, `It's lovely to see you enjoyed your time at ${p.name}.`], v + 1));
  } else if (!bad.length) {
    out.push(pick([`We're so glad you enjoyed your time at ${p.name}.`, `It's lovely to hear the stay was everything you hoped for.`], v + 1));
  }

  // What fell short
  if (bad.length) {
    const b = join(bad.map((h) => h.label));
    out.push(low
      ? pick([`I'm sorry ${b} fell short. That isn't the stay we want for anyone.`, `You're right about ${b}, and I'm sorry. It isn't the standard we hold ourselves to.`], v + 2)
      : pick([`You're right about ${b}, and I'm sorry ${bad.length > 1 ? "they" : "it"} didn't match the rest of your stay.`, `Thank you for being honest about ${b}.`, `I'm sorry ${b} let you down.`], v + 2));
    const fix = fixSentence(r.fix || "");
    if (fix) out.push(fix);
    else {
      const teams = [...new Set(bad.map((h) => h.team).filter(Boolean))];
      out.push(teams.length ? `I've shared your note with our ${join(teams)} team${teams.length > 1 ? "s" : ""}.` : "I've shared your note with the whole team.");
    }
  } else if (r.fix?.trim()) {
    out.push(fixSentence(r.fix));
  }

  // Close
  if (low) {
    out.push(p.replyEmail ? `If you're open to it, please write to me at ${p.replyEmail} so I can hear more and make this right.` : "If you're open to it, please get in touch with me directly so I can hear more and make this right.");
  } else if (mid) {
    out.push(pick([`We hope you'll give us another chance${town ? ` in ${town}` : ""}.`, `We'd love the chance to welcome you back and show you a better stay.`], v + 3));
  } else {
    out.push(pick([`We'd love to welcome you back${town ? ` to ${town}` : ""}.`, `We hope to see you again soon.`, `Come back and see us${town ? ` in ${town}` : ""} soon.`], v + 3));
  }

  // Sign-off
  const role = p.signerRole || "General Manager";
  const sign = p.signer ? `${p.signer}, ${/^general manager$/i.test(role) ? "GM" : role}` : p.name;
  const body = out.join(" ").replace(/^(Dear [^,]+,) /, "$1\n");
  const text = `${body}\n${isFormal ? `Warm regards,\n${p.signer ? `${p.signer}, ${role}` : p.name}` : sign}`;
  return isFormal ? formal(text) : text;
}

/** How many different openings/closings we can rotate through. */
export const replyVariants = 6;
