import type { MetadataRoute } from "next";
import { siteUrl } from "@/lib/blogCms";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: "*", allow: "/", disallow: ["/admin", "/api/", "/dashboard", "/campaigns", "/guests", "/reviews", "/calendar", "/settings", "/templates", "/billing", "/inbox", "/p/", "/hotel-page"] }],
    sitemap: `${siteUrl}/sitemap.xml`,
    host: siteUrl,
  };
}
