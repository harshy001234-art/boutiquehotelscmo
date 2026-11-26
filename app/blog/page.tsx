import type { Metadata } from "next";
import { SiteFooter, SiteHeader } from "@/components/SiteHeader";
import { publishedPosts } from "@/lib/blogServer";
import { siteUrl } from "@/lib/blogCms";
import { BlogIndex } from "./BlogIndex";

export const revalidate = 300;

export const metadata: Metadata = {
  title: "Boutique Hotel Marketing Blog: Direct Bookings, Email and Guest Ideas",
  description: "Email templates, holiday playbooks and plain-spoken advice on winning more direct bookings for boutique hotels.",
  alternates: { canonical: `${siteUrl}/blog`, types: { "application/rss+xml": `${siteUrl}/blog/rss.xml` } },
  openGraph: { title: "The boutiquehotelscmo journal", description: "Marketing ideas for boutique hotels.", url: `${siteUrl}/blog`, type: "website" },
};

export default async function BlogPage() {
  const posts = await publishedPosts();
  return (
    <>
      <SiteHeader />
      <BlogIndex posts={posts} />
      <SiteFooter />
    </>
  );
}
