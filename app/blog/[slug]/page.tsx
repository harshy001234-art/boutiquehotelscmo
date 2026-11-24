import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { SiteFooter, SiteHeader } from "@/components/SiteHeader";
import { WillowArt } from "@/components/WillowArt";
import { allPosts, categoryColors } from "@/lib/blog";

export function generateStaticParams() {
  return allPosts.map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const post = allPosts.find((p) => p.slug === slug);
  return post ? { title: post.title, description: post.excerpt } : {};
}

export default async function PostPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const post = allPosts.find((p) => p.slug === slug);
  if (!post) notFound();
  const [bg, ink] = categoryColors[post.category];
  return (
    <>
      <SiteHeader />
      <main>
        <article style={{ maxWidth: 760, margin: "0 auto", padding: "56px 24px 80px", display: "flex", flexDirection: "column", gap: 22 }}>
          <Link href="/blog" style={{ fontSize: 14, fontWeight: 500, textDecoration: "none", color: "var(--lichen)" }}>← All articles</Link>
          <span style={{ display: "flex", gap: 8, alignItems: "center", fontSize: 13 }}><span className="pill" style={{ background: bg, color: ink }}>{post.category}</span><span style={{ color: "var(--mist)" }}>{post.date} · {post.read}</span></span>
          <h1 style={{ fontSize: "clamp(36px,4.6vw,56px)", lineHeight: 1 }}>{post.title}</h1>
          <p className="lead">{post.excerpt}</p>
          <div style={{ background: "#fbf7f0", borderRadius: 22, padding: 28 }}><WillowArt height={240} /></div>
          {post.body ? (
            post.body.map((b, i) => (
              <section key={i} style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                {b.h && <h2 style={{ fontSize: 28, lineHeight: 1.1 }}>{b.h}</h2>}
                <p style={{ fontSize: 18, lineHeight: 1.6, color: "#22383a" }}>{b.p}</p>
              </section>
            ))
          ) : (
            <p className="notice">This article is being written. Subscribe on the blog page to get it the day it is published.</p>
          )}
          <div style={{ marginTop: 20, background: "var(--meadow)", borderRadius: 22, padding: 28, display: "flex", flexWrap: "wrap", gap: 16, alignItems: "center", justifyContent: "space-between" }}>
            <span style={{ fontSize: 22, fontWeight: 500, maxWidth: 420 }}>Write this email for your hotel in 30 seconds</span>
            <Link href="/signup" className="btn">Start free</Link>
          </div>
        </article>
      </main>
      <SiteFooter />
    </>
  );
}
