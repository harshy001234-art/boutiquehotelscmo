"use client";
import type { LetterContent } from "@/components/EmailLetter";

/** Edit every piece of copy in an email: subject, headline, paragraphs, offer, button and P.S. */
export function TextEditor({ c, onChange, onReset }: { c: LetterContent; onChange: (c: LetterContent) => void; onReset?: () => void }) {
  const set = <K extends keyof LetterContent>(k: K, v: LetterContent[K]) => onChange({ ...c, [k]: v });
  const items = c.offerItems ?? [];
  const row = { display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 } as const;
  const small = { minHeight: 42, padding: "8px 12px", fontSize: 15 } as const;
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
      <label className="field">Subject line<input className="input" style={small} value={c.subject} onChange={(e) => set("subject", e.target.value)} /></label>
      <label className="field">Preview text <span className="muted" style={{ fontWeight: 400, fontSize: 12 }}>shown after the subject in the inbox</span><input className="input" style={small} value={c.preheader} onChange={(e) => set("preheader", e.target.value)} /></label>
      <label className="field">Small label above headline<input className="input" style={small} value={c.eyebrow} onChange={(e) => set("eyebrow", e.target.value)} /></label>
      <label className="field">Headline<textarea className="input" rows={2} style={{ ...small, minHeight: 0 }} value={c.headline} onChange={(e) => set("headline", e.target.value)} /></label>
      {c.paragraphs.map((p, i) => (
        <label key={i} className="field">
          <span style={{ display: "flex", justifyContent: "space-between" }}>Paragraph {i + 1}{c.paragraphs.length > 1 && <button type="button" onClick={() => set("paragraphs", c.paragraphs.filter((_, j) => j !== i))} style={{ border: 0, background: "none", color: "var(--lichen)", cursor: "pointer", fontSize: 12 }}>Remove</button>}</span>
          <textarea className="input" rows={4} style={{ ...small, minHeight: 0 }} value={p} onChange={(e) => set("paragraphs", c.paragraphs.map((x, j) => (j === i ? e.target.value : x)))} />
        </label>
      ))}
      {c.paragraphs.length < 4 && <button type="button" className="btn btn-o btn-sm" style={{ minHeight: 36, alignSelf: "flex-start" }} onClick={() => set("paragraphs", [...c.paragraphs, "A new paragraph."])}>+ Add paragraph</button>}
      <div style={{ borderTop: "1px solid #f0eee8", paddingTop: 12, display: "flex", flexDirection: "column", gap: 12 }}>
        <span className="label">Offer box</span>
        <label className="field">Offer name<input className="input" style={small} value={c.offerTitle ?? ""} onChange={(e) => set("offerTitle", e.target.value)} /></label>
        <label className="field">Offer headline<input className="input" style={small} value={c.offerHeadline ?? ""} onChange={(e) => set("offerHeadline", e.target.value)} /></label>
        <span className="field" style={{ gap: 6 }}>Offer details <span className="muted" style={{ fontWeight: 400, fontSize: 12 }}>big text, then small text</span></span>
        {items.map(([a, b], i) => (
          <div key={i} style={row}>
            <input className="input" style={small} aria-label={`Detail ${i + 1} big text`} value={a} onChange={(e) => set("offerItems", items.map((x, j) => (j === i ? [e.target.value, x[1]] : x)) as [string, string][])} />
            <input className="input" style={small} aria-label={`Detail ${i + 1} small text`} value={b} onChange={(e) => set("offerItems", items.map((x, j) => (j === i ? [x[0], e.target.value] : x)) as [string, string][])} />
          </div>
        ))}
        <label className="field">Button text<input className="input" style={small} value={c.cta} onChange={(e) => set("cta", e.target.value)} /></label>
        <label className="field">P.S. <span className="muted" style={{ fontWeight: 400, fontSize: 12 }}>leave empty to hide</span><input className="input" style={small} value={c.ps ?? ""} onChange={(e) => set("ps", e.target.value || undefined)} /></label>
      </div>
      {onReset && <button type="button" className="btn btn-o btn-sm" style={{ minHeight: 36, alignSelf: "flex-start" }} onClick={onReset}>Reset to original text</button>}
    </div>
  );
}
