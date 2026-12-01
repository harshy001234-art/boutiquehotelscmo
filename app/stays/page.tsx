import type { Metadata } from "next";
import Link from "next/link";
import { publishedListings } from "@/lib/staysServer";
import { COLLECTIONS, FOCUS_STATES, countryName, countrySlug, stateName, stateSlug } from "@/lib/stays";
import { stateIntro } from "@/lib/staysCopy";
import { Browse } from "@/components/stays/Browse";
import { Art, COLLECTION_SCENE, STATE_SCENE } from "@/components/stays/Art";
import { jsonLdScript } from "@/lib/seo";

export const revalidate = 300;
export const metadata: Metadata = {
  title: { absolute: "Boutique Hotels: Discover Unique Stays and Book Direct | boutiquehotelscmo" },
  description: "Find independent boutique hotels in the US and around the world. Every page is written by the hotel itself. Book direct, with no booking fees.",
  alternates: { canonical: "/stays" },
  openGraph: { title: "Discover boutique hotels. Book direct.", description: "Independent hotels, in their own words. No booking fees.", url: "/stays" },
};

const serif = { fontFamily: "var(--display)", fontWeight: 600, letterSpacing: "-0.028em" } as const;

export default async function StaysHome({ searchParams }: { searchParams: Promise<{ c?: string; q?: string }> }) {
  const listings = await publishedListings();
  const { c, q } = await searchParams;
  const counts = new Map<string, number>();
  const world = new Map<string, number>();
  for (const l of listings) { if (l.country && l.country !== "US") world.set(l.country, (world.get(l.country) || 0) + 1); else counts.set(l.state, (counts.get(l.state) || 0) + 1); }
  const ld = { "@context": "https://schema.org", "@type": "CollectionPage", name: "Boutique hotels", url: "https://boutiquehotelscmo.com/stays",
    mainEntity: { "@type": "ItemList", itemListElement: listings.slice(0, 30).map((l, i) => ({ "@type": "ListItem", position: i + 1, url: `https://boutiquehotelscmo.com/stays/hotel/${l.slug}`, name: l.name })) } };
  const filtering = !!(c || q);
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLdScript(ld)} />

      <section className="container st-hero">
        <div style={{ display: "flex", flexDirection: "column", gap: 22 }}>
          <span className="st-kicker">Independent hotels · Book direct · No booking fees</span>
          <h1 style={{ ...serif, fontSize: "clamp(44px,6.4vw,84px)", lineHeight: 0.98, letterSpacing: "-0.025em" }}>Small hotels<br />with a <em style={{ color: "#2a8a7f" }}>story</em>.</h1>
          <p className="lead" style={{ maxWidth: 520 }}>Characterful places to stay, each page written by the people who run them. Book on the hotel&apos;s own site, or send them a question.</p>
          <form action="/stays" method="get" className="st-search" role="search">
            <input name="q" defaultValue={q || ""} placeholder="Where to? Town, state, or a feeling: Catskills, hot tub…" aria-label="Search stays" />
            <select name="c" defaultValue={c || ""} aria-label="Kind of stay"><option value="">Any kind of stay</option>{COLLECTIONS.map((x) => <option key={x.id} value={x.id}>{x.label}</option>)}</select>
            <button className="btn">Search</button>
          </form>
        </div>
        <div className="st-hero-art">
          <Art scene="mountain" className="st-arch" />
          <div className="st-float st-float-a"><b>0%</b><span>booking fees, for guests and hotels</span></div>
          <div className="st-float st-float-b"><b>Book direct</b><span>with the people who run the place</span></div>
        </div>
      </section>

      <section className="container" style={{ padding: "8px 24px 56px" }}>
        <div className="st-trust">
          {[["Written by the hotel", "Every page is published by the hotel itself, with its own photos and words."], ["Book on their site", "No middleman checkout. You deal with the hotel from the first message."], ["Ask anything first", "Send a question about rooms, dogs or dates. The hotel replies to you directly."]].map(([t, d]) => (
            <div key={t}><b style={{ fontWeight: 500 }}>{t}</b><span className="muted">{d}</span></div>
          ))}
        </div>
      </section>

      {(listings.length > 0 || filtering) && (
        <section className="container" id="hotels" style={{ paddingBottom: 64, display: "flex", flexDirection: "column", gap: 18 }}>
          <h2 style={{ ...serif, fontSize: 38 }}>{filtering ? "Your search" : "Newest hotels"}</h2>
          {listings.length ? <Browse listings={listings} initialQuery={q || ""} initialCollection={c && COLLECTIONS.some((x) => x.id === c) ? c : ""} /> : <p className="muted">No hotels match yet. Our first hotels are joining now.</p>}
        </section>
      )}

      <section className="container" style={{ paddingBottom: 64, display: "flex", flexDirection: "column", gap: 20 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 12, flexWrap: "wrap" }}>
          <h2 style={{ ...serif, fontSize: 38 }}>Find your kind of escape</h2>
          <span className="muted">Ten ways to stay small</span>
        </div>
        <div className="st-collections">
          {COLLECTIONS.map((x, i) => (
            <Link key={x.id} href={`/stays?c=${x.id}#hotels`} className={`st-col lift ${i < 2 ? "st-col-wide" : ""}`}>
              <Art scene={COLLECTION_SCENE[x.id] || "lake"} style={{ position: "absolute", inset: 0 }} />
              <span className="st-col-label"><b>{x.label}</b><span>{x.blurb}</span></span>
            </Link>
          ))}
        </div>
      </section>

      <section className="container" style={{ paddingBottom: 64, display: "flex", flexDirection: "column", gap: 20 }}>
        <h2 style={{ ...serif, fontSize: 38 }}>Where to go</h2>
        <div className="st-states">
          {FOCUS_STATES.map((s) => (
            <Link key={s} href={`/stays/${stateSlug(s)}`} className="card lift st-state">
              <Art scene={STATE_SCENE[s] || "lake"} style={{ height: 150, borderRadius: 16 }} />
              <span style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 10 }}><b style={{ ...serif, fontSize: 24 }}>{stateName(s)}</b>{counts.get(s) ? <span className="muted" style={{ fontSize: 13 }}>{counts.get(s)} hotel{counts.get(s) === 1 ? "" : "s"}</span> : <span className="muted" style={{ fontSize: 13 }}>Joining soon</span>}</span>
              <span className="muted st-clamp" style={{ fontSize: 14, lineHeight: 1.5 }}>{stateIntro(s, stateName(s))}</span>
            </Link>
          ))}
        </div>
        {[...counts.keys()].filter((s) => !FOCUS_STATES.includes(s)).length > 0 && <div className="chips">{[...counts.keys()].filter((s) => !FOCUS_STATES.includes(s)).map((s) => <Link key={s} href={`/stays/${stateSlug(s)}`} className="chip-btn" style={{ display: "inline-flex", alignItems: "center", textDecoration: "none" }}>{stateName(s)} <span style={{ opacity: 0.6, marginLeft: 6 }}>{counts.get(s)}</span></Link>)}</div>}
        {world.size > 0 && <div style={{ display: "flex", flexDirection: "column", gap: 10, marginTop: 8 }}>
          <span className="st-kicker">Around the world</span>
          <div className="chips">{[...world].sort((a, b) => b[1] - a[1]).map(([c, n]) => <Link key={c} href={`/stays/in/${countrySlug(c)}`} className="chip-btn" style={{ display: "inline-flex", alignItems: "center", textDecoration: "none" }}>{countryName(c)} <span style={{ opacity: 0.6, marginLeft: 6 }}>{n}</span></Link>)}</div>
        </div>}
      </section>

      {!listings.length && !filtering && (
        <section className="container" style={{ paddingBottom: 64 }}>
          <div className="card" style={{ padding: "30px 32px", display: "flex", flexWrap: "wrap", gap: 18, alignItems: "center", justifyContent: "space-between" }}>
            <span style={{ display: "flex", flexDirection: "column", gap: 6, maxWidth: 620 }}><b style={{ ...serif, fontSize: 26 }}>Our first hotels are joining now</b><span className="muted" style={{ lineHeight: 1.55 }}>We&apos;re starting in New York with a small group of independent hotels that write their own pages. Check back soon.</span></span>
            <Link href="/hotel-page" className="btn btn-o">Run a hotel? List it free</Link>
          </div>
        </section>
      )}

      <section className="container" style={{ paddingBottom: 64, display: "flex", flexDirection: "column", gap: 20 }}>
        <h2 style={{ ...serif, fontSize: 38 }}>How booking direct works</h2>
        <div className="st-steps">
          {[["Find a place you like", "Browse by state or by the kind of trip you're planning, and read what the hotel says about itself."], ["Ask or book", "Check live rates on the hotel's own site, or send a question with your dates."], ["Hear from the hotel", "The hotel replies to you by email. No middleman, no booking fee, and often a better rate."]].map(([t, d], i) => (
            <div key={t} className="st-step"><span className="st-num">{i + 1}</span><b style={{ fontWeight: 500, fontSize: 18 }}>{t}</b><span className="muted" style={{ lineHeight: 1.55 }}>{d}</span></div>
          ))}
        </div>
      </section>

      <section className="container" style={{ paddingBottom: 24 }}>
        <div className="st-cta">
          <span style={{ display: "flex", flexDirection: "column", gap: 8, maxWidth: 620 }}>
            <b style={{ ...serif, fontSize: 32, lineHeight: 1.1 }}>Run a boutique hotel?</b>
            <span style={{ color: "#b9cbc9", lineHeight: 1.55 }}>Publish your page for free. Travelers book direct on your site, and their questions arrive in your inbox with replies drafted for you.</span>
          </span>
          <Link href="/hotel-page" className="btn btn-meadow">List your hotel free</Link>
        </div>
      </section>
    </>
  );
}
