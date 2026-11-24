import type { Metadata } from "next";
import { SiteFooter, SiteHeader } from "@/components/SiteHeader";
import { BlogIndex } from "./BlogIndex";

export const metadata: Metadata = {
  title: "Blog: marketing ideas for boutique hotels",
  description: "Email templates, holiday playbooks and plain-spoken advice on winning more direct bookings for boutique hotels.",
};

export default function BlogPage() {
  return (
    <>
      <SiteHeader />
      <BlogIndex />
      <SiteFooter />
    </>
  );
}
