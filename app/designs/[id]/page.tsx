import Link from "next/link";
import { notFound } from "next/navigation";
import { TemplateEmail } from "@/components/email/TemplateEmail";
import { Logo } from "@/components/Logo";
import { sampleFor } from "@/lib/templateSamples";
import { templates } from "@/lib/templates";

export function generateStaticParams() { return templates.map((t) => ({ id: t.id })); }

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const t = templates.find((x) => x.id === id);
  return t ? { title: `${t.name} hotel email template`, description: `${t.name}: a free email design for boutique hotels. ${t.mood}`, alternates: { canonical: `/designs/${t.id}` } } : {};
}

export default async function DesignPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const t = templates.find((x) => x.id === id);
  if (!t) notFound();
  const s = sampleFor(t);
  return (
    <div style={{ background: t.p.page, minHeight: "100vh" }}>
      <header className="container design-header">
        <Logo size={18} />
        <Link href={`/signup?template=${t.id}`} className="btn btn-sm">Use this design</Link>
      </header>
      <main className="design-preview">
        <p>{t.name} · sample hotel</p>
        <div data-email><TemplateEmail t={t} c={s.content} brand={s.brand} uid={`d-${t.id}`} /></div>
      </main>
    </div>
  );
}
