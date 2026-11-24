"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import { WillowArt } from "@/components/WillowArt";
import { categoryColors, featured, posts, type Category } from "@/lib/blog";

const cats: ("All" | Category)[] = ["All", "Email templates", "Holiday campaigns", "Direct bookings", "Reviews", "Social"];

export function BlogIndex() {
  const [cat, setCat] = useState<"All" | Category>("All");
  const [q, setQ] = useState("");
  const list = useMemo(() => posts.filter((p) => (cat === "All" || p.category === cat) && (!q || (p.title + p.excerpt).toLowerCase().includes(q.toLowerCase()))), [cat, q]);
  const showFeatured = (cat === "All" || cat === featured.category) && (!q || featured.title.toLowerCase().includes(q.toLowerCase()));
  const count = (c: "All" | Category) => (c === "All" ? posts.length + 1 : posts.filter((p) => p.category === c).length + (featured.category === c ? 1 : 0));

  return (
    <main>
      <section className="container" style={{ padding: "56px 24px 40px", display: "flex", flexWrap: "wrap", gap: "24px 48px", justifyContent: "space-between", alignItems: "flex-end" }}>
        <div style={{ display: "flex", flexDirection: "column", gap: 18, flex: "1 1 560px" }}>
          <span className="badge">The journal</span>
          <h1 className="h1" style={{ fontSize: "clamp(44px,5.6vw,72px)" }}>Marketing ideas for boutique hotels</h1>
          <p className="lead" style={{ maxWidth: 560 }}>Email templates, holiday playbooks and plain-spoken advice on winning more direct bookings.</p>
        </div>
        <label className="input-wrap" style={{ flex: "0 1 360px", borderRadius: 29, paddingLeft: 14 }}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#5c7070" strokeWidth="1.8" aria-hidden><circle cx="11" cy="11" r="7" /><path d="M20 20l-4-4" /></svg>
          <input type="search" aria-label="Search articles" placeholder="Search articles" value={q} onChange={(e) => setQ(e.target.value)} />
        </label>
      </section>

      <section className="container" style={{ paddingBottom: 32 }}>
        <div className="chips" role="group" aria-label="Filter by topic">
          {cats.map((c) => (
            <button key={c} type="button" className="chip-btn chip-dark" aria-pressed={c === cat} onClick={() => setCat(c)}>{c} <span style={{ opacity: 0.6 }}>{count(c)}</span></button>
          ))}
        </div>
      </section>

      {showFeatured && (
        <section className="container" style={{ paddingBottom: 40 }}>
          <Link href={`/blog/${featured.slug}`} className="card lift grid-2 fade-up" style={{ borderRadius: 29, overflow: "hidden", textDecoration: "none", gap: 0, gridTemplateColumns: "minmax(0,1.1fr) minmax(0,1fr)" }}>
            <div style={{ background: "#fbf7f0", display: "flex", alignItems: "center", justifyContent: "center", padding: 36, minHeight: 320 }}><WillowArt height={260} /></div>
            <div style={{ padding: "44px 40px", display: "flex", flexDirection: "column", gap: 16, justifyContent: "center" }}>
              <span style={{ display: "flex", gap: 8, alignItems: "center", fontSize: 13 }}><span className="pill" style={{ background: "var(--butter)", color: "var(--saffron)" }}>{featured.category}</span><span style={{ color: "var(--mist)" }}>Featured · {featured.read}</span></span>
              <span style={{ fontSize: "clamp(30px,3.2vw,40px)", fontWeight: 500, lineHeight: 1, letterSpacing: "-0.024em" }}>{featured.title}</span>
              <span className="muted" style={{ fontSize: 17, lineHeight: 1.4 }}>{featured.excerpt}</span>
              <span style={{ display: "flex", alignItems: "center", gap: 10, marginTop: 6 }}>
                <span style={{ width: 34, height: 34, borderRadius: "50%", background: "var(--mint)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 13, fontWeight: 500 }}>B</span>
                <span style={{ display: "flex", flexDirection: "column" }}><span style={{ fontSize: 14, fontWeight: 500 }}>boutiquehotelscmo team</span><span style={{ fontSize: 13, color: "var(--mist)" }}>{featured.date}</span></span>
                <span style={{ marginLeft: "auto", width: 40, height: 40, borderRadius: "50%", background: "var(--ink)", color: "var(--meadow)", display: "flex", alignItems: "center", justifyContent: "center" }}>→</span>
              </span>
            </div>
          </Link>
        </section>
      )}

      <section className="container" style={{ paddingBottom: 72 }}>
        <div className="grid-3">
          {list.map((p, i) => {
            const [bg, ink] = categoryColors[p.category];
            return (
              <Link key={p.slug} href={`/blog/${p.slug}`} className="card lift" style={{ display: "flex", flexDirection: "column", overflow: "hidden", textDecoration: "none", animation: `fadeUp .5s ease both ${i * 0.08}s` }}>
                <span style={{ height: 170, background: bg, display: "flex", alignItems: "center", justifyContent: "center" }}><svg width="72" height="72" viewBox="0 0 24 24" fill="none" stroke={ink} strokeWidth="1.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={p.icon} /></svg></span>
                <span style={{ padding: "20px 22px 22px", display: "flex", flexDirection: "column", gap: 10, flex: 1 }}>
                  <span style={{ display: "flex", gap: 8, alignItems: "center", fontSize: 12 }}><span className="pill" style={{ background: bg, color: ink }}>{p.category}</span><span style={{ color: "var(--mist)" }}>{p.read}</span></span>
                  <span style={{ fontSize: 22, fontWeight: 500, lineHeight: 1.15 }}>{p.title}</span>
                  <span className="muted" style={{ fontSize: 15, lineHeight: 1.4 }}>{p.excerpt}</span>
                  <span style={{ marginTop: "auto", paddingTop: 8, fontSize: 13, color: "var(--mist)" }}>{p.date}</span>
                </span>
              </Link>
            );
          })}
        </div>
        {list.length === 0 && !showFeatured && <p className="muted" style={{ textAlign: "center", padding: "40px 0" }}>No articles match yet. Try another topic.</p>}
      </section>

      <section className="container" style={{ paddingBottom: 72 }}>
        <div style={{ background: "var(--lav)", borderRadius: 29, padding: "clamp(24px,4vw,48px)", display: "flex", flexWrap: "wrap", gap: "24px 48px", alignItems: "center", justifyContent: "space-between" }}>
          <div style={{ display: "flex", flexDirection: "column", gap: 10, flex: "1 1 380px" }}>
            <span style={{ fontSize: 36, fontWeight: 500, lineHeight: 1, letterSpacing: "-0.024em" }}>One idea a week, for hotels like yours</span>
            <span style={{ fontSize: 17, color: "var(--slate)" }}>A short email every Tuesday with a campaign idea, a subject line that worked and a send date. Unsubscribe anytime.</span>
          </div>
          <form onSubmit={(e) => e.preventDefault()} style={{ flex: "1 1 380px", display: "flex", gap: 8, background: "#fff", borderRadius: 29, padding: 6, maxWidth: 480 }}>
            <input type="email" aria-label="Email address" placeholder="you@yourhotel.com" style={{ flex: 1, border: 0, borderRadius: 29, padding: "0 16px", minHeight: 48, font: "16px var(--sans)", outline: "none" }} />
            <button type="submit" className="btn btn-sm" style={{ minHeight: 48 }}>Subscribe</button>
          </form>
        </div>
      </section>
    </main>
  );
}
