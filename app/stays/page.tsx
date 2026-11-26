import type { Metadata } from "next";
import Link from "next/link";
import { publishedListings } from "@/lib/staysServer";
import { COLLECTIONS, FOCUS_STATES, stateName, stateSlug } from "@/lib/stays";
import { Browse } from "@/components/stays/Browse";
import { jsonLdScript } from "@/lib/seo";

export const revalidate = 300;
export const metadata: Metadata = {
  title: { absolute: "Boutique Hotels: Discover Unique Stays and Book Direct | boutiquehotelscmo" },
  description: "Find independent boutique hotels in New York, California, Vermont and beyond. Every page is published by the hotel itself. Book direct, with no booking fees.",
  alternates: { canonical: "/stays" },
  openGraph: { title: "Discover boutique hotels. Book direct.", description: "Independent hotels, published by the hotels themselves. No booking fees.", url: "/stays" },
};

export default async function StaysHome({ searchParams }: { searchParams: Promise<{ c?: string }> }) {
  const listings = await publishedListings();
  const { c } = await searchParams;
  const counts = new Map<string, number>();
  for (const l of listings) counts.set(l.state, (counts.get(l.state) || 0) + 1);
  const states = [...new Set([...FOCUS_STATES, ...[...counts.keys()]])];
  const ld = { "@context": "https://schema.org", "@type": "CollectionPage", name: "Boutique hotels", url: "https://boutiquehotelscmo.com/stays",
    mainEntity: { "@type": "ItemList", itemListElement: listings.slice(0, 30).map((l, i) => ({ "@type": "ListItem", position: i + 1, url: `https://boutiquehotelscmo.com/stays/hotel/${l.slug}`, name: l.name })) } };
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLdScript(ld)} />
      <section className="container" style={{ padding: "56px 24px 36px", display: "flex", flexDirection: "column", gap: 18 }}>
        <span className="label">Independent hotels · No booking fees</span>
        <h1 style={{ fontFamily: "Georgia, 'Times New Roman', serif", fontWeight: 400, fontSize: "clamp(40px,6vw,72px)", lineHeight: 1, maxWidth: 900, letterSpacing: "-0.02em" }}>Discover boutique hotels. Book direct.</h1>
        <p className="lead" style={{ maxWidth: 640 }}>Small, characterful places to stay, each page published by the hotel itself. Book on the hotel&apos;s own site or send them a question, and deal with the people who run it.</p>
      </section>

      <section className="container" style={{ paddingBottom: 48 }}>
        {listings.length ? <Browse listings={listings} initialCollection={c && COLLECTIONS.some((x) => x.id === c) ? c : ""} /> : (
          <div className="card" style={{ padding: 32, display: "flex", flexDirection: "column", gap: 10, maxWidth: 720 }}>
            <b style={{ fontWeight: 500, fontSize: 20 }}>Our first hotels are joining now</b>
            <p className="muted" style={{ lineHeight: 1.55 }}>We&apos;re starting in New York with a small group of independent hotels that publish their own pages here. Check back soon, or if you run a boutique hotel, list it for free.</p>
            <Link href="/signup" className="btn" style={{ alignSelf: "flex-start" }}>List your hotel free</Link>
          </div>
        )}
      </section>

      <section className="container" style={{ paddingBottom: 48, display: "flex", flexDirection: "column", gap: 16 }}>
        <h2 style={{ fontSize: 26 }}>Find your kind of escape</h2>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(210px, 1fr))", gap: 12 }}>
          {COLLECTIONS.map((x) => (
            <Link key={x.id} href={`/stays?c=${x.id}`} className="card lift" style={{ padding: 18, textDecoration: "none", display: "flex", flexDirection: "column", gap: 4 }}>
              <b style={{ fontWeight: 500 }}>{x.label}</b><span className="muted" style={{ fontSize: 13 }}>{x.blurb}</span>
            </Link>
          ))}
        </div>
      </section>

      <section className="container" style={{ paddingBottom: 48, display: "flex", flexDirection: "column", gap: 16 }}>
        <h2 style={{ fontSize: 26 }}>Browse by state</h2>
        <div className="chips">{states.map((s) => <Link key={s} href={`/stays/${stateSlug(s)}`} className="chip-btn" style={{ display: "inline-flex", alignItems: "center", textDecoration: "none" }}>{stateName(s)}{counts.get(s) ? <span style={{ opacity: 0.6, marginLeft: 6 }}>{counts.get(s)}</span> : null}</Link>)}</div>
      </section>

      <section className="container" style={{ paddingBottom: 24 }}>
        <div style={{ background: "var(--ink)", color: "#fff", borderRadius: 28, padding: "32px 36px", display: "flex", flexWrap: "wrap", gap: 18, justifyContent: "space-between", alignItems: "center" }}>
          <span style={{ display: "flex", flexDirection: "column", gap: 6, maxWidth: 620 }}>
            <b style={{ fontWeight: 500, fontSize: 22 }}>Run a boutique hotel?</b>
            <span style={{ color: "#b9cbc9" }}>Publish your page for free. Travelers book direct on your site, and their questions arrive in your inbox with replies drafted for you.</span>
          </span>
          <Link href="/signup" className="btn btn-meadow">List your hotel free</Link>
        </div>
      </section>
    </>
  );
}
