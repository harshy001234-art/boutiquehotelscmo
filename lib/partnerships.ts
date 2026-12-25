import { distShort } from "./stays";
import type { StudioEvent } from "./setupStatus";

export const stages = ["New", "Draft", "Sent", "Replied", "Partner", "Declined", "Check sent mail"] as const;
export type Stage = typeof stages[number];
export type Pitch = { email:string; organizer:string; subject:string; body:string; stage:Stage };
export type Contact = { email:string; source?:string; kind:"Venue"|"Organizer"|"Saved organizer"; organizer?:string };
export type Opportunity = StudioEvent & { key:string; url:string; pitch:Pitch; clicks:number; suggestion?:Contact };
export type PartnerListing = { name:string; town:string; slug:string; amenities:string[] };
export const eventDay = (date:string) => new Date(date+"T12:00:00Z").toLocaleDateString("en-US",{month:"long",day:"numeric",year:"numeric",timeZone:"UTC"});

export function proposal(hotel:PartnerListing, event:StudioEvent, url:string, organizer:string) {
  const where = event.miles == null ? "in "+hotel.town : "about "+distShort(event.miles,event.country)+" from "+event.venue;
  const extras = hotel.amenities.filter(item=>["Free parking","Breakfast included","Free Wi-Fi","Accessible rooms","Restaurant"].includes(item)).slice(0,2);
  return {
    subject: "A place to stay for "+event.name+" attendees",
    body: [
      "Hi "+(organizer || event.name)+" team,",
      "We’re the team at "+hotel.name+", "+where+". Are you putting together accommodation options for guests travelling to "+event.name+" on "+eventDay(event.date)+"?",
      (extras.length ? "We offer "+extras.join(" and ").toLowerCase()+". " : "")+"We’ve put together a page where attendees can check their stay dates and contact us directly.",
      url,
      "Would you be open to including it in your event guide or attendee email? We’re happy to discuss group stays, too.",
      "Best regards,\nThe team at "+hotel.name,
    ].join("\n\n"),
  };
}
