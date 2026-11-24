import { publishedPosts } from "@/lib/blogServer";
import { imageUrl, siteUrl } from "@/lib/blogCms";

export const revalidate = 300;
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

export async function GET() {
  const posts = await publishedPosts();
  const items = posts.slice(0, 50).map((p) => `<item><title>${esc(p.title)}</title><link>${siteUrl}/blog/${p.slug}</link><guid>${siteUrl}/blog/${p.slug}</guid><pubDate>${new Date(p.publishedAt || p.updatedAt).toUTCString()}</pubDate><category>${esc(p.category)}</category><description>${esc(p.excerpt)}</description>${p.coverId ? `<enclosure url="${siteUrl}${imageUrl(p.id, p.coverId)}" type="image/jpeg" length="0"/>` : ""}</item>`).join("");
  const xml = `<?xml version="1.0" encoding="UTF-8"?><rss version="2.0"><channel><title>boutiquehotelscmo journal</title><link>${siteUrl}/blog</link><description>Marketing ideas for boutique hotels</description><language>en-us</language>${items}</channel></rss>`;
  return new Response(xml, { headers: { "content-type": "application/rss+xml; charset=utf-8" } });
}
