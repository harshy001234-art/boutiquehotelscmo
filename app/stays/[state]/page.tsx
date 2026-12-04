import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { publishedListings } from "@/lib/staysServer";
import { stateFromSlug, stateName } from "@/lib/stays";
import { stateIntro } from "@/lib/staysCopy";
import { Browse } from "@/components/stays/Browse";
import { RegionEmpty } from "@/components/stays/RegionEmpty";
import { Art, STATE_SCENE } from "@/components/stays/Art";

export const revalidate = 300;

export async function generateMetadata({ params }: { params: Promise<{ state: string }> }): Promise<Metadata> {
  const { state } = await params;
  const code = stateFromSlug(state);
  if (!code) return {};
  const n = (await publishedListings()).filter((l) => l.state === code).length;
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
  const listings = (await publishedListings()).filter((l) => l.state === code);
  const areas = [...new Set(listings.map((l) => l.area).filter(Boolean))] as string[];
  return (
    <>
      <section className="container st-hero" style={{ paddingTop: 36, paddingBottom: 36 }}>
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <Link href="/stays" className="travel-back region-back"><span aria-hidden>←</span> All destinations</Link>
          <h1 className="region-title">Boutique hotels in {name}</h1>
          <p className="lead" style={{ maxWidth: 620 }}>{stateIntro(code, name)}</p>
          <span className="st-kicker">{listings.length ? `${listings.length} hotel${listings.length === 1 ? "" : "s"} · book direct` : "Hotels joining soon"}{areas.length > 1 ? ` · ${areas.join(" · ")}` : ""}</span>
        </div>
        <div className="st-hero-art"><Art scene={STATE_SCENE[code] || "lake"} className="st-arch" style={{ aspectRatio: "4 / 3.4" }} /></div>
      </section>
      <section className="container" style={{ paddingBottom: 40 }}>
        {listings.length ? <Browse listings={listings} /> : (
          <RegionEmpty name={name} />
        )}
      </section>
    </>
  );
}
