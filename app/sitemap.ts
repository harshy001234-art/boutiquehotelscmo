import type { MetadataRoute } from "next";
import { publishedPosts } from "@/lib/blogServer";
import { siteUrl } from "@/lib/blogCms";
import { templates } from "@/lib/templates";

export const revalidate = 300;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const posts = await publishedPosts();
  const now = new Date();
  return [
    { url: `${siteUrl}/`, lastModified: now, changeFrequency: "weekly", priority: 1 },
    { url: `${siteUrl}/blog`, lastModified: posts[0]?.updatedAt ? new Date(posts[0].updatedAt) : now, changeFrequency: "daily", priority: 0.8 },
    { url: `${siteUrl}/signup`, changeFrequency: "monthly", priority: 0.6 },
    ...posts.map((p) => ({ url: `${siteUrl}/blog/${p.slug}`, lastModified: new Date(p.updatedAt || p.publishedAt || now), changeFrequency: "monthly" as const, priority: 0.7 })),
    ...templates.map((t) => ({ url: `${siteUrl}/designs/${t.id}`, changeFrequency: "monthly" as const, priority: 0.4 })),
    { url: `${siteUrl}/contact`, changeFrequency: "yearly", priority: 0.4 },
    { url: `${siteUrl}/privacy`, changeFrequency: "yearly", priority: 0.2 },
    { url: `${siteUrl}/terms`, changeFrequency: "yearly", priority: 0.2 },
  ];
}
