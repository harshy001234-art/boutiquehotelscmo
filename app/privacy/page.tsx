import { SiteFooter, SiteHeader } from "@/components/SiteHeader";

export const metadata = { title: "Privacy" };

export default function Page() {
  return (
    <>
      <SiteHeader />
      <main style={{ maxWidth: 760, margin: "0 auto", padding: "56px 24px 80px", display: "flex", flexDirection: "column", gap: 16 }}>
        <h1 className="h2">Privacy</h1>
        <p className="notice">This page is a placeholder. Add your real privacy policy before launch; a lawyer or a reputable policy generator can help.</p>
      </main>
      <SiteFooter />
    </>
  );
}
