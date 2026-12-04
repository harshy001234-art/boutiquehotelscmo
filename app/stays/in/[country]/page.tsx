import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { publishedListings } from "@/lib/staysServer";
import { countryFromSlug, countryName } from "@/lib/stays";
import { Browse } from "@/components/stays/Browse";
import { RegionEmpty } from "@/components/stays/RegionEmpty";
import { EventStays } from "@/components/stays/EventStays";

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
  const towns = [...new Set(listings.map((l) => l.area || l.town).filter(Boolean))] as string[];
  return (
    <>
      <section className="container" style={{ padding: "40px 24px 26px", display: "flex", flexDirection: "column", gap: 14 }}>
        <Link href="/stays" className="travel-back region-back"><span aria-hidden>←</span> All destinations</Link>
        <h1 className="region-title">Boutique hotels in {name}</h1>
        <p className="lead" style={{ maxWidth: 620 }}>Small, independent places to stay in {name}, each page written by the hotel itself. Book on the hotel&apos;s own website, with no booking fees.</p>
        <span className="st-kicker">{listings.length ? `${listings.length} hotel${listings.length === 1 ? "" : "s"} · book direct` : "Hotels joining soon"}{towns.length > 1 ? ` · ${towns.slice(0, 6).join(" · ")}` : ""}</span>
      </section>
      <section className="container" style={{ paddingBottom: 40 }}>
        {listings.length ? <Browse listings={listings} /> : (
          <RegionEmpty name={name} />
        )}
        <EventStays country={cc} title={`Coming up in ${name}`} />
      </section>
    </>
  );
}
