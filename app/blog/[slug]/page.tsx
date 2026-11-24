import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { SiteFooter, SiteHeader } from "@/components/SiteHeader";
import { postBySlug, publishedPosts } from "@/lib/blogServer";
import { colorsFor, fmtPostDate, headingsOf, imageUrl, renderMarkdown, siteUrl } from "@/lib/blogCms";

export const revalidate = 300;
export const dynamicParams = true;

export async function generateStaticParams() {
  return (await publishedPosts()).map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const p = await postBySlug(slug);
  if (!p) return { title: "Article not found", robots: { index: false } };
  const title = p.seoTitle || p.title;
  const description = p.seoDescription || p.excerpt;
  const url = `${siteUrl}/blog/${p.slug}`;
  const images = p.coverId ? [{ url: `${siteUrl}${imageUrl(p.id, p.coverId)}`, alt: p.coverAlt || p.title }] : undefined;
  return {
    title, description,
    alternates: { canonical: url },
    keywords: p.tags,
    authors: [{ name: p.author || "boutiquehotelscmo team" }],
    openGraph: { type: "article", title, description, url, siteName: "boutiquehotelscmo", publishedTime: p.publishedAt, modifiedTime: p.updatedAt, authors: [p.author || "boutiquehotelscmo team"], tags: p.tags, images },
    twitter: { card: images ? "summary_large_image" : "summary", title, description, images: images?.map((i) => i.url) },
  };
}

export default async function PostPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const post = await postBySlug(slug);
  if (!post) notFound();
  const [bg, ink] = colorsFor(post.category);
  const html = renderMarkdown(post.body);
  const toc = headingsOf(post.body).filter((h) => h.depth === 2);
  const related = (await publishedPosts()).filter((p) => p.slug !== post.slug).sort((a, b) => Number(b.category === post.category) - Number(a.category === post.category)).slice(0, 3);
  const url = `${siteUrl}/blog/${post.slug}`;
  const cover = post.coverId ? imageUrl(post.id, post.coverId) : null;
  const ld = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "BlogPosting", headline: post.title, description: post.seoDescription || post.excerpt, url, mainEntityOfPage: url,
        datePublished: post.publishedAt, dateModified: post.updatedAt, articleSection: post.category, keywords: (post.tags || []).join(", "),
        wordCount: (post.body.match(/\S+/g) || []).length, image: cover ? `${siteUrl}${cover}` : undefined,
        author: { "@type": post.author ? "Person" : "Organization", name: post.author || "boutiquehotelscmo" },
        publisher: { "@type": "Organization", name: "boutiquehotelscmo", url: siteUrl, logo: { "@type": "ImageObject", url: `${siteUrl}/apple-touch-icon.png` } },
      },
      { "@type": "BreadcrumbList", itemListElement: [{ "@type": "ListItem", position: 1, name: "Blog", item: `${siteUrl}/blog` }, { "@type": "ListItem", position: 2, name: post.title, item: url }] },
    ],
  };

  return (
    <>
      <SiteHeader />
      <main>
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld).replace(/</g, "\\u003c") }} />
        <article style={{ maxWidth: 1080, margin: "0 auto", padding: "48px 24px 80px" }}>
          <header style={{ maxWidth: 760, margin: "0 auto", display: "flex", flexDirection: "column", gap: 20 }}>
            <nav aria-label="Breadcrumb" style={{ fontSize: 14 }}><Link href="/blog" style={{ fontWeight: 500, textDecoration: "none", color: "var(--lichen)" }}>← All articles</Link></nav>
            <span style={{ display: "flex", gap: 8, alignItems: "center", fontSize: 13, flexWrap: "wrap" }}><span className="pill" style={{ background: bg, color: ink }}>{post.category}</span><span style={{ color: "var(--mist)" }}><time dateTime={post.publishedAt}>{fmtPostDate(post.publishedAt)}</time> · {post.readMins} min read</span></span>
            <h1 style={{ fontSize: "clamp(36px,4.8vw,58px)", lineHeight: 1.02, letterSpacing: "-0.03em" }}>{post.title}</h1>
            {post.excerpt && <p className="lead" style={{ fontSize: 20 }}>{post.excerpt}</p>}
            <span style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <span style={{ width: 36, height: 36, borderRadius: "50%", background: "var(--mint)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 14, fontWeight: 500 }}>{(post.author || "B").charAt(0)}</span>
              <span style={{ fontSize: 15, fontWeight: 500 }}>{post.author || "boutiquehotelscmo team"}</span>
            </span>
          </header>
          {cover && <figure style={{ margin: "36px 0 0" }}><img src={cover} alt={post.coverAlt || post.title} fetchPriority="high" style={{ display: "block", width: "100%", maxHeight: 560, objectFit: "cover", borderRadius: 24 }} /></figure>}

          <div className="post-layout" style={{ marginTop: 44 }}>
            {toc.length >= 3 ? (
              <aside className="post-toc" aria-label="In this article">
                <span className="label">In this article</span>
                {toc.map((h) => <a key={h.id} href={`#${h.id}`}>{h.text}</a>)}
              </aside>
            ) : <span />}
            <div className="prose" dangerouslySetInnerHTML={{ __html: html }} />
          </div>

          {post.tags?.length > 0 && <div className="chips" style={{ maxWidth: 760, margin: "36px auto 0" }}>{post.tags.map((t) => <span key={t} className="pill" style={{ background: "#f3f1ea", fontSize: 13 }}>#{t}</span>)}</div>}

          <div style={{ maxWidth: 760, margin: "40px auto 0", background: "var(--meadow)", borderRadius: 22, padding: 28, display: "flex", flexWrap: "wrap", gap: 16, alignItems: "center", justifyContent: "space-between" }}>
            <span style={{ fontSize: 22, fontWeight: 500, maxWidth: 420 }}>Write your next guest email in minutes, in your hotel&apos;s voice</span>
            <Link href="/signup" className="btn">Start free</Link>
          </div>
        </article>

        {related.length > 0 && (
          <section className="container" style={{ paddingBottom: 80 }}>
            <h2 style={{ fontSize: 28, marginBottom: 20 }}>Keep reading</h2>
            <div className="grid-3">
              {related.map((p) => (
                <Link key={p.id} href={`/blog/${p.slug}`} className="card lift" style={{ display: "flex", flexDirection: "column", overflow: "hidden", textDecoration: "none" }}>
                  {p.coverId ? <img src={imageUrl(p.id, p.coverId)} alt={p.coverAlt || ""} loading="lazy" style={{ width: "100%", height: 160, objectFit: "cover" }} /> : <span style={{ height: 8, background: colorsFor(p.category)[0] }} />}
                  <span style={{ padding: "18px 20px 20px", display: "flex", flexDirection: "column", gap: 8 }}>
                    <span style={{ fontSize: 12, color: "var(--mist)" }}>{p.category} · {p.readMins} min read</span>
                    <span style={{ fontSize: 19, fontWeight: 500, lineHeight: 1.2 }}>{p.title}</span>
                  </span>
                </Link>
              ))}
            </div>
          </section>
        )}
      </main>
      <SiteFooter />
    </>
  );
}
