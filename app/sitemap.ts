import type { MetadataRoute } from "next";
import { publishedPosts } from "@/lib/blogServer";
import { siteUrl } from "@/lib/blogCms";
import { templates } from "@/lib/templates";
import { publishedListings } from "@/lib/staysServer";
import { countrySlug, stateSlug } from "@/lib/stays";
import { upcomingEvents } from "@/lib/eventsServer";
import { eventHubs } from "@/lib/eventHubs";

export const revalidate = 300;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const posts = await publishedPosts();
  const stays = await publishedListings().catch(() => []);
  const events = (await upcomingEvents().catch(() => [])).filter((e) => e.at > Date.now());
  const hubs = await eventHubs().catch(() => ({ venues: [], teams: [], cities: [] }));
  const perState = new Map<string, number>();
  const perCountry = new Map<string, number>();
  for (const l of stays) { if (l.country && l.country !== "US") perCountry.set(l.country, (perCountry.get(l.country) || 0) + 1); else perState.set(l.state, (perState.get(l.state) || 0) + 1); }
  const now = new Date();
  return [
    { url: `${siteUrl}/`, lastModified: now, changeFrequency: "weekly", priority: 1 },
    { url: `${siteUrl}/blog`, lastModified: posts[0]?.updatedAt ? new Date(posts[0].updatedAt) : now, changeFrequency: "daily", priority: 0.8 },
    { url: `${siteUrl}/signup`, changeFrequency: "monthly", priority: 0.6 },
    ...posts.map((p) => ({ url: `${siteUrl}/blog/${p.slug}`, lastModified: new Date(p.updatedAt || p.publishedAt || now), changeFrequency: "monthly" as const, priority: 0.7 })),
    ...templates.map((t) => ({ url: `${siteUrl}/designs/${t.id}`, changeFrequency: "monthly" as const, priority: 0.4 })),
    { url: `${siteUrl}/stays`, changeFrequency: "daily" as const, priority: 0.8 },
    ...(events.length ? [{ url: `${siteUrl}/stays/events`, changeFrequency: "daily" as const, priority: 0.7 }] : []),
    ...hubs.venues.map((v) => ({ url: `${siteUrl}/stays/near/${v.slug}`, changeFrequency: "daily" as const, priority: 0.7 })),
    ...hubs.teams.map((t) => ({ url: `${siteUrl}/stays/team/${t.slug}`, changeFrequency: "daily" as const, priority: 0.6 })),
    ...hubs.cities.filter((c) => c.events.length >= 3).map((c) => ({ url: `${siteUrl}/stays/whats-on/${c.slug}`, changeFrequency: "daily" as const, priority: 0.7 })),
    ...events.map((e) => ({ url: `${siteUrl}/stays/events/${e.slug}`, lastModified: new Date(e.updatedAt), changeFrequency: "daily" as const, priority: 0.6 })),
    ...[...perState].filter(([, n]) => n >= 3).map(([st]) => ({ url: `${siteUrl}/stays/${stateSlug(st)}`, changeFrequency: "weekly" as const, priority: 0.7 })),
    ...[...perCountry].filter(([, n]) => n >= 2).map(([cc]) => ({ url: `${siteUrl}/stays/in/${countrySlug(cc)}`, changeFrequency: "weekly" as const, priority: 0.7 })),
    ...stays.map((l) => ({ url: `${siteUrl}/stays/hotel/${l.slug}`, lastModified: new Date(l.updatedAt), changeFrequency: "weekly" as const, priority: 0.7 })),
    { url: `${siteUrl}/guide`, changeFrequency: "monthly" as const, priority: 0.6 },
    { url: `${siteUrl}/contact`, changeFrequency: "yearly", priority: 0.4 },
    { url: `${siteUrl}/privacy`, changeFrequency: "yearly", priority: 0.2 },
    { url: `${siteUrl}/terms`, changeFrequency: "yearly", priority: 0.2 },
  ];
}
