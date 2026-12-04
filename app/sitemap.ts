import type { MetadataRoute } from "next";
import { publishedPosts } from "@/lib/blogServer";
import { siteUrl } from "@/lib/blogCms";
import { templates } from "@/lib/templates";
import { publishedListings } from "@/lib/staysServer";
import { countrySlug, stateSlug } from "@/lib/stays";
import { upcomingEvents } from "@/lib/eventsServer";
import { eventHubs } from "@/lib/eventHubs";
import { localizedAlternates, localizedPaths, locales } from "@/lib/locales";

// The build environment can omit the production database. Generate the sitemap
// at request time so it reflects the same live inventory as the directories.
export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [posts, stays, allEvents, hubs] = await Promise.all([publishedPosts(), publishedListings(), upcomingEvents(), eventHubs()]);
  const events = allEvents.filter((e) => e.at > Date.now());
  const perState = new Map<string, number>();
  const perCountry = new Map<string, number>();
  for (const l of stays) { if (l.country && l.country !== "US") perCountry.set(l.country, (perCountry.get(l.country) || 0) + 1); else perState.set(l.state, (perState.get(l.state) || 0) + 1); }
  return [
    ...localizedPaths.flatMap((path) => (["en", ...locales] as const).map((locale) => {
      const { canonical, languages } = localizedAlternates(path, locale);
      return { url: canonical, alternates: { languages }, changeFrequency: path === "/" ? "weekly" as const : "daily" as const };
    })),
    { url: `${siteUrl}/blog`, lastModified: posts[0]?.updatedAt ? new Date(posts[0].updatedAt) : undefined, changeFrequency: "daily", priority: 0.8 },
    { url: `${siteUrl}/signup`, changeFrequency: "monthly", priority: 0.6 },
    ...posts.map((p) => ({ url: `${siteUrl}/blog/${p.slug}`, lastModified: p.updatedAt || p.publishedAt || undefined, changeFrequency: "monthly" as const, priority: 0.7 })),
    ...templates.map((t) => ({ url: `${siteUrl}/designs/${t.id}`, changeFrequency: "monthly" as const, priority: 0.4 })),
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
