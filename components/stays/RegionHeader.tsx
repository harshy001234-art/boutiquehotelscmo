import Link from "next/link";
import { photoUrl, placeName, type Listing } from "@/lib/stays";

export function RegionHeader({ name, intro, listings }: {
  name: string;
  intro: string;
  listings: Listing[];
}) {
  const hotel = listings.find((item) => item.photos.length > 0);
  return (
    <section className="container">
      <Link href="/stays" className="travel-back"><span aria-hidden>←</span> All destinations</Link>
      <header className={`destination-hero${hotel ? " destination-hero-photo" : ""}`}>
        <div>
          <h1>Boutique hotels in {name}</h1>
          <p>{intro}</p>
        </div>
        {hotel && (
          <Link className="destination-cover" href={`/stays/hotel/${hotel.slug}`}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={photoUrl(hotel.slug, hotel.photos[0])} alt={hotel.photos[0].alt || hotel.name} fetchPriority="high" />
            <span><strong>{hotel.name}</strong><small>{placeName(hotel)}</small></span>
          </Link>
        )}
      </header>
    </section>
  );
}
