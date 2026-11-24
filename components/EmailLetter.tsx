import { WillowArt } from "./WillowArt";

export type LetterContent = {
  subject: string;
  preheader: string;
  eyebrow: string;
  headline: string;
  paragraphs: string[];
  offerTitle?: string;
  offerHeadline?: string;
  offerItems?: [string, string][];
  cta: string;
  ps?: string;
};

export type HotelBrand = {
  name: string;
  town: string;
  address: string;
  signer: string;
  signerRole: string;
  color: string;
};

export const sampleBrand: HotelBrand = {
  name: "The Willow House",
  town: "Healdsburg, California",
  address: "100 Example Lane, Healdsburg, CA",
  signer: "Maya",
  signerRole: "General Manager",
  color: "#5b1a2b",
};

const tiles = [
  { t: "The soaking tubs", d: "Outdoor, steaming, best before breakfast.", icon: "M3 12h18v2a5 5 0 0 1-5 5H8a5 5 0 0 1-5-5zM6 19l-1 2M18 19l1 2M8 12V6a2 2 0 0 1 4 0M14 4c0 1.2 1 1.2 1 2.4M17 4c0 1.2 1 1.2 1 2.4" },
  { t: "Wood-fired dinner", d: "Slow-cooked, local, by the hearth.", icon: "M12 3c3 4 5 6 5 10a5 5 0 0 1-10 0c0-2 1-3 2-4 0 2 1 3 2 3 0-3-1-5 1-9zM5 21h14" },
  { t: "The fire pit", d: "Lit at four in the courtyard.", icon: "M8 21l8-4M16 21l-8-4M12 4c2 3 3 4 3 7a3 3 0 0 1-6 0c0-2 1-3 3-7z" },
];

/** A hotel's email, styled like a printed letter. Used for previews; see lib/emailHtml.ts for the sendable HTML. */
export function EmailLetter({ c, brand = sampleBrand, greeting = "Sarah", writing = false, compact = false, showTiles = true }: { c: LetterContent; brand?: HotelBrand; greeting?: string; writing?: boolean; compact?: boolean; showTiles?: boolean }) {
  const col = brand.color;
  const pad = compact ? 26 : 44;
  const [first, ...restParas] = c.paragraphs;
  return (
    <div style={{ width: "100%", background: "#fbf7f0", color: "#2b2023", fontFamily: "var(--serif)", boxShadow: "0 18px 40px -20px rgba(43,32,35,.35)" }}>
      <div style={{ display: "flex", justifyContent: "space-between", gap: 10, padding: `9px ${compact ? 18 : 28}px`, fontFamily: "var(--sans)", fontSize: 11, color: "#8a7b7e", borderBottom: "1px solid #eee5d8" }}>
        <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{c.preheader}</span>
        <span style={{ textDecoration: "underline", whiteSpace: "nowrap" }}>View in browser</span>
      </div>
      <div style={{ padding: `${compact ? 18 : 28}px ${compact ? 22 : 36}px 0`, display: "flex", flexDirection: "column", alignItems: "center", gap: 6, textAlign: "center" }}>
        <span style={{ fontSize: compact ? 24 : 34, fontStyle: "italic", fontWeight: 500, color: col }}>{brand.name}</span>
        <span style={{ display: "flex", alignItems: "center", gap: 12, width: "100%", fontFamily: "var(--sans)", fontSize: 9.5, letterSpacing: ".26em", color: "#8a7b7e" }}>
          <span style={{ flex: 1, height: 1, background: "#d9c7b4" }} />A LETTER FROM {brand.town.split(",")[0].toUpperCase()}<span style={{ flex: 1, height: 1, background: "#d9c7b4" }} />
        </span>
      </div>
      <div style={{ padding: `${compact ? 12 : 22}px ${compact ? 22 : 36}px 0` }}>
        <WillowArt color={col} height={compact ? 140 : 220} />
      </div>
      {writing ? (
        <div style={{ padding: `22px ${pad}px 30px`, display: "flex", flexDirection: "column", gap: 10 }}>
          <span className="skel" style={{ width: "40%", height: 10 }} />
          <span className="skel" style={{ width: "75%", height: 26 }} />
          <span className="skel" style={{ width: "96%", height: 12 }} />
          <span className="skel" style={{ width: "88%", height: 12 }} />
          <span className="skel" style={{ width: "60%", height: 12 }} />
          <span style={{ fontFamily: "var(--sans)", fontSize: 12, color: "var(--iris)", marginTop: 4 }}>✦ Writing in your voice…</span>
        </div>
      ) : (
        <div className="fade-up">
          <div style={{ padding: `${compact ? 16 : 26}px ${pad}px 8px`, display: "flex", flexDirection: "column", gap: 12 }}>
            <span style={{ fontFamily: "var(--sans)", fontSize: 10, letterSpacing: ".26em", color: "#8d6420" }}>{c.eyebrow.toUpperCase()}</span>
            <span style={{ fontSize: compact ? 28 : 42, fontWeight: 600, lineHeight: 1 }}>{c.headline}</span>
            <span style={{ fontSize: compact ? 16 : 19, fontStyle: "italic", color: col, marginTop: 4 }}>Dear {greeting},</span>
            <p style={{ fontSize: compact ? 15.5 : 18, lineHeight: 1.55, color: "#3e3235" }}>
              <span style={{ float: "left", fontSize: compact ? 44 : 62, lineHeight: 0.82, padding: "6px 8px 0 0", color: col, fontWeight: 600 }}>{first.charAt(0)}</span>
              {first.slice(1)}
            </p>
            {restParas.map((p, i) => <p key={i} style={{ fontSize: compact ? 15.5 : 18, lineHeight: 1.55, color: "#3e3235" }}>{p}</p>)}
          </div>
          {c.offerItems && (
            <div style={{ margin: `${compact ? 14 : 22}px ${pad}px 6px`, borderTop: "1px solid #2b2023", borderBottom: "1px solid #2b2023", padding: "3px 0" }}>
              <div style={{ borderTop: "1px solid #2b2023", borderBottom: "1px solid #2b2023", padding: compact ? "16px 12px" : "22px 18px", display: "flex", flexDirection: "column", alignItems: "center", gap: 12, textAlign: "center" }}>
                {c.offerTitle && <span style={{ fontFamily: "var(--sans)", fontSize: 10, letterSpacing: ".26em", color: "#8d6420" }}>{c.offerTitle.toUpperCase()}</span>}
                {c.offerHeadline && <span style={{ fontSize: compact ? 22 : 28, fontWeight: 600, lineHeight: 1.05, color: col }}>{c.offerHeadline}</span>}
                <div style={{ display: "grid", gridTemplateColumns: `repeat(${c.offerItems.length}, minmax(0,1fr))`, width: "100%", fontFamily: "var(--sans)", fontSize: compact ? 9 : 11, letterSpacing: compact ? ".04em" : ".08em", color: "#3e3235" }}>
                  {c.offerItems.map(([big, small], i) => (
                    <span key={i} style={{ display: "flex", flexDirection: "column", gap: 2, padding: "0 4px", minWidth: 0, borderLeft: i ? "1px solid #d9c7b4" : "none" }}>
                      <b style={{ fontFamily: "var(--serif)", fontSize: compact ? 14 : "clamp(16px,4.2vw,22px)", letterSpacing: 0, fontWeight: 600, lineHeight: 1.15 }}>{big}</b>{small.toUpperCase()}
                    </span>
                  ))}
                </div>
                <span style={{ marginTop: 4, background: col, color: "#fbf7f0", padding: compact ? "11px 20px" : "14px 26px", fontFamily: "var(--sans)", fontSize: 12, letterSpacing: ".18em", fontWeight: 500 }}>{c.cta.toUpperCase()}</span>
                <span style={{ fontSize: compact ? 13.5 : 15, fontStyle: "italic", color: "#8a7b7e" }}>or simply reply to this letter. {brand.signer} reads every one.</span>
              </div>
            </div>
          )}
          {showTiles && !compact && (
            <div style={{ padding: `28px ${pad}px 6px`, display: "flex", flexDirection: "column", gap: 16 }}>
              <span style={{ fontFamily: "var(--sans)", fontSize: 10, letterSpacing: ".26em", color: "#8d6420", textAlign: "center" }}>WHILE YOU&apos;RE HERE</span>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 14 }}>
                {tiles.map((t) => (
                  <div key={t.t} style={{ flex: "1 1 140px", border: "1px solid #e6dccd", padding: "18px 14px", textAlign: "center", display: "flex", flexDirection: "column", alignItems: "center", gap: 6 }}>
                    <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke={col} strokeWidth="1.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={t.icon} /></svg>
                    <span style={{ fontSize: 20, fontStyle: "italic", fontWeight: 500 }}>{t.t}</span>
                    <span style={{ fontSize: 15, lineHeight: 1.35, color: "#5a4c4f" }}>{t.d}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
          <div style={{ padding: `${compact ? 18 : 30}px ${pad}px ${compact ? 22 : 34}px`, display: "flex", justifyContent: "space-between", alignItems: "flex-end", gap: 16 }}>
            <span style={{ fontSize: compact ? 15 : 17, fontStyle: "italic", color: "#3e3235", maxWidth: 280, lineHeight: 1.4 }}>{c.ps ?? `Until then, warmly, from all of us in ${brand.town.split(",")[0]}.`}</span>
            <span style={{ display: "flex", flexDirection: "column", alignItems: "flex-end" }}>
              <span style={{ fontFamily: "'Pinyon Script', cursive", fontSize: compact ? 32 : 42, lineHeight: 1, color: col }}>{brand.signer}</span>
              <span style={{ fontFamily: "var(--sans)", fontSize: 9.5, letterSpacing: ".22em", color: "#8a7b7e" }}>{brand.signerRole.toUpperCase()}</span>
            </span>
          </div>
        </div>
      )}
      <div style={{ background: "#f1e9dc", padding: compact ? "14px 20px" : "22px 36px", textAlign: "center", fontFamily: "var(--sans)", fontSize: 11.5, lineHeight: 1.7, color: "#8a7b7e" }}>
        {!compact && <div style={{ fontFamily: "var(--serif)", fontStyle: "italic", fontSize: 18, color: col, marginBottom: 6 }}>{brand.name}</div>}
        {brand.address}<br />You&apos;re receiving this because you stayed with us. <span style={{ textDecoration: "underline" }}>Unsubscribe</span>
      </div>
    </div>
  );
}
