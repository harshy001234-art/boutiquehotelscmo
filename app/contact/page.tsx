import type { Metadata } from "next";
import Link from "next/link";
import { SiteFooter, SiteHeader } from "@/components/SiteHeader";
import { siteUrl } from "@/lib/blogCms";
import { CopyEmail } from "./CopyEmail";
import { ContactForm } from "./ContactForm";
import { faq } from "@/lib/faq";

const EMAIL = "send@boutiquehotelscmo.com";

export const metadata: Metadata = {
  title: "Contact",
  description: "Questions about boutiquehotelscmo, pricing for hotel groups or help with your account? Send a message and a person on our team will reply by email.",
  alternates: { canonical: `${siteUrl}/contact` },
};

const schema = { "@context": "https://schema.org", "@type": "ContactPage", url: `${siteUrl}/contact`, name: "Contact boutiquehotelscmo", mainEntity: { "@type": "Organization", name: "boutiquehotelscmo", url: siteUrl, email: EMAIL, contactPoint: { "@type": "ContactPoint", contactType: "customer support", email: EMAIL, availableLanguage: "English", areaServed: "Worldwide" } } };

export default function ContactPage() {
  const half = Math.ceil(faq.length / 2);
  return (
    <>
      <SiteHeader />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }} />
      <main className="container ct">
        <header className="ct-head">
          <span className="badge">Contact</span>
          <h1>Talk to the team</h1>
          <p>Questions about the product, pricing for several hotels, or help with your account. Every message is read by a person, and we reply by email.</p>
        </header>

        <div className="ct-grid">
          <ContactForm />
          <aside className="ct-side">
            <div className="ct-card ct-mail">
              <span className="ct-eyebrow">Prefer email?</span>
              <a href={`mailto:${EMAIL}`} className="ct-addr">{EMAIL}</a>
              <CopyEmail email={EMAIL} dark />
            </div>
            <div className="ct-card ct-next">
              <span className="ct-eyebrow">What happens next</span>
              <ol>
                <li><b>We read it</b><span>A person on our team, not a bot.</span></li>
                <li><b>We reply by email</b><span>To the address you give us.</span></li>
                <li><b>We help you finish</b><span>Setup, pricing for groups, or a fix.</span></li>
              </ol>
            </div>
            <Link href="/guide" className="ct-card ct-tile">
              <span><b>Studio guide</b><span>Every feature, step by step, with screenshots</span></span>
              <span aria-hidden className="ct-arrow">→</span>
            </Link>
            <Link href="/#pricing" className="ct-card ct-tile">
              <span><b>Plans and pricing</b><span>Free 30-day pilot, then from $39 a month</span></span>
              <span aria-hidden className="ct-arrow">→</span>
            </Link>
          </aside>
        </div>

        <section aria-labelledby="faq-h" className="ct-faq">
          <h2 id="faq-h">Common questions</h2>
          <div className="ct-faq-cols">
            {[faq.slice(0, half), faq.slice(half)].map((col, i) => (
              <div key={i}>
                {col.map(([q, a]) => (
                  <details key={q} className="faq-item">
                    <summary>{q}<span aria-hidden className="faq-plus">+</span></summary>
                    <p>{a}</p>
                  </details>
                ))}
              </div>
            ))}
          </div>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
