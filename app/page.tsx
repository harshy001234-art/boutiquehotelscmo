import type { Metadata } from "next";
import Link from "next/link";
import { DESCRIPTION, homeJsonLd, jsonLdScript } from "@/lib/seo";
import { SiteFooter, SiteHeader } from "@/components/SiteHeader";
import { HeroFrame } from "@/components/landing/HeroFrame";
import { Platform } from "@/components/landing/Platform";
import { Designs } from "@/components/landing/SampleGallery";
import { Calculator, EventRadar, Faq, FinalCta, HowItWorks, InboxAudit, Occasions, Pricing, Tools } from "@/components/landing/Sections";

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
          <h1 className="h1 fade-up" style={{ maxWidth: 960, animationDelay: ".08s" }}>Turn unanswered enquiries into direct bookings</h1>
          <p className="lead fade-up" style={{ maxWidth: 660, animationDelay: ".16s" }}>One inbox that answers every enquiry, offers guests accept online, a free hotel page, Event Radar and emails that bring past guests back. All in your voice, all booked direct, no commission.</p>
          <div className="fade-up" style={{ display: "flex", flexWrap: "wrap", gap: 10, justifyContent: "center", animationDelay: ".24s" }}>
            <Link href="/signup" className="btn">Start my 30-day free trial</Link>
          </div>
          <span className="muted fade-up" style={{ fontSize: 14, marginTop: -12, animationDelay: ".3s" }}>No card needed · Nothing is sent without you · <Link href="/signup?audit=1" style={{ color: "var(--ink)", fontWeight: 500, textUnderlineOffset: 3 }}>or see your missed bookings first →</Link></span>
        </section>
        <Occasions />
        <HeroFrame />
        <Platform />
        <InboxAudit />
        <EventRadar />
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
