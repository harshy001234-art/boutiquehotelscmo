import type { HotelBrand, LetterContent } from "@/components/EmailLetter";
import type { Sample, SceneId, Template } from "./templates";

/** Fictional sample hotels used only for previews. */
export const sampleBrands: Record<SceneId, HotelBrand> = {
  vineyard: { name: "The Willow House", town: "Healdsburg, California", address: "100 Example Lane, Healdsburg, CA", signer: "Maya", signerRole: "General Manager", color: "#5b1a2b" },
  coast: { name: "Harbor & Pine", town: "Kennebunkport, Maine", address: "12 Example Wharf, Kennebunkport, ME", signer: "Eli", signerRole: "Innkeeper", color: "#1f3a5f" },
  mountain: { name: "The Larkspur Lodge", town: "Stowe, Vermont", address: "48 Example Road, Stowe, VT", signer: "Hannah", signerRole: "Owner", color: "#2e5a43" },
  city: { name: "The Bellwether", town: "Charleston, South Carolina", address: "7 Example Street, Charleston, SC", signer: "James", signerRole: "General Manager", color: "#1b2a4a" },
  desert: { name: "Casa Alma", town: "Santa Fe, New Mexico", address: "300 Example Trail, Santa Fe, NM", signer: "Lucia", signerRole: "Owner", color: "#9b4423" },
  lake: { name: "Salt Meadow Inn", town: "Lake Placid, New York", address: "21 Example Shore, Lake Placid, NY", signer: "Ruth", signerRole: "Innkeeper", color: "#24406b" },
};

const short = (town: string) => town.split(",")[0];

export function sampleContent(kind: Sample, b: HotelBrand): LetterContent {
  const t = short(b.town);
  switch (kind) {
    case "holiday":
      return { subject: "A fire, a quiet room and a table for you", preheader: "Three nights in December, dinner on us", eyebrow: "December", headline: "December slows down here", paragraphs: [`The leaves are long gone, the fire is lit by four, and ${t} has its lights up. It is the quietest month of the year at ${b.name}, and secretly our favourite.`, "If you have been thinking about coming back, this is the time. We would love to set a table for you."], offerTitle: "The December Stay", offerHeadline: "Three nights, and your first dinner is on us", offerItems: [["3", "Nights"], ["Dinner", "On us"], ["Dec 1–23", "Stays"]], cta: "Reserve direct", ps: "Rooms with a fireplace go first. Ask for one when you book." };
    case "valentine":
      return { subject: "Two of you, one quiet weekend", preheader: "Valentine's weekend, breakfast in bed included", eyebrow: "Valentine's", headline: "Come away, just the two of you", paragraphs: [`February in ${t} is all short days and long dinners. We keep the lights low, the fires going and the breakfast coming to your door.`, "Bring the person you'd like to hear more from. We'll take care of the rest."], offerTitle: "The Two of You", offerHeadline: "Breakfast in bed and a late checkout", offerItems: [["2", "Nights"], ["Breakfast", "In bed"], ["Feb 13–16", "Weekend"]], cta: "Book the weekend", ps: "Tell us if it's an anniversary. We have a few small surprises." };
    case "summer":
      return { subject: "Long evenings are back", preheader: "Book three summer nights, the fourth is ours", eyebrow: "Summer", headline: "The evenings stay light until nine", paragraphs: [`Summer in ${t} is slow mornings and late suppers outside. The water is warm enough, the bikes are tuned and the porch chairs face west.`, "Book three nights with us directly and the fourth one is on the house."], offerTitle: "Stay Four, Pay Three", offerHeadline: "A fourth summer night, on us", offerItems: [["4", "Nights"], ["1", "Free"], ["Jun–Aug", "Stays"]], cta: "See summer dates", ps: "Weekends in July fill first. Weeknights are quieter, and lovely." };
    case "fall":
      return { subject: "The best weeks of fall are coming", preheader: "Harvest weekends, with a picnic packed for you", eyebrow: "Fall", headline: "Our favourite weeks of the year", paragraphs: [`The air has turned in ${t}. The light goes gold by four, the trails are quiet and the kitchen has moved on to slow-cooked everything.`, "Stay a weekend with us this fall and we'll pack a picnic for your first afternoon."], offerTitle: "Harvest Weekends", offerHeadline: "Two nights and a picnic for the road", offerItems: [["2", "Nights"], ["Picnic", "Packed"], ["Sep–Nov", "Weekends"]], cta: "Plan a fall weekend", ps: "Peak colour usually lands mid-October. We'll tell you when it turns." };
    case "spring":
      return { subject: "The garden is waking up", preheader: "Spring weeknights, 20% off when you book direct", eyebrow: "Spring", headline: "Everything is green again", paragraphs: [`The first warm week has arrived in ${t}. The garden is coming back, the windows are open and breakfast has moved outside.`, "Spring weeknights are our quietest. Book directly and we'll take a fifth off the room."], offerTitle: "Spring Weeknights", offerHeadline: "20% off Sunday to Thursday", offerItems: [["20%", "Off"], ["Sun–Thu", "Nights"], ["Mar–May", "Stays"]], cta: "Find a spring night", ps: "The offer is only on our own website, not the booking sites." };
    case "welcome":
      return { subject: "We're getting your room ready", preheader: "A few things to know before you arrive", eyebrow: "Before you arrive", headline: "We're looking forward to having you", paragraphs: [`Your room at ${b.name} is nearly ready. Check-in is from three, and if you arrive early we'll keep your bags and point you to lunch.`, `Reply to this email with anything that would make the stay better: a dinner booking, an allergy, a birthday. We read every one.`], offerTitle: "For Your Stay", offerHeadline: "A few things we can arrange", offerItems: [["Dinner", "Booked"], ["Early", "Check-in"], ["Local", "Guide"]], cta: "Add to your stay", ps: "Parking is free and right behind the house." };
    case "newsletter":
      return { subject: `What's new at ${b.name} this season`, preheader: "A new menu, two new rooms and a date for your calendar", eyebrow: "Season notes", headline: "A few things worth knowing", paragraphs: [`We spent the quiet months on the house. Two rooms on the garden side have been redone, and the kitchen has a new menu built around what grows near ${t}.`, "We're also starting Sunday suppers, one long table for guests and neighbours. The first one is next month."], offerTitle: "Coming Up", offerHeadline: "Sunday suppers start next month", offerItems: [["2", "New rooms"], ["New", "Menu"], ["Sundays", "Suppers"]], cta: "See what's new", ps: "Guests who stayed last year get first pick of the new rooms." };
    case "newyear":
      return { subject: "One last night of the year, together", preheader: "New Year's Eve dinner and a room upstairs", eyebrow: "New Year's Eve", headline: "Ring in the new year with us", paragraphs: [`We're closing out the year with a long dinner, a little music and a toast at midnight. Then it's just a few stairs up to bed.`, "There are only so many rooms, and they always go before Christmas."], offerTitle: "New Year's Eve", offerHeadline: "Dinner, a midnight toast and a late breakfast", offerItems: [["Dec 31", "Arrive"], ["Dinner", "At eight"], ["Noon", "Checkout"]], cta: "Reserve a room", ps: "Dress is whatever makes you feel festive." };
  }
}

export function sampleFor(t: Template, brand?: HotelBrand) {
  const b = brand ?? sampleBrands[t.scene];
  return { brand: b, content: sampleContent(t.sample, b) };
}
