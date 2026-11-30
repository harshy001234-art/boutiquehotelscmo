import type { MetadataRoute } from "next";
import { siteUrl } from "@/lib/blogCms";

export default function robots(): MetadataRoute.Robots {
  const disallow = ["/admin", "/api/", "/dashboard", "/campaigns", "/guests", "/reviews", "/calendar", "/settings", "/templates", "/billing", "/inbox", "/p/", "/hotel-page", "/google", "/welcome", "/events"];
  // Search and AI answer engines are welcome on every public page, so the product can be cited in their answers.
  const answerBots = ["Googlebot", "Bingbot", "GPTBot", "OAI-SearchBot", "ChatGPT-User", "ClaudeBot", "Claude-SearchBot", "Claude-User", "PerplexityBot", "Perplexity-User", "Google-Extended", "Applebot", "Applebot-Extended", "DuckAssistBot"];
  return {
    rules: [{ userAgent: "*", allow: "/", disallow }, { userAgent: answerBots, allow: ["/", "/llms.txt"], disallow }],
    sitemap: `${siteUrl}/sitemap.xml`,
    host: siteUrl,
  };
}
