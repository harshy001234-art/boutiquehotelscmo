import Link from "next/link";
import { SiteFooter, SiteHeader } from "@/components/SiteHeader";

export type LegalSection = { h: string; p: (string | string[])[] };

/** Shared layout for Privacy and Terms: title, date, contents list and readable sections. */
export function LegalPage({ title, intro, updated, sections }: { title: string; intro: string; updated: string; sections: LegalSection[] }) {
  const id = (h: string) => h.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  return (
    <>
      <SiteHeader />
      <main className="container" style={{ padding: "56px 24px 96px", display: "flex", justifyContent: "center" }}>
        <article style={{ width: "100%", maxWidth: 760, display: "flex", flexDirection: "column", gap: 24 }}>
          <header style={{ display: "flex", flexDirection: "column", gap: 14 }}>
            <span className="badge">Legal</span>
            <h1 className="h1" style={{ fontSize: "clamp(40px,5vw,60px)" }}>{title}</h1>
            <p className="lead">{intro}</p>
            <span className="muted" style={{ fontSize: 14 }}>Last updated {updated}</span>
          </header>
          <nav aria-label="Contents" className="card" style={{ padding: "18px 22px", display: "flex", flexDirection: "column", gap: 8 }}>
            <span className="label">Contents</span>
            <ol style={{ margin: 0, paddingLeft: 20, columns: "2 240px", columnGap: 32, fontSize: 15, lineHeight: 1.8 }}>
              {sections.map((s) => <li key={s.h}><a href={`#${id(s.h)}`} style={{ color: "var(--ink)", textDecoration: "none" }}>{s.h}</a></li>)}
            </ol>
          </nav>
          <div className="prose" style={{ fontSize: 17 }}>
            {sections.map((s, i) => (
              <section key={s.h}>
                <h2 id={id(s.h)} style={{ fontSize: 24 }}>{i + 1}. {s.h}</h2>
                {s.p.map((x, j) => Array.isArray(x)
                  ? <ul key={j}>{x.map((li) => <li key={li}>{li}</li>)}</ul>
                  : <p key={j}>{x}</p>)}
              </section>
            ))}
          </div>
          <div className="card" style={{ padding: 24, display: "flex", flexWrap: "wrap", gap: 12, alignItems: "center", justifyContent: "space-between", background: "var(--mint)" }}>
            <span style={{ fontSize: 17 }}>Questions about this page? Email <a href="mailto:send@boutiquehotelscmo.com" style={{ color: "var(--ink)", fontWeight: 500 }}>send@boutiquehotelscmo.com</a></span>
            <Link href="/contact" className="btn btn-sm">Contact us</Link>
          </div>
        </article>
      </main>
      <SiteFooter />
    </>
  );
}
