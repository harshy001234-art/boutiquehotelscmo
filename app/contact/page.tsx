import type { Metadata } from "next";
import { SiteFooter, SiteHeader } from "@/components/SiteHeader";
import { siteUrl } from "@/lib/blogCms";
import { CopyEmail } from "./CopyEmail";

const EMAIL = "send@boutiquehotelscmo.com";

export const metadata: Metadata = {
  title: "Contact",
  description: "Questions about boutiquehotelscmo, pricing for hotel groups, or help with your account? Email us.",
  alternates: { canonical: `${siteUrl}/contact` },
};

const topics: [string, string, string, string][] = [
  ["Help with your account", "Signing in, your inbox, sending emails or your guest list.", "Help with my account", "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21c1-4 4-6 8-6s7 2 8 6"],
  ["Pricing for hotel groups", "Several properties under one brand, or more than 10,000 guests.", "Pricing for our hotel group", "M3 21V8l6-4 6 4v13M15 21V11l6 3v7M7 12h4M7 16h4"],
  ["Partnerships", "Booking engines, PMS providers and hotel consultants.", "Partnership", "M8 12l3 3 5-6M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z"],
];

const schema = { "@context": "https://schema.org", "@type": "ContactPage", url: `${siteUrl}/contact`, name: "Contact boutiquehotelscmo", mainEntity: { "@type": "Organization", name: "boutiquehotelscmo", url: siteUrl, email: EMAIL, contactPoint: { "@type": "ContactPoint", contactType: "customer support", email: EMAIL, availableLanguage: "English", areaServed: "US" } } };

export default function ContactPage() {
  return (
    <>
      <SiteHeader />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }} />
      <main className="container" style={{ padding: "64px 24px 104px" }}>
        <div className="grid-2 contact-grid" style={{ gridTemplateColumns: "minmax(0,1.15fr) minmax(0,.85fr)", gap: "clamp(32px,5vw,72px)", alignItems: "start" }}>
          <div style={{ display: "flex", flexDirection: "column", gap: 32 }}>
            <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
              <span className="label">Contact</span>
              <h1 className="h1" style={{ fontSize: "clamp(40px,5vw,64px)" }}>Talk to a real person</h1>
              <p className="lead" style={{ maxWidth: 520 }}>Questions about the product, pricing or your account. Pick a topic and your email opens with the subject filled in.</p>
            </div>
            <nav aria-label="Contact topics" style={{ display: "flex", flexDirection: "column" }}>
              {topics.map(([t, d, subject, icon]) => (
                <a key={t} href={`mailto:${EMAIL}?subject=${encodeURIComponent(subject)}`} className="contact-row">
                  <span aria-hidden style={{ width: 44, height: 44, borderRadius: 12, background: "#fff", border: "1px solid var(--line)", display: "flex", alignItems: "center", justifyContent: "center", flex: "none" }}>
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="var(--forest)" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d={icon} /></svg>
                  </span>
                  <span style={{ display: "flex", flexDirection: "column", gap: 4, flex: 1 }}>
                    <b style={{ fontSize: 18, fontWeight: 500 }}>{t}</b>
                    <span className="muted" style={{ fontSize: 15, lineHeight: 1.45 }}>{d}</span>
                  </span>
                  <span aria-hidden className="contact-arrow">→</span>
                </a>
              ))}
            </nav>
          </div>

          <aside style={{ position: "sticky", top: 110, background: "var(--ink)", color: "#fff", borderRadius: 28, padding: "clamp(26px,3.5vw,40px)", display: "flex", flexDirection: "column", gap: 22 }}>
            <span style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              <span style={{ fontSize: 12, letterSpacing: ".12em", textTransform: "uppercase", color: "#8fa6a4" }}>Email us</span>
              <a href={`mailto:${EMAIL}`} style={{ fontSize: "clamp(17px,1.6vw,21px)", fontWeight: 500, color: "#fff", textDecoration: "none", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{EMAIL}</a>
            </span>
            <span style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
              <a href={`mailto:${EMAIL}`} className="btn btn-meadow">Write to us</a>
              <CopyEmail email={EMAIL} dark />
            </span>
            <span style={{ height: 1, background: "rgba(255,255,255,.12)" }} />
            <span style={{ display: "flex", flexDirection: "column", gap: 12, fontSize: 15 }}>
              <span style={{ color: "#b9cbc9" }}>Looking for a quick answer?</span>
              <a href="/#faq" className="ft-link">Common questions</a>
              <a href="/#pricing" className="ft-link">Plans and pricing</a>
              <a href="/blog" className="ft-link">Guides on the blog</a>
            </span>
          </aside>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
