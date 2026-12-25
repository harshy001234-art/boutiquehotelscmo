import type { StudioEvent } from "./setupStatus";

const imp = "https://impconcerts.com/contact-us/";
const dc = new Map<string,[string,string]>([
  ["dar constitution hall",["chall@dar.org","https://washington.org/find-dc-listings/dar-constitution-hall"]],
  ["constitution hall",["chall@dar.org","https://washington.org/find-dc-listings/dar-constitution-hall"]],
  ["national theatre",["info@broadwayatthenational.com","https://www.broadwayatthenational.com/contact-us/"]],
  ["anthem",["info@theanthemdc.com",imp]],
  ["930 club",["human@930.com",imp]],
  ["lincoln theatre",["info@thelincolndc.com",imp]],
  ["atlantis",["info@theatlantis.com",imp]],
  ["arena stage",["info@arenastage.org","https://www.arenastage.org/tickets/discounts/"]],
]);

export function venueContact(e:StudioEvent) {
  if (e.country !== "US" || !/^washington(?:,? d\.?c\.?)?$/i.test(e.city.trim())) return;
  const key = e.venue.toLowerCase().replace(/^the /,"").replace(/[.:]/g,"").trim();
  const match = dc.get(key);
  if (match) return {email:match[0],source:match[1],kind:"Venue" as const};
}
