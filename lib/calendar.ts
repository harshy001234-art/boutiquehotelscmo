export type Occasion = { name: string; date: Date; lead: number; idea: string; sendBy: Date; customId?: string };
/** A date the hotel added itself. date is YYYY-MM-DD; yearly repeats it every year. */
export type CustomOccasion = { id: string; name: string; date: string; lead: number; idea?: string; yearly?: boolean };

const nth = (y: number, m: number, wd: number, n: number) => { const d = new Date(y, m, 1); d.setDate(1 + ((wd - d.getDay() + 7) % 7) + 7 * (n - 1)); return d; };
const last = (y: number, m: number, wd: number) => { const d = new Date(y, m + 1, 0); d.setDate(d.getDate() - ((d.getDay() - wd + 7) % 7)); return d; };

function events(y: number): [string, Date, number, string][] {
  const tg = nth(y, 10, 4, 4);
  return [
    ["Valentine's Day", new Date(y, 1, 14), 28, "Couples packages, in-room extras"],
    ["Presidents' Day weekend", nth(y, 1, 1, 3), 28, "Long-weekend escape"],
    ["Spring getaway season", new Date(y, 2, 15), 30, "Spring break and early-season stays"],
    ["Mother's Day", nth(y, 4, 0, 2), 28, "Spa days, brunch, gift cards"],
    ["Memorial Day weekend", last(y, 4, 1), 35, "Summer kickoff"],
    ["Father's Day", nth(y, 5, 0, 3), 21, "Dinner, outdoor experiences"],
    ["Fourth of July", new Date(y, 6, 4), 35, "Holiday weekend stays"],
    ["Labor Day weekend", nth(y, 8, 1, 1), 35, "Last summer weekend"],
    ["Fall foliage and harvest season", new Date(y, 9, 1), 35, "Autumn getaways"],
    ["Thanksgiving", tg, 35, "Holiday dinner and family stays"],
    ["Black Friday and Cyber Monday", new Date(y, 10, tg.getDate() + 1), 7, "Gift card and package sale"],
    ["Holiday gift cards", new Date(y, 11, 10), 14, "Last-minute gifting"],
    ["Christmas and holiday stays", new Date(y, 11, 25), 42, "Festive stays and dining"],
    ["New Year's Eve", new Date(y, 11, 31), 42, "Celebration packages"],
  ];
}

/** Each occasion with its default "send this many days before" lead time. */
export const defaultLeads = (): { name: string; lead: number }[] => events(2026).map(([name, , lead]) => ({ name, lead }));

/** US marketing occasions in the next 12 months, with the date the email should go out.
 *  `leads` lets a hotel change how many days before each occasion to send. */
export function upcoming(from = new Date(), leads?: Record<string, number>, mine: CustomOccasion[] = [], hidden: string[] = []): Occasion[] {
  const today = new Date(from); today.setHours(0, 0, 0, 0);
  const end = new Date(today); end.setFullYear(end.getFullYear() + 1);
  const own = mine.flatMap((c) => {
    const [y, m, d] = c.date.split("-").map(Number);
    if (!y || !m || !d) return [];
    const years = c.yearly ? [today.getFullYear(), today.getFullYear() + 1] : [y];
    return years.map((yr) => ({ name: c.name, date: new Date(yr, m - 1, d), lead: c.lead, idea: c.idea || "Your own date", customId: c.id }));
  });
  return [...events(today.getFullYear()).map(([name, date, lead, idea]) => ({ name, date, lead, idea })), ...events(today.getFullYear() + 1).map(([name, date, lead, idea]) => ({ name, date, lead, idea })), ...own]
    .filter((o) => o.date >= today && o.date < end && ("customId" in o || !hidden.includes(o.name)))
    .sort((a, b) => +a.date - +b.date)
    .map(({ name, date, lead: dflt, idea, customId }: { name: string; date: Date; lead: number; idea: string; customId?: string }) => { const l = customId ? undefined : leads?.[name]; const lead = typeof l === "number" && l >= 0 ? l : dflt; const sendBy = new Date(date); sendBy.setDate(sendBy.getDate() - lead); return { name, date, lead, idea, sendBy, customId }; });
}

export const evergreen = ["Pre-arrival welcome", "Post-stay thank you and review request", "Win-back for lapsed guests", "Midweek or off-season escape", "New package or experience", "Gift cards"];

export const fmtDate = (d: Date, opts: Intl.DateTimeFormatOptions = { month: "short", day: "numeric" }) => d.toLocaleDateString("en-US", opts);
