import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { publishedListings } from "@/lib/staysServer";
import { isUS, stateFromSlug, stateName } from "@/lib/stays";
import { stateIntro } from "@/lib/staysCopy";
import { Browse } from "@/components/stays/Browse";
import { RegionEmpty } from "@/components/stays/RegionEmpty";
import { RegionHeader } from "@/components/stays/RegionHeader";

export const revalidate = 300;

export async function generateMetadata({ params }: { params: Promise<{ state: string }> }): Promise<Metadata> {
  const { state } = await params;
  const code = stateFromSlug(state);
  if (!code) return {};
  const n = (await publishedListings()).filter((l) => isUS(l) && l.state === code).length;
  const name = stateName(code);
  return {
    title: `Boutique Hotels in ${name}: Independent Stays, Book Direct`,
    description: `${n ? `${n} independent boutique hotel${n === 1 ? "" : "s"}` : "Independent boutique hotels"} in ${name}, published by the hotels themselves. Book direct with no booking fees.`,
    alternates: { canonical: `/stays/${state}` },
    // Pages with very few hotels stay out of search results until they're genuinely useful.
    robots: n >= 3 ? { index: true, follow: true } : { index: false, follow: true },
  };
}

export default async function StatePage({ params }: { params: Promise<{ state: string }> }) {
  const { state } = await params;
  const code = stateFromSlug(state);
  if (!code) notFound();
  const name = stateName(code);
  const listings = (await publishedListings()).filter((l) => isUS(l) && l.state === code);
  const eventsHref = `/stays/events?${new URLSearchParams({ s: code })}#event-results`;
  return (
    <>
      <RegionHeader name={name} listings={listings} intro={listings.length ? stateIntro(code, name) : `Planning a trip to ${name}? Browse upcoming events for dates and venue details.`} />
      <section className="container destination-results">
        {listings.length ? <Browse listings={listings} /> : (
          <RegionEmpty name={name} eventsHref={eventsHref} />
        )}
      </section>
    </>
  );
}
