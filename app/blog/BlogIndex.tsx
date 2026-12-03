"use client";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { TextInput } from "@astryxdesign/core/TextInput";
import { Card } from "@astryxdesign/core/Card";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { WillowArt } from "@/components/WillowArt";
import { colorsFor, fmtPostDate, imageUrl, type PostCard } from "@/lib/blogCms";

function Cover({ p, h, big }: { p: PostCard; h: number; big?: boolean }) {
  const [bg, ink] = colorsFor(p.category);
  if (p.coverId) return <img src={imageUrl(p.id, p.coverId)} alt={p.coverAlt || ""} loading={big ? "eager" : "lazy"} decoding="async" style={{ display: "block", width: "100%", height: h, objectFit: "cover" }} />;
  return <span style={{ height: h, background: bg, display: "flex", alignItems: "center", justifyContent: "center", color: ink }}>{big ? <WillowArt height={Math.min(260, h - 40)} /> : <span style={{ fontSize: 44, fontFamily: "var(--serif)", fontStyle: "italic" }}>{p.title.charAt(0)}</span>}</span>;
}

export function BlogIndex({ posts }: { posts: PostCard[] }) {
  const cats = useMemo(() => ["All", ...[...new Set(posts.map((p) => p.category).filter(Boolean))]], [posts]);
  const [cat, setCat] = useState("All");
  const [q, setQ] = useState("");
  const journal = useRef<HTMLElement>(null);
  const match = (p: PostCard) => (cat === "All" || p.category === cat) && (!q || (p.title + p.excerpt + (p.tags || []).join(" ")).toLowerCase().includes(q.toLowerCase()));
  const list = posts.filter(match);
  const [featured, ...rest] = list;

  useEffect(() => {
    const main = journal.current;
    if (!main) return;
    gsap.registerPlugin(ScrollTrigger);
    const media = gsap.matchMedia(main);
    media.add("(prefers-reduced-motion: no-preference)", () => {
      const cards = main.querySelectorAll(".journal-featured, .journal-card");
      if (!cards.length) return;
      gsap.from(cards, {
        y: 28,
        opacity: 0,
        duration: .55,
        stagger: .08,
        ease: "power3.out",
        clearProps: "transform,opacity",
        scrollTrigger: { trigger: cards[0], start: "top 95%", once: true },
      });
    });
    return () => media.revert();
  }, [cat, q, posts]);

  return (
    <main ref={journal} className="journal">
      <section className="container" style={{ padding: "56px 24px 40px", display: "flex", flexWrap: "wrap", gap: "24px 48px", justifyContent: "space-between", alignItems: "flex-end" }}>
        <div style={{ display: "flex", flexDirection: "column", gap: 18, flex: "1 1 560px" }}>
          <span className="badge">The journal</span>
          <h1 className="h1" style={{ fontSize: "clamp(44px,5.6vw,72px)" }}>Marketing ideas for boutique hotels</h1>
          <p className="lead" style={{ maxWidth: 560 }}>Email templates, holiday playbooks and plain-spoken advice on winning more direct bookings.</p>
        </div>
        <TextInput type="search" label="Search articles" isLabelHidden placeholder="Search articles" startIcon="search" containerClassName="journal-search" width="100%" value={q} onChange={setQ} />
      </section>

      {cats.length > 2 && (
        <section className="container" style={{ paddingBottom: 32 }}>
          <div className="chips" role="group" aria-label="Filter by topic">
            {cats.map((c) => <button key={c} type="button" className="chip-btn chip-dark" aria-pressed={c === cat} onClick={() => setCat(c)}>{c} <span style={{ opacity: 0.6 }}>{c === "All" ? posts.length : posts.filter((p) => p.category === c).length}</span></button>)}
          </div>
        </section>
      )}

      {featured && (
        <section className="container" style={{ paddingBottom: 40 }}>
          <Card padding={0} width="100%">
          <Link href={`/blog/${featured.slug}`} className="journal-featured grid-2" style={{ textDecoration: "none", gap: 0, gridTemplateColumns: "minmax(0,1.1fr) minmax(0,1fr)" }}>
            <Cover p={featured} h={360} big />
            <div style={{ padding: "44px 40px", display: "flex", flexDirection: "column", gap: 16, justifyContent: "center" }}>
              <span style={{ display: "flex", gap: 8, alignItems: "center", fontSize: 13 }}><span className="pill" style={{ background: colorsFor(featured.category)[0], color: colorsFor(featured.category)[1] }}>{featured.category}</span><span style={{ color: "var(--mist)" }}>Latest · {featured.readMins} min read</span></span>
              <h2 style={{ fontSize: "clamp(30px,3.2vw,40px)", fontWeight: 600, lineHeight: 1, letterSpacing: "-0.024em" }}>{featured.title}</h2>
              <span className="muted" style={{ fontSize: 17, lineHeight: 1.4 }}>{featured.excerpt}</span>
              <span style={{ display: "flex", alignItems: "center", gap: 10, marginTop: 6 }}>
                <span style={{ width: 34, height: 34, borderRadius: "50%", background: "var(--mint)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 13, fontWeight: 500 }}>{(featured.author || "B").charAt(0).toUpperCase()}</span>
                <span style={{ display: "flex", flexDirection: "column" }}><span style={{ fontSize: 14, fontWeight: 500 }}>{featured.author || "boutiquehotelscmo team"}</span><span style={{ fontSize: 13, color: "var(--mist)" }}>{fmtPostDate(featured.publishedAt)}</span></span>
                <span aria-hidden className="journal-arrow">→</span>
              </span>
            </div>
          </Link>
          </Card>
        </section>
      )}

      <section className="container" style={{ paddingBottom: 72 }}>
        <div className="grid-3">
          {rest.map((p) => {
            const [bg, ink] = colorsFor(p.category);
            return (
              <Card key={p.id} padding={0} width="100%" height="100%">
              <Link href={`/blog/${p.slug}`} className="journal-card">
                <Cover p={p} h={190} />
                <span style={{ padding: "20px 22px 22px", display: "flex", flexDirection: "column", gap: 10, flex: 1 }}>
                  <span style={{ display: "flex", gap: 8, alignItems: "center", fontSize: 12 }}><span className="pill" style={{ background: bg, color: ink }}>{p.category}</span><span style={{ color: "var(--mist)" }}>{p.readMins} min read</span></span>
                  <h2 style={{ fontSize: 22, fontWeight: 600, lineHeight: 1.15 }}>{p.title}</h2>
                  <span className="muted" style={{ fontSize: 15, lineHeight: 1.4 }}>{p.excerpt}</span>
                  <span style={{ marginTop: "auto", paddingTop: 8, fontSize: 13, color: "var(--mist)" }}>{fmtPostDate(p.publishedAt)}</span>
                </span>
              </Link>
              </Card>
            );
          })}
        </div>
        {list.length === 0 && <p className="muted" style={{ textAlign: "center", padding: "40px 0" }}>{posts.length ? "No articles match. Try another topic." : "The first articles are on their way."}</p>}
      </section>
    </main>
  );
}
