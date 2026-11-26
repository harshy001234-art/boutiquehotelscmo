import type { Metadata } from "next";
import Link from "next/link";
import { DESCRIPTION, homeJsonLd, jsonLdScript } from "@/lib/seo";
import { SiteFooter, SiteHeader } from "@/components/SiteHeader";
import { HeroFrame } from "@/components/landing/HeroFrame";
import { Platform } from "@/components/landing/Platform";
import { Designs } from "@/components/landing/SampleGallery";
import { Calculator, Faq, FinalCta, HowItWorks, InboxAudit, Occasions, Pricing, Tools } from "@/components/landing/Sections";

export const metadata: Metadata = {
  title: { absolute: "Direct Bookings & Email Marketing for Boutique Hotels | boutiquehotelscmo" },
  description: DESCRIPTION,
  alternates: { canonical: "/" },
};

export default function Home() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLdScript(homeJsonLd())} />
      <SiteHeader />
      <main>
        <section className="container" style={{ paddingTop: 72, display: "flex", flexDirection: "column", alignItems: "center", textAlign: "center", gap: 28 }}>
          <span className="badge fade-up" style={{ alignSelf: "center", paddingRight: 12 }}>For boutique hotels, inns and B&amp;Bs</span>
          <h1 className="h1 fade-up" style={{ maxWidth: 960, animationDelay: ".08s" }}>More direct bookings for your boutique hotel</h1>
          <p className="lead fade-up" style={{ maxWidth: 660, animationDelay: ".16s" }}>Answer every booking enquiry, send offers guests accept in one click, and email past guests when it&apos;s time to come back. All in your own words. No agency, no booking-site commission.</p>
          <div className="fade-up" style={{ display: "flex", flexWrap: "wrap", gap: 10, justifyContent: "center", animationDelay: ".24s" }}>
            <Link href="/signup" className="btn">Start free</Link>
            <Link href="/signup?audit=1" className="btn btn-o">Get my free inbox audit</Link>
          </div>
          <span className="muted fade-up" style={{ fontSize: 14, marginTop: -12, animationDelay: ".3s" }}>Free for 3 days · Your hotel page is always free</span>
        </section>
        <Occasions />
        <HeroFrame />
        <Platform />
        <InboxAudit />
        <Designs />
        <HowItWorks />
        <Calculator />
        <Tools />
        <Pricing />
        <Faq />
        <FinalCta />
      </main>
      <SiteFooter />
    </>
  );
}
