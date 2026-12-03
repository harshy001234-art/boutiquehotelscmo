"use client";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Logo } from "@/components/Logo";
import { templates } from "@/lib/templates";

const Studio = dynamic(() => import("@/components/email/TemplateStudio").then((m) => m.TemplateStudio), {
  ssr: false,
  loading: () => <p className="muted" style={{ padding: 40, textAlign: "center" }}>Laying out the designs…</p>,
});

function useGallery() {
  const [open, setOpen] = useState<string | null>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const router = useRouter();
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!open || !dialog) return;
    dialog.showModal();
    closeRef.current?.focus();
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      dialog.close();
      document.body.style.overflow = prev;
      triggerRef.current?.focus({ preventScroll: true });
    };
  }, [open]);
  const node = open && (
    <dialog ref={dialogRef} className="gallery-overlay landing-gallery-dialog" aria-label="Email designs"
      onCancel={(event) => { event.preventDefault(); setOpen(null); }}>
      <div style={{ position: "sticky", top: 0, zIndex: 5, background: "var(--parch)", borderBottom: "1px solid rgba(0,31,31,.06)" }}>
        <div className="container" style={{ minHeight: 64, display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
          <span onClickCapture={() => { setOpen(null); window.scrollTo({ top: 0 }); }}><Logo href="/" size={19} /></span>
          <button ref={closeRef} type="button" className="btn btn-o btn-sm" onClick={() => setOpen(null)} style={{ border: "1.5px solid var(--ink)" }}>Close ✕</button>
        </div>
      </div>
      <div className="container" style={{ padding: "28px 24px 60px" }}>
        <Studio variant="landing" initialId={open} onClose={() => setOpen(null)} onUse={(t, f) => router.push(`/signup?template=${t.id}${f ? `&font=${f}` : ""}`)} />
      </div>
    </dialog>
  );
  return { show: (trigger: HTMLButtonElement, id?: string) => {
    triggerRef.current = trigger;
    setOpen(id ?? templates[0].id);
  }, node };
}

/** "See a sample email" button that opens the full gallery of designs. */
export function SampleButton({ className = "btn btn-o", style, children = "See a sample email" }: { className?: string; style?: React.CSSProperties; children?: React.ReactNode }) {
  const g = useGallery();
  return <><button type="button" className={className} style={style} onClick={(event) => g.show(event.currentTarget)}>{children}</button>{g.node}</>;
}

/** Landing section: a moving shelf of designs, each opens the gallery. */
export function Designs() {
  const g = useGallery();
  const row = templates.filter((_, i) => i % 3 === 0 || i % 3 === 1).slice(0, 10);
  return (
    <section id="designs" style={{ paddingBottom: 116, display: "flex", flexDirection: "column", gap: 36 }}>
      <div className="container" style={{ display: "flex", flexWrap: "wrap", gap: "20px 48px", justifyContent: "space-between", alignItems: "flex-end" }}>
        <div style={{ display: "flex", flexDirection: "column", gap: 20, flex: "1 1 460px" }}>
          <span className="badge">{templates.length} email designs<span className="dot">→</span></span>
          <h2 className="h2">Designed like a hotel, not a template</h2>
        </div>
        <div style={{ flex: "1 1 320px", maxWidth: 420, display: "flex", flexDirection: "column", gap: 18, alignItems: "flex-start" }}>
          <p className="lead">Letters, postcards, menus, invitations and magazines. Add your photo, choose a font, and it looks like it came from your front desk.</p>
          <button type="button" className="btn" onClick={(event) => g.show(event.currentTarget)}>Browse all {templates.length} designs</button>
        </div>
      </div>
      <div className="marquee-mask" style={{ overflow: "hidden" }}>
        <div className="marquee" style={{ display: "flex", gap: 22, width: "max-content", animationDuration: "90s", padding: "10px 0 18px" }}>
          {[...row, ...row].map((t, i) => (
            <button key={i} type="button" onClick={(event) => g.show(event.currentTarget, t.id)} aria-label={`${t.name} design`} tabIndex={i >= row.length ? -1 : 0} aria-hidden={i >= row.length || undefined}
              style={{ flex: "none", width: 200, border: 0, background: "none", padding: 0, cursor: "pointer", display: "flex", flexDirection: "column", gap: 8, textAlign: "left", font: "inherit", color: "var(--ink)" }}>
              {/* Pre-rendered picture of the design: looks the same, far lighter to scroll past than 20 live emails. */}
              <img src={`/thumbs/${t.id}.webp`} alt="" width={200} height={284} loading="lazy" decoding="async" draggable={false}
                style={{ display: "block", width: 200, height: 284, objectFit: "cover", objectPosition: "top", borderRadius: 14, background: t.p.page, boxShadow: "0 1px 2px rgba(0,0,0,.06), 0 6px 18px rgba(0,31,31,.08)" }} />
              <span style={{ fontSize: 13, fontWeight: 500, paddingLeft: 2 }}>{t.name}</span>
            </button>
          ))}
        </div>
      </div>
      {g.node}
    </section>
  );
}
