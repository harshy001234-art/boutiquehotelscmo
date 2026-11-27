import type { Metadata } from "next";
import { SiteFooter, SiteHeader } from "@/components/SiteHeader";
import { siteUrl } from "@/lib/blogCms";
import { CopyEmail } from "./CopyEmail";
import { ContactForm } from "./ContactForm";
import { faq } from "@/lib/faq";

const EMAIL = "send@boutiquehotelscmo.com";

export const metadata: Metadata = {
  title: "Contact",
  description: "Questions about boutiquehotelscmo, pricing for hotel groups, or help with your account? Email us.",
  alternates: { canonical: `${siteUrl}/contact` },
};

const schema = { "@context": "https://schema.org", "@type": "ContactPage", url: `${siteUrl}/contact`, name: "Contact boutiquehotelscmo", mainEntity: { "@type": "Organization", name: "boutiquehotelscmo", url: siteUrl, email: EMAIL, contactPoint: { "@type": "ContactPoint", contactType: "customer support", email: EMAIL, availableLanguage: "English", areaServed: "US" } } };

export default function ContactPage() {
  return (
    <>
      <SiteHeader />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }} />
      <main className="container" style={{ padding: "64px 24px 104px", display: "flex", flexDirection: "column", gap: 88 }}>
        <div className="grid-2 contact-grid" style={{ gridTemplateColumns: "minmax(0,1.2fr) minmax(0,.8fr)", gap: "clamp(32px,5vw,72px)", alignItems: "start" }}>
          <div style={{ display: "flex", flexDirection: "column", gap: 28 }}>
            <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
              <span className="label">Contact</span>
              <h1 className="h1" style={{ fontSize: "clamp(40px,5vw,64px)" }}>Talk to a real person</h1>
              <p className="lead" style={{ maxWidth: 520 }}>Questions about the product, pricing or your account. Send a message and we&apos;ll reply by email.</p>
            </div>
            <ContactForm />
          </div>

          <aside style={{ position: "sticky", top: 110, background: "var(--ink)", color: "#fff", borderRadius: 28, padding: "clamp(26px,3.5vw,36px)", display: "flex", flexDirection: "column", gap: 20 }}>
            <span style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              <span style={{ fontSize: 12, letterSpacing: ".12em", textTransform: "uppercase", color: "#8fa6a4" }}>Prefer email?</span>
              <a href={`mailto:${EMAIL}`} style={{ fontSize: "clamp(17px,1.6vw,21px)", fontWeight: 500, color: "#fff", textDecoration: "none", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{EMAIL}</a>
            </span>
            <CopyEmail email={EMAIL} dark />
            <span style={{ height: 1, background: "rgba(255,255,255,.12)" }} />
            <a href="/guide" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, background: "rgba(255,255,255,.06)", border: "1px solid rgba(255,255,255,.12)", borderRadius: 16, padding: "14px 16px", color: "#fff", textDecoration: "none" }}>
              <span style={{ display: "flex", flexDirection: "column", gap: 2 }}><b style={{ fontWeight: 500 }}>Studio guide</b><span style={{ fontSize: 13, color: "#b9cbc9" }}>Every feature, step by step, with screenshots</span></span>
              <span aria-hidden>→</span>
            </a>
            <span style={{ display: "flex", flexDirection: "column", gap: 12, fontSize: 14, color: "#b9cbc9" }}>
              {["Hotel groups: pricing for several properties", "Partners: booking engines, PMS and consultants", "Every message is read by a person"].map((t) => <span key={t} style={{ display: "flex", gap: 10 }}><span aria-hidden style={{ color: "var(--meadow)" }}>✓</span>{t}</span>)}
            </span>
          </aside>
        </div>

        <section aria-labelledby="faq-h" style={{ display: "flex", flexDirection: "column", gap: 24, maxWidth: 860 }}>
          <h2 id="faq-h" className="h2" style={{ fontSize: "clamp(30px,3.4vw,42px)" }}>Common questions</h2>
          <div style={{ display: "flex", flexDirection: "column" }}>
            {faq.map(([q, a]) => (
              <details key={q} className="faq-item">
                <summary>{q}<span aria-hidden className="faq-plus">+</span></summary>
                <p>{a}</p>
              </details>
            ))}
          </div>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
