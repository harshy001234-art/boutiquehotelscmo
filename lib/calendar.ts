export type Occasion = { name: string; date: Date; lead: number; idea: string; sendBy: Date; customId?: string };
/** A date the hotel added itself. date is YYYY-MM-DD; yearly repeats it every year. */
export type CustomOccasion = { id: string; name: string; date: string; lead: number; idea?: string; yearly?: boolean };

const nth = (y: number, m: number, wd: number, n: number) => { const d = new Date(y, m, 1); d.setDate(1 + ((wd - d.getDay() + 7) % 7) + 7 * (n - 1)); return d; };
const last = (y: number, m: number, wd: number) => { const d = new Date(y, m + 1, 0); d.setDate(d.getDate() - ((d.getDay() - wd + 7) % 7)); return d; };

/** Easter Sunday (Gregorian), for Easter weekend and the UK's Mothering Sunday. */
function easter(y: number) {
  const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
  return new Date(y, Math.floor((h + l - 7 * m + 114) / 31) - 1, ((h + l - 7 * m + 114) % 31) + 1);
}
const shift = (d: Date, days: number) => { const x = new Date(d); x.setDate(x.getDate() + days); return x; };
/** Festivals that follow the Hindu lunar calendar (main day, as published for India). */
const LUNAR: Record<string, Record<number, [number, number]>> = {
  Holi: { 2026: [2, 4], 2027: [2, 22], 2028: [2, 11] },
  Diwali: { 2026: [10, 8], 2027: [9, 29], 2028: [9, 17], 2029: [10, 5] },
};
const lunar = (name: string, y: number) => { const md = LUNAR[name][y]; return md ? new Date(y, md[0], md[1]) : null; };

type Row = [string, Date, number, string];

/** Which holiday calendar a hotel gets, from its country code. */
export type CalendarRegion = "US" | "CA" | "GB" | "IE" | "AU" | "NZ" | "IN" | "INTL";
export const regionFor = (country?: string | null): CalendarRegion => {
  const c = (country || "").toUpperCase();
  if (c === "UK") return "GB";
  return (["US", "CA", "GB", "IE", "AU", "NZ", "IN"] as const).find((x) => x === c) || (c ? "INTL" : "US");
};
/** A best guess from the device's time zone, used only until the hotel's own country is known. */
export const regionFromTimeZone = (): CalendarRegion | null => {
  let tz = "";
  try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone || ""; } catch { return null; }
  if (/^Asia\/(Kolkata|Calcutta)$/.test(tz)) return "IN";
  if (tz === "Europe/London" || tz === "Europe/Belfast") return "GB";
  if (tz === "Europe/Dublin") return "IE";
  if (tz.startsWith("Australia/")) return "AU";
  if (tz === "Pacific/Auckland" || tz === "Pacific/Chatham") return "NZ";
  if (/^America\/(Toronto|Vancouver|Edmonton|Winnipeg|Halifax|St_Johns|Regina|Moncton|Whitehorse|Yellowknife|Iqaluit)$/.test(tz)) return "CA";
  if (/^(America\/(New_York|Chicago|Denver|Los_Angeles|Phoenix|Anchorage|Boise|Detroit|Indiana\/.*|Kentucky\/.*|North_Dakota\/.*|Menominee|Juneau|Sitka|Nome|Adak)|Pacific\/Honolulu)$/.test(tz)) return "US";
  return tz ? "INTL" : null;
};

const GIFT = (y: number): Row => ["Holiday gift cards", new Date(y, 11, 10), 14, "Last-minute gifting"];
const XMAS = (y: number): Row => ["Christmas and holiday stays", new Date(y, 11, 25), 42, "Festive stays and dining"];
const NYE = (y: number): Row => ["New Year's Eve", new Date(y, 11, 31), 42, "Celebration packages"];
const VAL = (y: number): Row => ["Valentine's Day", new Date(y, 1, 14), 28, "Couples packages, in-room extras"];
const EASTER = (y: number): Row => ["Easter weekend", shift(easter(y), -2), 35, "Long-weekend family stays"];
const BLACKFRI = (y: number): Row => { const tg = nth(y, 10, 4, 4); return ["Black Friday and Cyber Monday", new Date(y, 10, tg.getDate() + 1), 7, "Gift card and package sale"]; };

function events(y: number, region: CalendarRegion = "US"): Row[] {
  const tg = nth(y, 10, 4, 4);
  switch (region) {
    case "CA": return [
      VAL(y), ["Family Day long weekend", nth(y, 1, 1, 3), 28, "Winter family escape"], EASTER(y),
      ["Mother's Day", nth(y, 4, 0, 2), 28, "Spa days, brunch, gift cards"], ["Victoria Day long weekend", shift(new Date(y, 4, 25), -((new Date(y, 4, 25).getDay() + 6) % 7 || 7)), 35, "Summer kickoff"],
      ["Father's Day", nth(y, 5, 0, 3), 21, "Dinner, outdoor experiences"], ["Canada Day", new Date(y, 6, 1), 35, "Holiday weekend stays"],
      ["August long weekend", nth(y, 7, 1, 1), 35, "Midsummer getaway"], ["Labour Day weekend", nth(y, 8, 1, 1), 35, "Last summer weekend"],
      ["Thanksgiving", nth(y, 9, 1, 2), 35, "Fall colours and family dinners"], BLACKFRI(y), GIFT(y), XMAS(y), NYE(y)];
    case "GB": case "IE": return [
      VAL(y), ...(region === "IE" ? [["St Patrick's Day", new Date(y, 2, 17), 28, "Festival weekend stays"] as Row] : []),
      ["Mother's Day", shift(easter(y), -21), 28, "Afternoon tea, spa days, gift cards"], EASTER(y),
      region === "GB" ? ["Early May bank holiday", nth(y, 4, 1, 1), 28, "Spring long weekend"] : ["May bank holiday", nth(y, 4, 1, 1), 28, "Spring long weekend"],
      ...(region === "GB" ? [["Spring bank holiday", last(y, 4, 1), 35, "Half-term family breaks"] as Row] : [["June bank holiday", nth(y, 5, 1, 1), 35, "Early summer break"] as Row]),
      ["Father's Day", nth(y, 5, 0, 3), 21, "Dinner, outdoor experiences"], ["Summer holidays", new Date(y, 6, 20), 42, "Family stays and staycations"],
      region === "GB" ? ["August bank holiday", last(y, 7, 1), 35, "Last summer long weekend"] : ["August bank holiday", nth(y, 7, 1, 1), 35, "Midsummer long weekend"],
      ["Autumn half-term", new Date(y, 9, 24), 35, "Autumn getaways"], BLACKFRI(y), GIFT(y), XMAS(y), NYE(y)];
    case "AU": case "NZ": return [
      region === "AU" ? ["Australia Day long weekend", new Date(y, 0, 26), 28, "Summer long weekend"] : ["Waitangi Day", new Date(y, 1, 6), 28, "Summer long weekend"],
      VAL(y), EASTER(y), ["Mother's Day", nth(y, 4, 0, 2), 28, "Spa days, brunch, gift cards"], ["Winter school holidays", new Date(y, 6, 1), 35, "Fireside winter escapes"],
      ["Father's Day", nth(y, 8, 0, 1), 21, "Dinner, outdoor experiences"], ["Spring getaway season", new Date(y, 9, 1), 30, "Spring stays and long weekends"],
      BLACKFRI(y), GIFT(y), XMAS(y), NYE(y)];
    case "IN": return [
      ["Republic Day long weekend", new Date(y, 0, 26), 28, "Winter long weekend"], VAL(y),
      ...([["Holi", lunar("Holi", y), 28, "Festival weekend stays"]].filter((r) => r[1]) as Row[]),
      ["Summer holidays", new Date(y, 4, 1), 42, "Family stays in the hills and by the sea"], ["Mother's Day", nth(y, 4, 0, 2), 21, "Spa days, brunch, gift cards"],
      ["Independence Day long weekend", new Date(y, 7, 15), 28, "Monsoon getaways"],
      ...([["Diwali", lunar("Diwali", y), 35, "Festive stays, gifting and family dinners"]].filter((r) => r[1]) as Row[]),
      GIFT(y), XMAS(y), NYE(y)];
    case "INTL": return [
      VAL(y), EASTER(y), ["Mother's Day", nth(y, 4, 0, 2), 28, "Spa days, brunch, gift cards"], ["Father's Day", nth(y, 5, 0, 3), 21, "Dinner, outdoor experiences"],
      ["Summer holidays", new Date(y, 5, 21), 42, "Summer stays and family breaks"], ["Autumn getaways", new Date(y, 9, 1), 35, "Shoulder-season escapes"],
      BLACKFRI(y), GIFT(y), XMAS(y), NYE(y)];
    default: return [
      VAL(y),
      ["Presidents' Day weekend", nth(y, 1, 1, 3), 28, "Long-weekend escape"],
      ["Spring getaway season", new Date(y, 2, 15), 30, "Spring break and early-season stays"],
      ["Mother's Day", nth(y, 4, 0, 2), 28, "Spa days, brunch, gift cards"],
      ["Memorial Day weekend", last(y, 4, 1), 35, "Summer kickoff"],
      ["Father's Day", nth(y, 5, 0, 3), 21, "Dinner, outdoor experiences"],
      ["Fourth of July", new Date(y, 6, 4), 35, "Holiday weekend stays"],
      ["Labor Day weekend", nth(y, 8, 1, 1), 35, "Last summer weekend"],
      ["Fall foliage and harvest season", new Date(y, 9, 1), 35, "Autumn getaways"],
      ["Thanksgiving", tg, 35, "Holiday dinner and family stays"],
      BLACKFRI(y), GIFT(y), XMAS(y), NYE(y),
    ];
  }
}

/** Each occasion with its default "send this many days before" lead time. */
export const defaultLeads = (region: CalendarRegion = "US"): { name: string; lead: number }[] => events(2026, region).map(([name, , lead]) => ({ name, lead }));

/** Marketing occasions in the next 12 months for the hotel's country, with the date the email should go out.
 *  `leads` lets a hotel change how many days before each occasion to send. */
export function upcoming(from = new Date(), leads?: Record<string, number>, mine: CustomOccasion[] = [], hidden: string[] = [], region: CalendarRegion = "US"): Occasion[] {
  const today = new Date(from); today.setHours(0, 0, 0, 0);
  const end = new Date(today); end.setFullYear(end.getFullYear() + 1);
  const own = mine.flatMap((c) => {
    const [y, m, d] = c.date.split("-").map(Number);
    if (!y || !m || !d) return [];
    const years = c.yearly ? [today.getFullYear(), today.getFullYear() + 1] : [y];
    return years.map((yr) => ({ name: c.name, date: new Date(yr, m - 1, d), lead: c.lead, idea: c.idea || "Your own date", customId: c.id }));
  });
  return [...events(today.getFullYear(), region).map(([name, date, lead, idea]) => ({ name, date, lead, idea })), ...events(today.getFullYear() + 1, region).map(([name, date, lead, idea]) => ({ name, date, lead, idea })), ...own]
    .filter((o) => o.date >= today && o.date < end && ("customId" in o || !hidden.includes(o.name)))
    .sort((a, b) => +a.date - +b.date)
    .map(({ name, date, lead: dflt, idea, customId }: { name: string; date: Date; lead: number; idea: string; customId?: string }) => { const l = customId ? undefined : leads?.[name]; const lead = typeof l === "number" && l >= 0 ? l : dflt; const sendBy = new Date(date); sendBy.setDate(sendBy.getDate() - lead); return { name, date, lead, idea, sendBy, customId }; });
}

export const evergreen = ["Pre-arrival welcome", "Post-stay thank you and review request", "Win-back for lapsed guests", "Midweek or off-season escape", "New package or experience", "Gift cards"];

export const fmtDate = (d: Date, opts: Intl.DateTimeFormatOptions = { month: "short", day: "numeric" }) => d.toLocaleDateString("en-US", opts);
