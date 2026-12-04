import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { publishedListings } from "@/lib/staysServer";
import { countryFromSlug, countryName } from "@/lib/stays";
import { Browse } from "@/components/stays/Browse";
import { RegionEmpty } from "@/components/stays/RegionEmpty";
import { EventStays } from "@/components/stays/EventStays";
import { RegionHeader } from "@/components/stays/RegionHeader";

export const revalidate = 300;

export async function generateMetadata({ params }: { params: Promise<{ country: string }> }): Promise<Metadata> {
  const { country } = await params;
  const cc = countryFromSlug(country);
  if (!cc || cc === "US") return {};
  const n = (await publishedListings()).filter((l) => l.country === cc).length;
  const name = countryName(cc);
  return {
    title: `Boutique Hotels in ${name}: Independent Stays, Book Direct`,
    description: `${n ? `${n} independent boutique hotel${n === 1 ? "" : "s"}` : "Independent boutique hotels"} in ${name}, published by the hotels themselves. Book direct with no booking fees.`,
    alternates: { canonical: `/stays/in/${country}` },
    robots: n >= 2 ? { index: true, follow: true } : { index: false, follow: true },
  };
}

export default async function CountryPage({ params }: { params: Promise<{ country: string }> }) {
  const { country } = await params;
  const cc = countryFromSlug(country);
  if (!cc) notFound();
  if (cc === "US") return (<section className="container" style={{ padding: 40 }}><Link href="/stays">Browse US states →</Link></section>);
  const name = countryName(cc);
  const listings = (await publishedListings()).filter((l) => l.country === cc);
  const eventsHref = `/stays/events?${new URLSearchParams({ s: `c-${cc}` })}#event-results`;
  return (
    <>
      <RegionHeader name={name} listings={listings} intro={listings.length ? `Discover independent hotels in ${name}. Compare locations and book directly with the property.` : `Planning a trip to ${name}? Browse upcoming events for dates and venue details.`} />
      <section className="container destination-results">
        {listings.length ? <Browse listings={listings} /> : (
          <RegionEmpty name={name} eventsHref={eventsHref} />
        )}
        <EventStays country={cc} title={`Coming up in ${name}`} />
      </section>
    </>
  );
}
