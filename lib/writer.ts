import { realLoves } from "@/lib/loves";
import type { LetterContent } from "@/components/EmailLetter";

/**
 * Built-in email writer: a hand-written copy library for every occasion, filled in with the
 * hotel's own details, offer, audience and voice. No outside AI service is used.
 */
export type Brief = { hotel: { name: string; town: string; loves: string; signer?: string }; occasion: string; audience: string; offer: string; voice: string; event?: { when: string; venue: string } };

type Entry = { subjects: string[]; pre: string; eyebrow: string; headline: string; p1: string; p2: string; title: string; offer: string; items: [string, string][]; cta: string; ps: string };
type Lib = Record<string, Entry[]>;

const lib: Lib = {
  "Valentine's Day": [
    { subjects: ["Two of you, one quiet weekend", "A room for two in {town}", "Come away for Valentine's"], pre: "Valentine's at {hotel}, breakfast brought to your door", eyebrow: "Valentine's", headline: "Come away, just the two of you", p1: "February in {town} is short days and long dinners. We keep the lights low, the fire going and the {love} waiting for you.", p2: "Bring the person you'd like more time with. We'll take care of everything else.", title: "The Two of You", offer: "Breakfast in bed and a late checkout", items: [["2", "Nights"], ["Breakfast", "In bed"], ["Late", "Checkout"]], cta: "Book the weekend", ps: "Tell us if it's an anniversary. We have a few small surprises." },
    { subjects: ["Something better than flowers", "Valentine's, the slow way", "A weekend away for two"], pre: "A quiet room, a long dinner and no alarm", eyebrow: "For two", headline: "Better than flowers", p1: "The best Valentine's we've seen here are the quiet ones: a late breakfast, a walk through {town}, and an evening that doesn't end at nine.", p2: "We've kept a few of our favourite rooms for couples this February.", title: "Valentine's Weekend", offer: "A quiet room and a long dinner", items: [["2", "Nights"], ["Dinner", "For two"], ["Feb", "Weekends"]], cta: "Reserve a room", ps: "Rooms with the best views go first." },
  ],
  "Presidents' Day weekend": [
    { subjects: ["A long weekend is coming", "Three days off? Spend them here", "Presidents' Day in {town}"], pre: "The long weekend, the quiet way", eyebrow: "Long weekend", headline: "Three days, nowhere to be", p1: "Presidents' Day gives you a rare three-day weekend, and {town} is at its calmest in February.", p2: "Come for the {love}, stay for the extra night nobody else is taking.", title: "The Long Weekend", offer: "Stay through Monday", items: [["3", "Nights"], ["Monday", "Checkout"], ["Feb", "Weekend"]], cta: "Plan the weekend", ps: "Weekend rooms usually go two weeks out." },
  ],
  "Spring getaway season": [
    { subjects: ["The garden is waking up", "Spring is back in {town}", "First warm week of the year"], pre: "Spring weeknights at {hotel}", eyebrow: "Spring", headline: "Everything is green again", p1: "The first warm week has arrived in {town}. The windows are open, breakfast has moved outside, and the {love} is back at its best.", p2: "Spring weeknights are our quietest. If you've been waiting for a reason to come back, this is it.", title: "Spring Weeknights", offer: "Quiet spring weeknights", items: [["Sun–Thu", "Nights"], ["Mar–May", "Stays"], ["Direct", "Best rate"]], cta: "Find a spring night", ps: "The best rates are always on our own website." },
    { subjects: ["Spring break, the grown-up way", "Open windows and long mornings", "A spring weekend away"], pre: "Long mornings and open windows", eyebrow: "Spring escape", headline: "Spring, without the crowds", p1: "Spring in {town} smells like cut grass and coffee. The mornings are cool, the afternoons are warm and the {love} is open again.", p2: "Come before the summer rush and you'll have the place nearly to yourself.", title: "Spring Escape", offer: "Before the summer rush", items: [["2", "Nights"], ["Spring", "Stays"], ["Direct", "Best rate"]], cta: "Plan a spring stay", ps: "Weeknights are quieter and lovely." },
  ],
  "Mother's Day": [
    { subjects: ["For the person who deserves a rest", "Mother's Day, sorted", "A gift she'll actually use"], pre: "A stay, a gift card or both", eyebrow: "Mother's Day", headline: "Give her a weekend off", p1: "The best Mother's Day gifts are time and quiet. A night at {hotel} gives her both, along with the {love}.", p2: "Book a stay for her, come along, or send a gift card she can use any time this year.", title: "For Mom", offer: "A stay or a gift card", items: [["1", "Night"], ["Gift", "Cards"], ["Any", "Date"]], cta: "Give a stay", ps: "Gift cards arrive by email within minutes." },
  ],
  "Memorial Day weekend": [
    { subjects: ["Summer starts here", "The first long weekend of summer", "Memorial Day in {town}"], pre: "Kick off summer at {hotel}", eyebrow: "Memorial Day", headline: "The first weekend of summer", p1: "Memorial Day is when {town} wakes up for summer. The evenings get longer, and the {love} is at its best.", p2: "Start the season with us. The long weekend books fast, so we wanted you to hear first.", title: "Summer Kickoff", offer: "Stay the long weekend", items: [["3", "Nights"], ["Monday", "Checkout"], ["Late May", "Weekend"]], cta: "Book the weekend", ps: "Our last rooms for this weekend usually go mid-May." },
  ],
  "Father's Day": [
    { subjects: ["Something better than a tie", "Father's Day, done properly", "A weekend he'll talk about"], pre: "A good dinner and a slow morning", eyebrow: "Father's Day", headline: "Better than another tie", p1: "Most dads want the same thing: a good dinner, a slow morning, and nobody asking him to fix anything. {town} has all three.", p2: "Book a weekend for him, or a gift card he can use when it suits him.", title: "For Dad", offer: "A weekend or a gift card", items: [["1", "Night"], ["Gift", "Cards"], ["June", "Weekend"]], cta: "Plan his weekend", ps: "Gift cards are sent by email straight away." },
  ],
  "Fourth of July": [
    { subjects: ["Fourth of July, the quiet way", "Long evenings are back", "Summer's best weekend"], pre: "Long evenings and the {love}", eyebrow: "Summer", headline: "The evenings stay light until nine", p1: "Summer in {town} is slow mornings and late suppers outside. The {love} is open, and the evenings stay light until nine.", p2: "Spend the Fourth with us. It's the busiest weekend of the summer, so book early.", title: "Fourth of July", offer: "The holiday weekend", items: [["July 4", "Weekend"], ["Summer", "Evenings"], ["Direct", "Best rate"]], cta: "See summer dates", ps: "Weeknights around the Fourth are quieter, and lovely." },
  ],
  "Labor Day weekend": [
    { subjects: ["One last summer weekend", "Before summer ends", "Labor Day in {town}"], pre: "The last long weekend of summer", eyebrow: "Labor Day", headline: "One more summer weekend", p1: "The light is starting to change in {town}, but there's one more long weekend of summer left.", p2: "Spend it with us: long lunches, the {love}, and nowhere to be on Monday.", title: "Last Of Summer", offer: "Stay the long weekend", items: [["3", "Nights"], ["Monday", "Checkout"], ["Early Sep", "Weekend"]], cta: "Book the weekend", ps: "September weekdays are some of our quietest." },
  ],
  "Fall foliage and harvest season": [
    { subjects: ["The best weeks of fall are coming", "Our favourite weeks of the year", "When the leaves turn in {town}"], pre: "Fall weekends at {hotel}", eyebrow: "Fall", headline: "Our favourite weeks of the year", p1: "The air has turned in {town}. The light goes gold by four, the trails are quiet and the kitchen has moved on to slow-cooked everything.", p2: "Come for a weekend this fall. The {love} is at its best when the leaves turn.", title: "Fall Weekends", offer: "Two nights in peak season", items: [["2", "Nights"], ["Sep–Nov", "Weekends"], ["Direct", "Best rate"]], cta: "Plan a fall weekend", ps: "Peak colour usually lands mid-October. We'll tell you when it turns." },
    { subjects: ["Sweater weather has arrived", "Fall in {town}, at last", "A fall weekend away"], pre: "Cool mornings, warm rooms", eyebrow: "Harvest season", headline: "Cool mornings, warm rooms", p1: "Fall in {town} means cool mornings, warm afternoons and a fire in the evening. It's the season we wait for all year.", p2: "We'd love to have you back while the colour lasts.", title: "Harvest Season", offer: "A fall weekend away", items: [["2", "Nights"], ["Oct", "Peak colour"], ["Direct", "Best rate"]], cta: "See fall dates", ps: "Weekends in October go first." },
  ],
  Thanksgiving: [
    { subjects: ["A table for Thanksgiving", "Thanksgiving, without the dishes", "Spend the holiday with us"], pre: "Thanksgiving at {hotel}, no cooking required", eyebrow: "Thanksgiving", headline: "Thanksgiving, without the dishes", p1: "This year, let someone else cook. Thanksgiving in {town} is cold air, a warm house and the {love}.", p2: "Bring the family or come as two. Stay the long weekend and sleep in on Friday.", title: "Thanksgiving Weekend", offer: "Stay the long weekend", items: [["Thursday", "Arrive"], ["4", "Nights"], ["Sunday", "Checkout"]], cta: "Reserve for Thanksgiving", ps: "Tell us how many are coming and we'll plan around you." },
    { subjects: ["Thanksgiving weekend in {town}", "Give thanks, then sleep in", "The long weekend is almost here"], pre: "Four days, no cooking, no rush", eyebrow: "Thanksgiving", headline: "Four days, no rush", p1: "Thanksgiving weekend is the one time of year everyone slows down at once. {town} is quiet, the fire is lit and the {love} is waiting.", p2: "Come for the holiday, stay for the long weekend.", title: "The Long Weekend", offer: "Four quiet days", items: [["4", "Nights"], ["Late", "Checkout"], ["Nov", "Holiday"]], cta: "Book Thanksgiving", ps: "Holiday weekends fill early. Reply to hold a room." },
  ],
  "Black Friday and Cyber Monday": [
    { subjects: ["Our only sale of the year", "Black Friday at {hotel}", "Gift a stay this year"], pre: "Our best rate of the year, this weekend only", eyebrow: "Black Friday", headline: "Our one sale of the year", p1: "We don't do sales often. This weekend, we're opening our best rate of the year for stays and gift cards at {hotel}.", p2: "Book a stay for next year, or give one away. Gift cards make the easiest present on the list.", title: "This Weekend Only", offer: "Our best rate of the year", items: [["Fri–Mon", "Only"], ["Gift", "Cards"], ["2027", "Stays"]], cta: "See the offer", ps: "The offer ends Monday at midnight." },
  ],
  "Holiday gift cards": [
    { subjects: ["The easiest gift on your list", "A gift card, sent in minutes", "Still need a present?"], pre: "A stay at {hotel}, sent by email", eyebrow: "Gift cards", headline: "The gift that gets used", p1: "Still shopping? A stay at {hotel} is the gift people actually remember: the {love}, a slow morning and a night away.", p2: "Gift cards arrive by email in minutes and can be used any time next year.", title: "Holiday Gift Cards", offer: "A night away, sent by email", items: [["Email", "Delivery"], ["Any", "Date"], ["12", "Months"]], cta: "Buy a gift card", ps: "You can print it or forward the email." },
  ],
  "Christmas and holiday stays": [
    { subjects: ["A fire, a quiet room and a table for you", "December slows down here", "Holidays in {town}"], pre: "December at {hotel}", eyebrow: "December", headline: "December slows down here", p1: "The fire is lit by four, and {town} has its lights up. It is the quietest month of the year at {hotel}, and secretly our favourite.", p2: "If you have been thinking about coming back, this is the time. We would love to set a table for you.", title: "The December Stay", offer: "A quiet stay before the holidays", items: [["3", "Nights"], ["Dec 1–23", "Stays"], ["Direct", "Best rate"]], cta: "Reserve direct", ps: "Rooms with a fireplace go first. Ask for one when you book." },
    { subjects: ["Christmas, away from it all", "Spend the holidays with us", "A holiday stay in {town}"], pre: "Christmas at {hotel}", eyebrow: "Christmas", headline: "Christmas, away from it all", p1: "No hosting, no dishes, no traffic. Spend Christmas in {town} with the {love}, a warm room and a long dinner.", p2: "Come for Christmas Eve, or stay through to the new year.", title: "Holiday Stays", offer: "Christmas without the hosting", items: [["Dec 24", "Arrive"], ["Dinner", "Christmas Eve"], ["Late", "Checkout"]], cta: "Plan Christmas", ps: "Holiday rooms always go before December." },
  ],
  "New Year's Eve": [
    { subjects: ["One last night of the year, together", "Ring in the new year with us", "New Year's Eve in {town}"], pre: "New Year's Eve dinner and a room upstairs", eyebrow: "New Year's Eve", headline: "Ring in the new year with us", p1: "We're closing out the year with a long dinner, a little music and a toast at midnight. Then it's just a few stairs up to bed.", p2: "There are only so many rooms, and they always go before Christmas.", title: "New Year's Eve", offer: "Dinner, a midnight toast and a late breakfast", items: [["Dec 31", "Arrive"], ["Midnight", "Toast"], ["Noon", "Checkout"]], cta: "Reserve a room", ps: "Dress is whatever makes you feel festive." },
  ],
  "Pre-arrival welcome": [
    { subjects: ["We're getting your room ready", "See you soon at {hotel}", "A few things before you arrive"], pre: "A few things to know before you arrive", eyebrow: "Before you arrive", headline: "We're looking forward to having you", p1: "Your room at {hotel} is nearly ready. Check-in is from three, and if you arrive early we'll keep your bags and point you to lunch.", p2: "Reply to this email with anything that would make the stay better: a dinner booking, an allergy, a birthday. We read every one.", title: "For Your Stay", offer: "A few things we can arrange", items: [["Dinner", "Booked"], ["Early", "Check-in"], ["Local", "Guide"]], cta: "Add to your stay", ps: "Reply with your arrival time and we'll be ready." },
  ],
  "Post-stay thank you and review request": [
    { subjects: ["Thank you for staying with us", "It was lovely having you", "How was your stay?"], pre: "A quick thank you, and one small favour", eyebrow: "Thank you", headline: "It was lovely having you", p1: "Thank you for staying at {hotel}. We hope {town} treated you well and the {love} was everything you hoped.", p2: "If you have a minute, a short review helps other guests find us. And if anything wasn't right, reply and tell us. We read every one.", title: "Come Back Soon", offer: "Book direct next time", items: [["Direct", "Best rate"], ["Your", "Room"], ["Any", "Season"]], cta: "Leave a review", ps: "Next time, book with us directly for our best rate." },
  ],
  "Win-back for lapsed guests": [
    { subjects: ["It's been a while", "We'd love to see you again", "Remember {town}?"], pre: "A lot has changed at {hotel}, and a lot hasn't", eyebrow: "We miss you", headline: "It's been a while", p1: "It's been a while since you stayed at {hotel}. The {love} is still here, and {town} is just as you left it.", p2: "We'd love to have you back. Book directly and we'll make sure it feels like a return, not a first visit.", title: "Welcome Back", offer: "Come back this season", items: [["Your", "Room"], ["Direct", "Best rate"], ["Any", "Season"]], cta: "Plan a return", ps: "Reply and tell us which room you had. We'll try to get it again." },
  ],
  "Midweek or off-season escape": [
    { subjects: ["The quiet week is the best week", "Midweek at {hotel}", "Escape on a Tuesday"], pre: "Midweek stays, when {town} is at its quietest", eyebrow: "Midweek", headline: "The best week is the quiet one", p1: "Weekends are lovely, but midweek is when {town} is really ours. The {love} is quiet, and there's no wait for a table.", p2: "If your week is flexible, come Sunday to Thursday.", title: "Midweek Escape", offer: "Quiet weeknights", items: [["Sun–Thu", "Nights"], ["2", "Nights"], ["Direct", "Best rate"]], cta: "Find a weeknight", ps: "Weeknights rarely sell out. Ask us for the room with the view." },
  ],
  "New package or experience": [
    { subjects: ["Something new at {hotel}", "We've been working on something", "A new way to stay with us"], pre: "Something new, just for our guests", eyebrow: "New", headline: "Something new at {hotel}", p1: "We spent the quiet months working on something new, and we wanted our past guests to hear about it first.", p2: "It's built around what you told us you loved most: the {love}, and time to enjoy it.", title: "New This Season", offer: "Our newest stay", items: [["New", "Package"], ["2", "Nights"], ["Direct", "Book"]], cta: "See what's new", ps: "Past guests get first pick of dates." },
  ],
  "Gift cards": [
    { subjects: ["Give someone a night away", "The gift people remember", "A stay at {hotel}, as a gift"], pre: "Gift cards for {hotel}, sent by email", eyebrow: "Gift cards", headline: "Give someone a night away", p1: "A night at {hotel} is a gift that gets used: the {love}, a slow morning and somewhere to be that isn't home.", p2: "Gift cards arrive by email within minutes and can be used any time in the next year.", title: "Gift Cards", offer: "A stay, sent by email", items: [["Email", "Delivery"], ["Any", "Date"], ["12", "Months"]], cta: "Buy a gift card", ps: "Perfect for birthdays and thank-yous." },
  ],
};

/** Copy for a hotel's own occasions (an anniversary, a local festival, a wine harvest…). {occ} is its name. */
const custom: Entry[] = [
  { subjects: ["{occ} at {hotel}", "Join us for {occ}", "{occ} is coming to {town}"], pre: "{occ} at {hotel}, and a room waiting for you", eyebrow: "{occ}", headline: "Come for {occ}", p1: "{occ} is one of our favourite times of year in {town}, and we'd love for you to be here for it.", p2: "Stay a night or two, enjoy the {love}, and let us take care of the rest.", title: "{occ}", offer: "Stay with us for {occ}", items: [["2", "Nights"], ["Direct", "Best rate"], ["Book", "Early"]], cta: "Book your stay", ps: "Rooms around {occ} go first, so don't wait too long." },
  { subjects: ["Save the date: {occ}", "You're invited: {occ}", "A reason to come back: {occ}"], pre: "Something special at {hotel}", eyebrow: "Save the date", headline: "{occ}, with us", p1: "We're marking {occ} here in {town}, and we wanted you to hear first.", p2: "It's a good excuse to come back for the {love} and a slower weekend.", title: "{occ}", offer: "A stay for {occ}", items: [["Limited", "Rooms"], ["Direct", "Best rate"], ["Past", "Guests first"]], cta: "Reserve a room", ps: "Reply to this email if you have any questions. We read every one." },
  { subjects: ["Your invitation for {occ}", "{occ}: plan your stay", "Make a weekend of {occ}"], pre: "Make a weekend of it at {hotel}", eyebrow: "{occ}", headline: "Make a weekend of it", p1: "{occ} brings {town} to life, and the best way to enjoy it is to stay close by.", p2: "We'll have the {love} ready and a room with your name on it.", title: "{occ} Weekend", offer: "Stay the weekend", items: [["2", "Nights"], ["Late", "Checkout"], ["Direct", "Book"]], cta: "Plan the weekend", ps: "Weekend rooms book quickly around {occ}." },
];

/** Copy for an event near the hotel (a game, a concert, a show). {occ} is the event, {when} its date, {venue} where it is. */
const eventCopy: Entry[] = [
  { subjects: ["Going to {occ}? Stay with us", "{occ} on {when}: your room is close by", "A room near {venue} for {occ}"], pre: "{occ} is on {when}, and we're close to {venue}", eyebrow: "{when} · {venue}", headline: "Make a night of {occ}", p1: "{occ} is at {venue} on {when}, and {hotel} is the easy place to stay before and after.", p2: "Skip the late drive home: stay the night, enjoy the {love}, and take your time in the morning.", title: "{occ}", offer: "Stay the night of {occ}", items: [["1+", "Nights"], ["Close", "To the venue"], ["Direct", "Best rate"]], cta: "Book your room", ps: "Rooms near {venue} go fast around {occ}, so book early." },
  { subjects: ["Your stay for {occ}", "{occ} weekend at {hotel}", "Tickets for {occ}? Here's your room"], pre: "The best way to do {occ} is to stay close", eyebrow: "{occ}", headline: "Your room for {occ}", p1: "If you're heading to {occ} at {venue} on {when}, we'd love to have you stay with us.", p2: "We'll have the {love} ready, and you can walk in without a long trip home afterwards.", title: "{occ} Stay", offer: "A room for {occ}", items: [["Late", "Checkout"], ["Close", "To the venue"], ["Direct", "Book"]], cta: "Reserve a room", ps: "Reply to this email and we'll help plan your evening." },
  { subjects: ["{when}: {occ}, and a room nearby", "Turn {occ} into a weekend", "Stay close to {venue}"], pre: "Turn {occ} into a weekend at {hotel}", eyebrow: "{when}", headline: "Turn it into a weekend", p1: "{occ} brings a lot of people to {town} on {when}. Stay with us and make more of the trip.", p2: "Come a day early or stay a day after, enjoy the {love}, and let us look after the rest.", title: "{occ} Weekend", offer: "Stay the weekend", items: [["2", "Nights"], ["Close", "To {venue}"], ["Direct", "Best rate"]], cta: "Plan the weekend", ps: "Weekend rooms around {occ} book quickly." },
];

const audienceLine: Record<string, string> = {
  "VIP and repeat guests": "You've stayed with us more than once, so you're hearing about this first.",
  "Guests who booked via OTAs": "Next time, book with us directly: it's always our best rate, and we can hold the room you liked.",
  "Lapsed guests (12+ months)": "It's been a while, and we'd love to see you back.",
};

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const formal = (s: string) => s.replace(/\bwe'll\b/gi, (m) => (m[0] === "W" ? "We will" : "we will")).replace(/\bwe're\b/gi, (m) => (m[0] === "W" ? "We are" : "we are")).replace(/\bwe'd\b/gi, (m) => (m[0] === "W" ? "We would" : "we would")).replace(/\bit's\b/gi, (m) => (m[0] === "I" ? "It is" : "it is")).replace(/\byou've\b/gi, (m) => (m[0] === "Y" ? "You have" : "you have")).replace(/\byou'd\b/gi, (m) => (m[0] === "Y" ? "You would" : "you would")).replace(/\bdon't\b/gi, "do not").replace(/\bthere's\b/gi, "there is").replace(/\bwasn't\b/gi, "was not");

/** Turn a free-text offer like "Stay 3 nights, 20% off, dinner on us" into three short details. */
export function offerItems(offer: string, fallback: [string, string][]): [string, string][] {
  const o = offer.toLowerCase(), out: [string, string][] = [];
  const n = o.match(/(\d+)\s*nights?/); if (n) out.push([n[1], Number(n[1]) === 1 ? "Night" : "Nights"]);
  const pc = o.match(/(\d+)\s*%/); if (pc) out.push([`${pc[1]}%`, "Off"]);
  const usd = o.match(/\$\s?(\d+)/); if (usd) out.push([`$${usd[1]}`, o.includes("credit") ? "Credit" : "Value"]);
  const perk = o.match(/\b(dinner|breakfast|brunch|spa|massage|wine|champagne|parking|upgrade|picnic|cocktails?)\b/);
  if (perk) out.push([cap(perk[1]), /on us|free|complimentary|included/.test(o) ? "On us" : "Included"]);
  if (/late check-?out/.test(o)) out.push(["Late", "Checkout"]);
  if (/early check-?in/.test(o)) out.push(["Early", "Check-in"]);
  for (const f of fallback) { if (out.length >= 3) break; if (!out.some((x) => x[1] === f[1])) out.push(f); }
  return out.slice(0, 3);
}

export const variantCount = (occasion: string, event?: boolean) => (event ? eventCopy : lib[occasion] ?? custom).length;

export function writeEmail(b: Brief, variant = 0): { subjects: string[]; content: LetterContent } {
  const list = b.event ? eventCopy : lib[b.occasion] ?? custom;
  const e = list[variant % list.length];
  const loves = realLoves(b.hotel.loves).split(/[,;\n]/).map((s) => s.trim()).filter(Boolean);
  const town = cap((b.hotel.town || "town").split(",")[0].trim());
  // Without the hotel's own words we say nothing specific: "a quiet room" fits every sentence and makes no claim.
  const mine = loves[variant % Math.max(loves.length, 1)]?.replace(/^(the|a|an|our)\s+/i, "").replace(/^./, (c) => c.toLowerCase());
  const love = mine ?? "a quiet room";
  const fill = (s: string) => s.replace(/\{occ\}/g, b.occasion.trim()).replace(/\{hotel\}/g, b.hotel.name || "our hotel").replace(/\{town\}/g, town).replace(/\b([Tt])he \{love\}/g, (_m, t) => (mine ? `${t}he ${mine}` : t === "T" ? "A quiet room" : "a quiet room")).replace(/\{love\}/g, love).replace(/\{when\}/g, b.event?.when || "").replace(/\{venue\}/g, b.event?.venue || "the venue");
  const tone = (s: string) => (b.voice === "Refined and formal" ? formal(fill(s)) : fill(s));
  const offer = b.offer.trim();
  const extra = audienceLine[b.audience];
  const content: LetterContent = {
    subject: tone(e.subjects[0]),
    preheader: tone(offer ? `${cap(offer)}. ${e.pre}` : e.pre).slice(0, 110),
    eyebrow: fill(e.eyebrow),
    headline: tone(e.headline),
    paragraphs: [tone(e.p1), tone(extra ? `${e.p2} ${extra}` : e.p2)],
    offerTitle: fill(e.title),
    offerHeadline: offer ? cap(offer.replace(/\.$/, "")) : tone(e.offer),
    offerItems: ((its) => (offer ? offerItems(offer, its) : its))(e.items.map(([x, y]) => [fill(x), fill(y)] as [string, string])),
    cta: e.cta,
    ps: tone(e.ps),
  };
  return { subjects: e.subjects.map(tone), content };
}
