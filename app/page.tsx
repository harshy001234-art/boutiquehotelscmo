import type { Metadata } from "next";
import { Button } from "@astryxdesign/core/Button";
import { DESCRIPTION, homeJsonLd, jsonLdScript } from "@/lib/seo";
import { SiteFooter, SiteHeader } from "@/components/SiteHeader";
import { HeroFrame } from "@/components/landing/HeroFrame";
import { HeroTiltHeading } from "@/components/landing/HeroTiltHeading";
import { ScrollReveal } from "@/components/landing/ScrollReveal";
import { PlatformShowcase } from "@/components/landing/PlatformShowcase";
import { SnapSequence } from "@/components/landing/SnapSequence";
import "./landing.css";
import { Designs } from "@/components/landing/SampleGallery";
import { Calculator, EventRadar, Faq, FinalCta, HowItWorks, InboxAudit, Occasions, Pricing, Tools } from "@/components/landing/Sections";

export const metadata: Metadata = {
  title: { absolute: "Direct Bookings & Email Marketing for Boutique Hotels | boutiquehotelscmo" },
  description: DESCRIPTION,
  alternates: { canonical: "/" },
};

export default function Home() {
  return (
    <div className="landing-shell">
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLdScript(homeJsonLd())} />
      <SiteHeader />
      <main>
        <section className="hero-scroll-stage" aria-label="Direct bookings">
        <div className="landing-hero hero-section">
          <span className="badge fade-up hero-badge" style={{ alignSelf: "center", paddingRight: 12 }}>For boutique hotels, inns and B&amp;Bs</span>
          <HeroTiltHeading />
          <p className="lead hero-lead fade-up" style={{ animationDelay: ".16s" }}><span className="hero-lead-line">Stop losing 20% to OTAs. Get one unified inbox for every enquiry,</span> <span className="hero-lead-line">instant online offers, a free hotel booking page, Event Radar, and</span> <span className="hero-lead-line">automated repeat guest emails, all in your voice, zero commission.</span></p>
          <div className="fade-up" style={{ display: "flex", flexWrap: "wrap", gap: 10, justifyContent: "center", animationDelay: ".24s" }}>
            <Button href="/signup" variant="primary" label="Start free trial" />
            <Button href="#calc" label="Calculate savings" />
          </div>
          <span className="muted fade-up" style={{ fontSize: 14, marginTop: -12, animationDelay: ".3s" }}>No Credit Card Required</span>
        </div>
        </section>
        <Occasions />
        <HeroFrame />
        <PlatformShowcase />
        <InboxAudit />
        <EventRadar />
        <Designs />
        <HowItWorks />
        <Calculator />
        <Tools />
        <Pricing />
        <Faq />
        <FinalCta />
        <ScrollReveal />
        <SnapSequence />
      </main>
      <SiteFooter />
    </div>
  );
}
