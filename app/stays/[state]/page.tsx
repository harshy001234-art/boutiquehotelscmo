import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { publishedListings } from "@/lib/staysServer";
import { stateFromSlug, stateName } from "@/lib/stays";
import { stateIntro } from "@/lib/staysCopy";
import { Browse } from "@/components/stays/Browse";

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
      <section className="container" style={{ padding: "44px 24px 28px", display: "flex", flexDirection: "column", gap: 14 }}>
        <nav aria-label="Breadcrumb" className="muted" style={{ fontSize: 13 }}><Link href="/stays">Stays</Link> / {name}</nav>
        <h1 style={{ fontFamily: "Georgia, 'Times New Roman', serif", fontWeight: 400, fontSize: "clamp(36px,5vw,58px)", lineHeight: 1.02 }}>Boutique hotels in {name}</h1>
        <p className="lead" style={{ maxWidth: 760 }}>{stateIntro(code, name)}</p>
        {areas.length > 1 && <p className="muted" style={{ fontSize: 14 }}>Areas: {areas.join(" · ")}</p>}
      </section>
      <section className="container" style={{ paddingBottom: 40 }}>
        {listings.length ? <Browse listings={listings} /> : (
          <div className="card" style={{ padding: 28, maxWidth: 720, display: "flex", flexDirection: "column", gap: 10 }}>
            <b style={{ fontWeight: 500, fontSize: 19 }}>No hotels in {name} yet</b>
            <p className="muted">Hotels publish their own pages here. If you run a boutique hotel in {name}, you can list it for free.</p>
            <span style={{ display: "flex", gap: 10, flexWrap: "wrap" }}><Link href="/signup" className="btn">List your hotel free</Link><Link href="/stays" className="btn btn-o">Browse all stays</Link></span>
          </div>
        )}
      </section>
    </>
  );
}
