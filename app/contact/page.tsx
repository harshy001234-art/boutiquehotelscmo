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

const topics: [string, string][] = [
  ["Help with your account", "Logging in, sending emails, your guest list or designs."],
  ["Hotel groups", "Pricing and setup for several properties under one brand."],
  ["Partnerships", "Booking engines, PMS providers and hotel consultants."],
];

export default function ContactPage() {
  return (
    <>
      <SiteHeader />
      <main className="container" style={{ padding: "64px 24px 96px", display: "flex", justifyContent: "center" }}>
        <div style={{ width: "100%", maxWidth: 760, display: "flex", flexDirection: "column", gap: 28 }}>
          <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
            <span className="badge">Contact</span>
            <h1 className="h1" style={{ fontSize: "clamp(40px,5vw,64px)" }}>Talk to us</h1>
            <p className="lead" style={{ maxWidth: 560 }}>Questions, feedback or help with your account. Email us and a real person will reply.</p>
          </div>

          <div className="card" style={{ padding: "32px clamp(20px,4vw,40px)", display: "flex", flexWrap: "wrap", gap: 20, alignItems: "center", justifyContent: "space-between", background: "var(--mint)" }}>
            <span style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              <span className="label">Email</span>
              <a href={`mailto:${EMAIL}`} style={{ fontSize: "clamp(20px,2.6vw,28px)", fontWeight: 500, color: "var(--ink)", textDecoration: "none", overflowWrap: "anywhere" }}>{EMAIL}</a>
            </span>
            <span style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
              <a href={`mailto:${EMAIL}`} className="btn">Email us</a>
              <CopyEmail email={EMAIL} />
            </span>
          </div>

          <div className="grid-3">
            {topics.map(([t, d]) => (
              <div key={t} className="card" style={{ padding: 22, display: "flex", flexDirection: "column", gap: 8 }}>
                <span style={{ fontSize: 17, fontWeight: 500 }}>{t}</span>
                <span className="muted" style={{ fontSize: 14, lineHeight: 1.45 }}>{d}</span>
              </div>
            ))}
          </div>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
