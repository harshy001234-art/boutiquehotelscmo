import type { Metadata } from "next";
import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import { SiteFooter, SiteHeader } from "@/components/SiteHeader";
import { postBySlug, publishedPosts } from "@/lib/blogServer";
import { WillowArt } from "@/components/WillowArt";
import { ReadingProgress, Share } from "@/components/blog/PostExtras";
import { EventStays } from "@/components/stays/EventStays";
import { COUNTRIES, STATES } from "@/lib/stays";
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
  // Old "blog-…" addresses move to the clean URL for good, so search engines keep one page.
  if (slug !== post.slug) permanentRedirect(`/blog/${post.slug}`);
  const [bg, ink] = colorsFor(post.category);
  const html = renderMarkdown(post.body);
  // Event Radar widget: [[events]] or [[events NY]] in the post places it; otherwise it goes after the post,
  // using the state the post is about (if any).
  const SC = /<p>\s*\[\[events(?:\s+([A-Za-z]{2}))?\]\]\s*<\/p>/i;
  const scm = SC.exec(html);
  const parts = scm ? [html.slice(0, scm.index), html.slice(scm.index + scm[0].length)] : [html];
  const text = `${post.title} ${post.body}`;
  const postCountry = COUNTRIES.find(([c, n]) => c !== "US" && n.length > 4 && new RegExp(`\\b${n}\\b`).test(text))?.[0];
  const postState = (scm?.[1] || "").toUpperCase() || STATES.find(([, n]) => n.length > 4 && new RegExp(`\\b${n}\\b`).test(text))?.[0];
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
        <ReadingProgress />
        <article style={{ padding: "40px 24px 72px" }}>
          <header className="post-grid">
            <div className="col" style={{ display: "flex", flexDirection: "column", gap: 18 }}>
              <nav aria-label="Breadcrumb" style={{ fontSize: 14, display: "flex", gap: 8, color: "var(--mist)" }}><Link href="/blog" style={{ fontWeight: 500, textDecoration: "none", color: "var(--lichen)" }}>Blogs</Link><span aria-hidden>/</span><span>{post.category}</span></nav>
              <h1 style={{ fontSize: "clamp(36px,4.6vw,54px)", lineHeight: 1.04, letterSpacing: "-0.03em" }}>{post.title}</h1>
              {post.excerpt && <p className="lead" style={{ fontSize: 20, lineHeight: 1.45 }}>{post.excerpt}</p>}
              <div style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap", paddingTop: 6 }}>
                <span style={{ width: 40, height: 40, borderRadius: "50%", background: "var(--mint)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 15, fontWeight: 500 }}>{(post.author || "B").charAt(0).toUpperCase()}</span>
                <span style={{ display: "flex", flexDirection: "column" }}>
                  <span style={{ fontSize: 15, fontWeight: 500 }}>{post.author || "boutiquehotelscmo team"}</span>
                  <span style={{ fontSize: 13, color: "var(--mist)" }}><time dateTime={post.publishedAt}>{fmtPostDate(post.publishedAt)}</time> · {post.readMins} min read</span>
                </span>
                <span className="pill" style={{ marginLeft: "auto", background: bg, color: ink }}>{post.category}</span>
              </div>
            </div>
          </header>

          <figure style={{ maxWidth: 1080, margin: "36px auto 0" }}>
            {cover
              ? <img src={cover} alt={post.coverAlt || post.title} fetchPriority="high" style={{ display: "block", width: "100%", aspectRatio: "16/8", objectFit: "cover", borderRadius: 26 }} />
              : <div style={{ background: bg, borderRadius: 26, height: "clamp(180px, 24vw, 300px)", display: "flex", alignItems: "center", justifyContent: "center", overflow: "hidden" }}><WillowArt height={190} color={ink} /></div>}
          </figure>

          <div className="post-grid" style={{ marginTop: 48 }}>
            <div className="col">
              <div className="prose" dangerouslySetInnerHTML={{ __html: parts[0] }} />
              {scm && <EventStays state={postCountry ? undefined : postState} country={postCountry} />}
              {parts[1] && <div className="prose" dangerouslySetInnerHTML={{ __html: parts[1] }} />}
              {!scm && <EventStays state={postCountry ? undefined : postState} country={postCountry} />}
              {post.tags?.length > 0 && <div className="chips" style={{ marginTop: 36 }}>{post.tags.map((t) => <span key={t} className="pill" style={{ background: "#f3f1ea", fontSize: 13 }}>#{t}</span>)}</div>}
              <div style={{ marginTop: 36, paddingTop: 24, borderTop: "1px solid #e6e2d8" }}><Share url={url} title={post.title} /></div>
              <div style={{ marginTop: 32, background: "var(--meadow)", borderRadius: 22, padding: 28, display: "flex", flexWrap: "wrap", gap: 16, alignItems: "center", justifyContent: "space-between" }}>
                <span style={{ display: "flex", flexDirection: "column", gap: 6, maxWidth: 440 }}>
                  <span style={{ fontSize: 22, fontWeight: 500, lineHeight: 1.2 }}>Write your next guest email in minutes</span>
                  <span style={{ fontSize: 15, color: "var(--forest)" }}>In your hotel&apos;s voice, with a design that looks like your front desk wrote it.</span>
                </span>
                <Link href="/signup" className="btn">Start free trial</Link>
              </div>
            </div>
            {toc.length >= 2 && (
              <aside className="side post-toc" aria-label="In this article">
                <span className="label">In this article</span>
                {toc.map((h) => <a key={h.id} href={`#${h.id}`}>{h.text}</a>)}
              </aside>
            )}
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
