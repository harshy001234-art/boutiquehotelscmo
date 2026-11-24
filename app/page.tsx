import Link from "next/link";
import { SiteFooter, SiteHeader } from "@/components/SiteHeader";
import { HeroFrame } from "@/components/landing/HeroFrame";
import { Platform } from "@/components/landing/Platform";
import { Designs, SampleButton } from "@/components/landing/SampleGallery";
import { Calculator, Faq, FinalCta, HowItWorks, Occasions, Pricing, Tools } from "@/components/landing/Sections";

export default function Home() {
  return (
    <>
      <SiteHeader />
      <main>
        <section className="container" style={{ paddingTop: 72, display: "flex", flexDirection: "column", alignItems: "center", textAlign: "center", gap: 28 }}>
          <h1 className="h1" style={{ maxWidth: 960 }}>Marketing that fills your rooms direct</h1>
          <p className="lead" style={{ maxWidth: 640 }}>Join boutique hotels using one studio for emails, social posts and review replies, all in your own voice and sent to the guests who already love you.</p>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 10, justifyContent: "center" }}>
            <Link href="/signup" className="btn">Start free</Link>
            <SampleButton />
          </div>
        </section>
        <Occasions />
        <HeroFrame />
        <Platform />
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
