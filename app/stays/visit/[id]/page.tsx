import { notFound } from "next/navigation";
import { pubDb } from "@/lib/sqlDb";
import { listingBySlug } from "@/lib/staysServer";
import { photoUrl, distShort } from "@/lib/stays";
import { eventDay } from "@/lib/partnerships";
import styles from "./visit.module.css";

export const dynamic = "force-dynamic";
export const metadata = {title:"Plan your event stay",robots:{index:false,follow:false}};
export default async function Visit({params}:{params:Promise<{id:string}>}) {
  const {id} = await params;
  if (!/^[a-f0-9]{32}$/.test(id)) notFound();
  const visit = (await (await pubDb())?.collection("partnerVisits").doc(id).get())?.data();
  if (!visit) notFound();
  const hotel = await listingBySlug(visit.slug);
  if (!hotel?.published || hotel.uid!==visit.uid) notFound();
  const href = "/stays/hotel/"+hotel.slug;
  const departure = new Date(Date.parse(visit.date)+86400000).toISOString().slice(0,10);
  const expired = Date.now()>Date.parse(departure+"T12:00:00Z");
  return <section className={styles.stay}>
    {hotel.photos[0] && <img src={photoUrl(hotel.slug,hotel.photos[0])} alt={hotel.photos[0].alt || hotel.name}/>}
    <div>
      <small>{expired?"Past event":eventDay(visit.date)} · {visit.venue}</small>
      <h1>Where to stay for {visit.name}</h1>
      <h2>{hotel.name}</h2>
      <p>{hotel.town}{visit.miles!=null && " · "+distShort(visit.miles,visit.country)+" from the venue in a straight line"}</p>
      <p>{hotel.amenities?.slice(0,4).join(" · ")}</p>
      {!expired && hotel.bookingUrl && <>
        <p>Suggested stay · {eventDay(visit.date)} – {eventDay(departure)}. Confirm dates and rates with the hotel.</p>
        <a className="btn" href={`/go/${hotel.slug}?from=partner&e=${id}&in=${visit.date}&out=${departure}`} rel="nofollow">Check rooms with the hotel →</a>
      </>}
      <a href={href}>View hotel and photos</a>
      <a href={href+"#enquire"}>Ask about a group stay</a>
    </div>
  </section>;
}
