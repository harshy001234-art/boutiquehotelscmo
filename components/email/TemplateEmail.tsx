import type { CSSProperties, ReactNode } from "react";
import { withAccent } from "@/lib/brand";
import type { HotelBrand, LetterContent } from "@/components/EmailLetter";
import { filterCss, type Photo } from "@/lib/photos";
import { fontById, handFont, scriptFont, type FontPair, type Palette, type Template } from "@/lib/templates";
import { Scene, Vignette, type VignetteId } from "./Scenes";

export type Slot = { key: string; idx: number; aspect: number };
type Props = {
  t: Template; c: LetterContent; brand: HotelBrand;
  fontId?: string; accent?: string; photos?: Photo[];
  greeting?: string; bookingUrl?: string; websiteUrl?: string; uid?: string;
  mode?: "preview" | "export"; baked?: Record<string, string>; collect?: Slot[];
};

const LBL = "'DM Sans',Helvetica,Arial,sans-serif";

/** Which photo fills slot idx, and how it is framed. Extra slots reuse the first photo with a different crop. */
export function resolveSlot(photos: Photo[] | undefined, idx: number) {
  const own = photos?.[idx];
  if (own) return { photo: own, zoom: own.zoom, x: own.x, y: own.y, vignette: undefined as VignetteId | undefined };
  const base = photos?.[0];
  const crops = [{ zoom: 1, x: 50, y: 50 }, { zoom: 1.7, x: 20, y: 70 }, { zoom: 1.8, x: 85, y: 40 }, { zoom: 1.5, x: 50, y: 85 }];
  const k = crops[idx % crops.length];
  if (base) return { photo: base, zoom: Math.max(base.zoom, k.zoom), x: k.x, y: k.y, vignette: undefined };
  const vignettes: VignetteId[] = ["room", "table", "morning"];
  return { photo: null, zoom: 1, x: 50, y: 50, vignette: idx > 0 ? vignettes[(idx - 1) % 3] : undefined };
}

type Ctx = {
  t: Template; p: Palette; f: FontPair; c: LetterContent; b: HotelBrand;
  greet: string; book: string; site: string; unsub: string; exp: boolean;
  img: (idx: number, aspect: number, style?: CSSProperties) => ReactNode;
};

export function TemplateEmail({ t, c, brand, fontId, accent, photos, greeting = "Sarah", bookingUrl = "#", websiteUrl, uid = "t", mode = "preview", baked, collect }: Props) {
  const p: Palette = withAccent(t.p, accent);
  const f = fontById(fontId ?? t.font);
  const exp = mode === "export";
  const img = (idx: number, aspect: number, style: CSSProperties = {}) => {
    const key = `${idx}-${aspect.toFixed(3)}`;
    collect?.push({ key, idx, aspect });
    if (exp) return <img src={baked?.[key] ?? ""} alt={brand.name} width={600} style={{ display: "block", width: "100%", height: "auto", border: 0, ...style }} />;
    const s = resolveSlot(photos, idx);
    return (
      <div style={{ position: "relative", width: "100%", paddingTop: `${100 / aspect}%`, overflow: "hidden", background: p.soft, ...style }}>
        {s.photo ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={s.photo.src} alt="" style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover", objectPosition: `${s.x}% ${s.y}%`, transform: `scale(${s.zoom})`, transformOrigin: `${s.x}% ${s.y}%`, filter: filterCss(s.photo) }} />
        ) : (
          <div style={{ position: "absolute", inset: 0 }}>{s.vignette ? <Vignette id={s.vignette} p={p} /> : <Scene id={t.scene} p={p} uid={`${uid}-${idx}`} />}</div>
        )}
      </div>
    );
  };
  const ctx: Ctx = { t, p, f, c, b: brand, greet: exp ? "{{first_name}}" : greeting, book: exp ? bookingUrl || "#" : "#", site: exp ? websiteUrl || bookingUrl || "#" : "#", unsub: exp ? "{{unsubscribe_url}}" : "#", exp, img };
  const L = layouts[t.layout];
  return (
    <table role="presentation" width="100%" cellPadding={0} cellSpacing={0} style={{ background: p.page }}>
      <tbody><tr><td align="center" style={{ padding: "22px 10px" }}>
        <table role="presentation" width="100%" cellPadding={0} cellSpacing={0} style={{ maxWidth: 600, tableLayout: "fixed", background: p.paper, border: `1px solid ${p.line}`, borderRadius: 14, overflow: "hidden" }}>
          <tbody><tr><td style={{ color: p.ink, fontFamily: f.body, textAlign: "left", WebkitFontSmoothing: "antialiased", overflowWrap: "anywhere" }}>
            <L {...ctx} />
          </td></tr></tbody>
        </table>
      </td></tr></tbody>
    </table>
  );
}

/* ---------- shared bits ---------- */
const Para = ({ children, style }: { children: ReactNode; style?: CSSProperties }) => <p style={{ margin: "0 0 16px", fontSize: 16, lineHeight: 1.65, ...style }}>{children}</p>;
const Label = ({ children, color, style }: { children: ReactNode; color: string; style?: CSSProperties }) => <div style={{ fontFamily: LBL, fontSize: 11, letterSpacing: ".22em", textTransform: "uppercase", color, ...style }}>{children}</div>;
function Btn({ x, label, bg, color, border, radius = 0, font = LBL }: { x: Ctx; label: string; bg: string; color: string; border?: string; radius?: number; font?: string }) {
  return <a href={x.book} style={{ display: "inline-block", background: bg, color, border: border ? `1.5px solid ${border}` : "0", padding: "13px 20px", fontFamily: font, fontSize: 14, lineHeight: 1.35, letterSpacing: ".02em", fontWeight: 650, textDecoration: "none", borderRadius: radius || 6 }}>{label}</a>;
}
function Items({ x, big = 24, color, divider, font }: { x: Ctx; big?: number; color: string; divider: string; font?: string }) {
  const items = x.c.offerItems ?? [];
  if (!items.length) return null;
  return (
    <table role="presentation" width="100%" cellPadding={0} cellSpacing={0} style={{ borderCollapse: "collapse" }}><tbody><tr>
      {items.map(([a, b], i) => (
        <td key={i} width={`${Math.floor(100 / items.length)}%`} align="center" style={{ padding: "2px 6px", borderLeft: i ? `1px solid ${divider}` : "0", verticalAlign: "top" }}>
          <div style={{ fontFamily: font ?? x.f.head, fontSize: big, color, lineHeight: 1.15, fontWeight: x.f.headWeight }}>{a}</div>
          <div style={{ fontFamily: LBL, fontSize: 10, letterSpacing: ".14em", textTransform: "uppercase", color: x.p.muted, marginTop: 5 }}>{b}</div>
        </td>
      ))}
    </tr></tbody></table>
  );
}
function Foot({ x, bg, color, align = "center" }: { x: Ctx; bg?: string; color?: string; align?: "center" | "left" }) {
  const col = color ?? x.p.muted;
  return (
    <div style={{ background: bg ?? x.p.soft, padding: "23px 20px 27px", borderTop: `1px solid ${x.p.line}`, textAlign: align, fontFamily: LBL, fontSize: 13, lineHeight: 1.55, color: col }}>
      <div style={{ fontFamily: x.f.head, fontSize: 19, color: x.p.ink, marginBottom: 4, fontWeight: x.f.headWeight }}>{x.b.name}</div>
      <div style={{ marginBottom: 9 }}>{x.b.address}</div>
      <div style={{ marginBottom: 8 }}>You&apos;re receiving this because you stayed with us or asked to hear from us.</div>
      <a href={x.site} style={{ color: col, fontWeight: 600, textDecoration: "underline" }}>Hotel website</a> &nbsp;·&nbsp; <a href={x.unsub} style={{ color: col, textDecoration: "underline" }}>Unsubscribe</a>
    </div>
  );
}
const H = ({ x, size, children, style }: { x: Ctx; size: number; children: ReactNode; style?: CSSProperties }) => (
  <h1 style={{ margin: 0, fontFamily: x.f.head, fontWeight: x.f.headWeight, fontSize: size, lineHeight: 1.08, letterSpacing: x.f.caps ? ".04em" : "-0.01em", color: x.p.ink, ...style }}>{children}</h1>
);
const initials = (n: string) => n.replace(/^the\s+/i, "").split(/\s+|&/).filter(Boolean).slice(0, 2).map((w) => w[0]).join("").toUpperCase();
const townOnly = (b: HotelBrand) => { const t = b.town.split(",")[0].trim(); return t.charAt(0).toUpperCase() + t.slice(1); };

/* ---------- 10 layouts ---------- */
const layouts: Record<Template["layout"], (x: Ctx) => ReactNode> = {
  letter: (x) => {
    const { p, f, c, b } = x;
    const [first, ...rest] = c.paragraphs;
    return (
      <>
        <div style={{ padding: "34px 40px 22px", textAlign: "center" }}>
          <div style={{ fontFamily: f.head, fontStyle: "italic", fontSize: 32, color: p.accent, fontWeight: f.headWeight }}>{b.name}</div>
          <table role="presentation" width="100%" cellPadding={0} cellSpacing={0} style={{ marginTop: 8 }}><tbody><tr>
            <td style={{ borderTop: `1px solid ${p.line}` }} />
            <td width="65%" style={{ padding: "0 8px" }}><Label color={p.muted} style={{ fontSize: 10 }}>A letter from {townOnly(b)}</Label></td>
            <td style={{ borderTop: `1px solid ${p.line}` }} />
          </tr></tbody></table>
        </div>
        <div style={{ padding: "0 40px" }}>{x.img(0, 3 / 2, { border: `1px solid ${p.line}` })}</div>
        <div style={{ padding: "34px 48px 8px" }}>
          <Label color={p.accent} style={{ fontSize: 10, marginBottom: 12 }}>{c.eyebrow}</Label>
          <H x={x} size={36} style={{ marginBottom: 20 }}>{c.headline}</H>
          <Para style={{ fontStyle: "italic", color: p.accent, fontFamily: f.head, fontSize: 20 }}>Dear {x.greet},</Para>
          <Para><span style={{ float: "left", fontFamily: f.head, fontSize: 58, lineHeight: 0.85, padding: "6px 8px 0 0", color: p.accent }}>{first?.charAt(0)}</span>{first?.slice(1)}</Para>
          {rest.map((r, i) => <Para key={i}>{r}</Para>)}
        </div>
        {c.offerItems && (
          <div style={{ margin: "12px 40px 0", borderTop: `3px double ${p.ink}`, borderBottom: `3px double ${p.ink}`, padding: "26px 16px", textAlign: "center" }}>
            {c.offerTitle && <Label color={p.accent} style={{ fontSize: 10, marginBottom: 10 }}>{c.offerTitle}</Label>}
            {c.offerHeadline && <div style={{ fontFamily: f.head, fontSize: 26, color: p.accent, lineHeight: 1.15, fontWeight: f.headWeight, marginBottom: 18 }}>{c.offerHeadline}</div>}
            <Items x={x} big={22} color={p.ink} divider={p.line} />
            <div style={{ marginTop: 22 }}><Btn x={x} label={c.cta} bg={p.accent} color={p.onAccent} /></div>
            <div style={{ fontStyle: "italic", fontSize: 14, color: p.muted, marginTop: 14 }}>or simply reply to this letter. {b.signer} reads every one.</div>
          </div>
        )}
        <table role="presentation" width="100%" cellPadding={0} cellSpacing={0} style={{ margin: "30px 0 34px" }}><tbody><tr>
          <td width="50%" style={{ fontStyle: "italic", fontSize: 15, color: p.muted, verticalAlign: "bottom", padding: "0 10px 0 23px" }}>Until then, warmly,<br />from all of us in {townOnly(b)}.</td>
          <td width="50%" align="right" style={{ padding: "0 23px 0 10px", verticalAlign: "bottom" }}><div style={{ fontFamily: scriptFont, fontSize: b.signer.length > 8 ? 30 : 37, color: p.accent, lineHeight: 1.1 }}>{b.signer}</div><Label color={p.muted} style={{ fontSize: 9 }}>{b.signerRole}</Label></td>
        </tr></tbody></table>
        {c.ps && <div style={{ padding: "0 48px 28px", fontSize: 14, color: p.muted, fontStyle: "italic" }}>P.S. {c.ps}</div>}
        <Foot x={x} />
      </>
    );
  },

  hero: (x) => {
    const { p, f, c, b } = x;
    return (
      <>
        <div style={{ padding: "22px 32px", textAlign: "center" }}><Label color={p.ink} style={{ fontSize: 12, letterSpacing: ".34em", fontFamily: f.head }}>{b.name}</Label></div>
        {x.img(0, 4 / 3)}
        <div style={{ background: p.accent, color: p.onAccent, padding: "40px 44px 44px", textAlign: "center" }}>
          <Label color={p.onAccent} style={{ opacity: 0.8, marginBottom: 14 }}>{c.eyebrow} · {townOnly(b)}</Label>
          <H x={x} size={42} style={{ color: p.onAccent, marginBottom: 18 }}>{c.headline}</H>
          <div style={{ fontSize: 17, lineHeight: 1.55, opacity: 0.92, maxWidth: 440, margin: "0 auto 26px" }}>{c.offerHeadline ?? c.preheader}</div>
          <Btn x={x} label={c.cta} bg={p.onAccent} color={p.accent} radius={2} />
        </div>
        <div style={{ padding: "40px 52px 10px" }}>
          <Para style={{ fontSize: 17 }}>Dear {x.greet},</Para>
          {c.paragraphs.map((r, i) => <Para key={i}>{r}</Para>)}
        </div>
        {c.offerItems && <div style={{ margin: "10px 44px 0", padding: "26px 0", borderTop: `1px solid ${p.line}`, borderBottom: `1px solid ${p.line}` }}><Items x={x} big={30} color={p.accent} divider={p.line} /></div>}
        <div style={{ padding: "30px 52px 36px" }}>
          <div style={{ fontFamily: f.head, fontSize: 22, color: p.ink }}>{b.signer}</div>
          <div style={{ fontSize: 13, color: p.muted }}>{b.signerRole}, {b.name}</div>
        </div>
        <Foot x={x} />
      </>
    );
  },

  editorial: (x) => {
    const { p, f, c, b } = x;
    const [first, ...rest] = c.paragraphs;
    return (
      <>
        <div style={{ padding: "22px 36px 0" }}>
          <table role="presentation" width="100%" cellPadding={0} cellSpacing={0}><tbody><tr>
            <td><Label color={p.muted} style={{ fontSize: 10 }}>No. 12 · {c.eyebrow}</Label></td>
            <td align="right"><Label color={p.muted} style={{ fontSize: 10 }}>{townOnly(b)}</Label></td>
          </tr></tbody></table>
          <div style={{ borderTop: `3px solid ${p.ink}`, borderBottom: `1px solid ${p.ink}`, margin: "12px 0 0", padding: "14px 0 12px", textAlign: "center" }}>
            <div style={{ fontFamily: f.head, fontSize: 40, letterSpacing: ".06em", textTransform: "uppercase", fontWeight: f.headWeight, color: p.ink, lineHeight: 1 }}>{b.name}</div>
          </div>
        </div>
        <div style={{ padding: "34px 36px 22px", textAlign: "center" }}>
          <Label color={p.accent} style={{ marginBottom: 14 }}>The {c.eyebrow} issue</Label>
          <H x={x} size={46} style={{ fontStyle: "italic" }}>{c.headline}</H>
        </div>
        <div style={{ padding: "0 36px" }}>{x.img(0, 3 / 2)}<div style={{ fontStyle: "italic", fontSize: 13, color: p.muted, padding: "8px 0 0" }}>Above: {b.name}, {townOnly(b)}.</div></div>
        <table role="presentation" width="100%" cellPadding={0} cellSpacing={0} style={{ marginBottom: 6 }}><tbody><tr>
          <td width="50%" style={{ verticalAlign: "top", padding: "26px 14px 0 36px" }}><Para style={{ fontSize: 15 }}><b style={{ fontFamily: LBL, fontSize: 11, letterSpacing: ".16em" }}>DEAR {x.greet.toUpperCase()} — </b>{first}</Para></td>
          <td width="50%" style={{ verticalAlign: "top", padding: "26px 36px 0 14px", borderLeft: `1px solid ${p.line}` }}>{rest.map((r, i) => <Para key={i} style={{ fontSize: 15 }}>{r}</Para>)}{c.ps && <Para style={{ fontSize: 15, fontStyle: "italic", color: p.muted }}>{c.ps}</Para>}</td>
        </tr></tbody></table>
        {c.offerHeadline && (
          <div style={{ margin: "16px 36px 0", padding: "26px 10px", borderTop: `1px solid ${p.ink}`, borderBottom: `1px solid ${p.ink}`, textAlign: "center" }}>
            <div style={{ fontFamily: f.head, fontSize: 30, fontStyle: "italic", lineHeight: 1.2, color: p.ink }}>&ldquo;{c.offerHeadline}&rdquo;</div>
            {c.offerItems && <Label color={p.muted} style={{ marginTop: 14, fontSize: 10 }}>{c.offerItems.map(([a, bb]) => `${a} ${bb}`).join("  ·  ")}</Label>}
          </div>
        )}
        <div style={{ padding: "30px 36px 38px", textAlign: "center" }}><Btn x={x} label={c.cta} bg={p.accent} color={p.onAccent} /></div>
        <Foot x={x} bg={p.paper} />
      </>
    );
  },

  postcard: (x) => {
    const { p, f, c, b } = x;
    return (
      <div style={{ background: p.soft, padding: "26px 22px 0" }}>
        <div style={{ background: "#ffffff", padding: 14, boxShadow: "0 10px 30px rgba(0,0,0,.08)" }}>
          {x.img(0, 3 / 2)}
          <div style={{ fontFamily: f.head, fontSize: 28, color: p.accent, textAlign: "center", padding: "14px 0 4px", letterSpacing: ".04em" }}>Greetings from {townOnly(b)}</div>
        </div>
        <div style={{ background: p.paper, marginTop: 18, padding: "26px 26px 24px", border: `1px solid ${p.line}` }}>
          <table role="presentation" width="100%" cellPadding={0} cellSpacing={0}><tbody><tr>
            <td width="58%" style={{ verticalAlign: "top", paddingRight: 18, borderRight: `1px solid ${p.line}` }}>
              <div style={{ fontFamily: handFont, fontSize: 24, lineHeight: 1.3, color: p.ink }}>Dear {x.greet},<br />{c.paragraphs[0]}</div>
              <div style={{ fontFamily: handFont, fontSize: 26, color: p.accent, marginTop: 12 }}>— {b.signer}</div>
            </td>
            <td width="42%" style={{ verticalAlign: "top", paddingLeft: 18 }}>
              <div style={{ float: "right", width: 64, height: 78, border: `2px dashed ${p.accent}`, padding: 4, textAlign: "center" }}>
                <div style={{ background: p.accent, color: p.onAccent, height: "100%", fontFamily: f.head, fontSize: 22, lineHeight: "70px" }}>{initials(b.name)}</div>
              </div>
              <div style={{ clear: "both", paddingTop: 22 }} />
              {[x.greet === "{{first_name}}" ? "{{first_name}}" : "Sarah Kim", `A friend of ${b.name}`, "Somewhere you'd rather leave"].map((l) => <div key={l} style={{ borderBottom: `1px solid ${p.line}`, fontFamily: handFont, fontSize: 19, padding: "8px 0 2px", color: p.muted }}>{l}</div>)}
            </td>
          </tr></tbody></table>
        </div>
        <div style={{ padding: "34px 24px 30px", textAlign: "center" }}>
          <Label color={p.accent} style={{ marginBottom: 10 }}>{c.offerTitle ?? c.eyebrow}</Label>
          <H x={x} size={32} style={{ marginBottom: 14 }}>{c.offerHeadline ?? c.headline}</H>
          {c.paragraphs.slice(1).map((r, i) => <Para key={i} style={{ color: p.muted, maxWidth: 460, margin: "0 auto 16px" }}>{r}</Para>)}
          <div style={{ margin: "18px 0 22px" }}><Items x={x} big={24} color={p.ink} divider={p.line} /></div>
          <Btn x={x} label={c.cta} bg={p.accent} color={p.onAccent} radius={30} />
        </div>
        <div style={{ margin: "0 -22px" }}><Foot x={x} bg={p.paper} /></div>
      </div>
    );
  },

  minimal: (x) => {
    const { p, f, c, b } = x;
    return (
      <>
        <div style={{ padding: "44px 56px 0" }}>
          <Label color={p.ink} style={{ fontSize: 11, letterSpacing: ".3em" }}>{b.name}</Label>
          <div style={{ width: 32, borderTop: `1px solid ${p.ink}`, margin: "18px 0 40px" }} />
          <Label color={p.muted} style={{ fontSize: 10, marginBottom: 14 }}>{c.eyebrow}</Label>
          <H x={x} size={36} style={{ fontWeight: f.headWeight === 600 ? 500 : f.headWeight, marginBottom: 36 }}>{c.headline}</H>
        </div>
        <div style={{ padding: "0 56px" }}>{x.img(0, 16 / 10)}</div>
        <div style={{ padding: "38px 56px 6px", color: p.ink }}>
          <Para style={{ color: p.muted }}>{x.greet},</Para>
          {c.paragraphs.map((r, i) => <Para key={i} style={{ color: p.muted }}>{r}</Para>)}
        </div>
        {c.offerItems && (
          <div style={{ padding: "8px 56px 6px" }}>
            {c.offerItems.map(([a, bb], i) => <div key={i} style={{ borderTop: `1px solid ${p.line}`, padding: "13px 0", fontSize: 15 }}><span style={{ display: "inline-block", width: 120, fontFamily: f.head, fontSize: 18 }}>{a}</span><span style={{ color: p.muted }}>{bb}</span></div>)}
            <div style={{ borderTop: `1px solid ${p.line}` }} />
          </div>
        )}
        <div style={{ padding: "30px 56px 48px" }}>
          <a href={x.book} style={{ fontFamily: LBL, fontSize: 13, letterSpacing: ".16em", textTransform: "uppercase", color: p.ink, textDecoration: "none", borderBottom: `1.5px solid ${p.ink}`, paddingBottom: 4, fontWeight: 600 }}>{c.cta} →</a>
          <div style={{ marginTop: 40, fontSize: 14, color: p.muted }}>{b.signer}<br />{b.signerRole}</div>
        </div>
        <Foot x={x} bg={p.paper} align="left" />
      </>
    );
  },

  invitation: (x) => {
    const { p, f, c, b } = x;
    return (
      <div style={{ padding: 16 }}>
        <div style={{ border: `1px solid ${p.accent}`, padding: 5 }}>
          <div style={{ border: `1px solid ${p.accent}`, padding: "40px 36px 36px", textAlign: "center" }}>
            <div style={{ width: 66, height: 66, borderRadius: "50%", border: `1px solid ${p.accent}`, margin: "0 auto 20px", fontFamily: f.head, fontSize: 24, lineHeight: "66px", color: p.accent, letterSpacing: ".06em" }}>{initials(b.name)}</div>
            <Label color={p.muted} style={{ fontSize: 10, lineHeight: 1.9 }}>{b.name}<br />requests the pleasure of your company</Label>
            <H x={x} size={40} style={{ margin: "22px 0 18px", color: p.ink }}>{c.headline}</H>
            <div style={{ color: p.accent, fontSize: 16, letterSpacing: ".6em", marginBottom: 26 }}>— ✦ —</div>
            <div style={{ width: "62%", margin: "0 auto" }}>{x.img(0, 4 / 5, { borderRadius: "999px 999px 0 0" })}</div>
            <div style={{ maxWidth: 420, margin: "30px auto 0" }}>
              <Para style={{ fontStyle: "italic", fontFamily: f.head, fontSize: 20, color: p.accent }}>Dear {x.greet},</Para>
              {c.paragraphs.map((r, i) => <Para key={i} style={{ color: p.ink }}>{r}</Para>)}
            </div>
            {c.offerItems && (
              <table role="presentation" cellPadding={0} cellSpacing={0} style={{ margin: "18px auto 26px", borderTop: `1px solid ${p.line}` }}><tbody>
                {c.offerItems.map(([a, bb], i) => <tr key={i}><td style={{ padding: "11px 18px", borderBottom: `1px solid ${p.line}`, textAlign: "right" }}><Label color={p.muted} style={{ fontSize: 10 }}>{bb}</Label></td><td style={{ padding: "11px 18px", borderBottom: `1px solid ${p.line}`, textAlign: "left", fontFamily: f.head, fontSize: 20, color: p.ink }}>{a}</td></tr>)}
              </tbody></table>
            )}
            <Btn x={x} label={c.cta} bg="transparent" color={p.accent} border={p.accent} />
            <div style={{ fontStyle: "italic", fontSize: 14, color: p.muted, marginTop: 18 }}>Kindly reply to this email. {b.signer} keeps the list.</div>
          </div>
        </div>
        <div style={{ marginTop: 16 }}><Foot x={x} bg={p.paper} /></div>
      </div>
    );
  },

  menu: (x) => {
    const { p, f, c, b } = x;
    return (
      <>
        <div style={{ padding: "38px 40px 22px", textAlign: "center" }}>
          <div style={{ fontFamily: f.head, fontSize: 30, letterSpacing: ".08em", color: p.ink, fontWeight: f.headWeight }}>{b.name}</div>
          <div style={{ color: p.accent, fontSize: 13, letterSpacing: ".5em", margin: "10px 0 6px" }}>❧ ❧ ❧</div>
          <Label color={p.muted} style={{ fontSize: 10 }}>{townOnly(b)} · {c.eyebrow}</Label>
        </div>
        {x.img(0, 21 / 9)}
        <div style={{ padding: "36px 54px 8px", textAlign: "center" }}>
          <H x={x} size={36} style={{ fontStyle: "italic", marginBottom: 20 }}>{c.headline}</H>
          {c.paragraphs.map((r, i) => <Para key={i} style={{ color: p.muted }}>{i === 0 ? `Dear ${x.greet}, ${r.charAt(0).toLowerCase()}${r.slice(1)}` : r}</Para>)}
        </div>
        <div style={{ margin: "12px 22px 0", padding: "20px 15px", background: p.soft, textAlign: "center" }}>
          <Label color={p.accent} style={{ marginBottom: 6 }}>{c.offerTitle ?? "The offer"}</Label>
          {c.offerHeadline && <div style={{ fontFamily: f.head, fontSize: 21, fontStyle: "italic", color: p.ink, marginBottom: 16 }}>{c.offerHeadline}</div>}
          <table role="presentation" width="100%" cellPadding={0} cellSpacing={0}><tbody>
            {(c.offerItems ?? []).map(([a, bb], i) => (
              <tr key={i}>
                <td width="63%" style={{ padding: "9px 5px 3px 0", fontFamily: f.head, fontSize: 17, color: p.ink, textAlign: "left" }}>{bb}</td>
                <td width="7%" style={{ borderBottom: `2px dotted ${p.line}` }} />
                <td width="30%" style={{ padding: "9px 0 3px 5px", fontFamily: f.head, fontSize: 18, color: p.accent, textAlign: "right", fontWeight: f.headWeight }}>{a}</td>
              </tr>
            ))}
          </tbody></table>
        </div>
        <div style={{ padding: "30px 54px 14px", textAlign: "center" }}><Btn x={x} label={c.cta} bg={p.accent} color={p.onAccent} /></div>
        <div style={{ padding: "16px 54px 34px", textAlign: "center" }}><div style={{ fontFamily: scriptFont, fontSize: 36, color: p.accent }}>{b.signer}</div><Label color={p.muted} style={{ fontSize: 9 }}>{b.signerRole}</Label></div>
        <Foot x={x} />
      </>
    );
  },

  split: (x) => {
    const { p, f, c, b } = x;
    return (
      <>
        <table role="presentation" className="email-split-masthead" width="100%" cellPadding={0} cellSpacing={0} style={{ background: p.accent }}><tbody><tr>
          <td style={{ padding: "16px 26px" }}><span style={{ fontFamily: f.head, fontSize: 18, color: p.onAccent, letterSpacing: ".04em" }}>{b.name}</span></td>
          <td align="right" style={{ padding: "16px 26px" }}><Label color={p.onAccent} style={{ opacity: 0.75, fontSize: 10 }}>{townOnly(b)}</Label></td>
        </tr></tbody></table>
        <table role="presentation" width="100%" cellPadding={0} cellSpacing={0}><tbody><tr>
          <td width="46%" style={{ verticalAlign: "top" }}>{x.img(0, 3 / 4)}</td>
          <td width="54%" style={{ verticalAlign: "middle", padding: "26px 28px" }}>
            <Label color={p.accent} style={{ fontSize: 10, marginBottom: 12 }}>{c.eyebrow}</Label>
            <H x={x} size={30} style={{ marginBottom: 14 }}>{c.headline}</H>
            <Para style={{ fontSize: 15, color: p.muted }}>{c.offerHeadline}</Para>
            <Btn x={x} label={c.cta} bg={p.accent} color={p.onAccent} radius={4} />
          </td>
        </tr></tbody></table>
        <div style={{ padding: "36px 40px 8px" }}>
          <Para>Hi {x.greet},</Para>
          {c.paragraphs.map((r, i) => <Para key={i} style={{ color: p.muted }}>{r}</Para>)}
        </div>
        {c.offerItems && (
          <div style={{ padding: "8px 32px 0" }}><table role="presentation" width="100%" cellPadding={0} cellSpacing={0} style={{ tableLayout: "fixed" }}><tbody><tr>
            {c.offerItems.map(([a, bb], i) => <td key={i} width="33%" style={{ padding: "0 8px" }}><div style={{ background: p.soft, padding: "20px 10px", textAlign: "center" }}><div style={{ fontFamily: f.head, fontSize: 24, color: p.accent, fontWeight: f.headWeight }}>{a}</div><Label color={p.muted} style={{ fontSize: 9, marginTop: 6 }}>{bb}</Label></div></td>)}
          </tr></tbody></table></div>
        )}
        <div style={{ padding: "30px 40px 36px", fontSize: 14, color: p.muted }}><b style={{ color: p.ink, fontWeight: 600 }}>{b.signer}</b> · {b.signerRole}{c.ps ? <><br /><br />P.S. {c.ps}</> : null}</div>
        <Foot x={x} />
      </>
    );
  },

  gallery: (x) => {
    const { p, f, c, b } = x;
    const caps = (c.offerItems ?? [["Stay", ""], ["Eat", ""], ["Wander", ""]]).map(([a, bb]) => `${a} ${bb}`.trim());
    return (
      <>
        <div style={{ padding: "30px 36px 22px", textAlign: "center" }}>
          <div style={{ fontFamily: f.head, fontSize: 34, color: p.ink, fontWeight: f.headWeight, letterSpacing: ".02em" }}>{b.name}</div>
          <Label color={p.muted} style={{ fontSize: 10, marginTop: 8 }}>{c.eyebrow} · {townOnly(b)}</Label>
        </div>
        <div style={{ padding: "0 18px" }}>{x.img(0, 3 / 2)}</div>
        <div style={{ padding: "32px 44px 6px", textAlign: "center" }}>
          <H x={x} size={36} style={{ marginBottom: 18 }}>{c.headline}</H>
          {c.paragraphs.map((r, i) => <Para key={i} style={{ color: p.muted }}>{i === 0 ? `${x.greet}, ${r.charAt(0).toLowerCase()}${r.slice(1)}` : r}</Para>)}
        </div>
        <div style={{ padding: "10px 12px 0" }}><table role="presentation" width="100%" cellPadding={0} cellSpacing={0} style={{ tableLayout: "fixed" }}><tbody><tr>
          {[1, 2, 3].map((n, i) => <td key={n} width="33%" style={{ padding: "0 6px", verticalAlign: "top" }}>{x.img(n, 1)}<Label color={p.ink} style={{ fontSize: 9, marginTop: 9, textAlign: "center" }}>{caps[i]}</Label></td>)}
        </tr></tbody></table></div>
        <div style={{ margin: "26px 18px 0", background: p.accent, color: p.onAccent, padding: "34px 30px", textAlign: "center" }}>
          <Label color={p.onAccent} style={{ opacity: 0.75, marginBottom: 10 }}>{c.offerTitle ?? "This season"}</Label>
          <div style={{ fontFamily: f.head, fontSize: 28, lineHeight: 1.15, marginBottom: 22, fontWeight: f.headWeight }}>{c.offerHeadline ?? c.headline}</div>
          <Btn x={x} label={c.cta} bg={p.onAccent} color={p.accent} />
        </div>
        <div style={{ padding: "26px 44px 30px", textAlign: "center", fontSize: 14, color: p.muted }}>With love from {townOnly(b)}, {b.signer}</div>
        <Foot x={x} />
      </>
    );
  },

  journal: (x) => {
    const { p, f, c, b } = x;
    const today = new Date().toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" });
    return (
      <div style={{ background: p.paper, backgroundImage: x.exp ? undefined : `repeating-linear-gradient(transparent 0 31px, ${p.line}55 31px 32px)` }}>
        <div style={{ padding: "34px 44px 10px" }}>
          <table role="presentation" width="100%" cellPadding={0} cellSpacing={0}><tbody><tr>
            <td style={{ fontFamily: handFont, fontSize: 24, color: p.accent }}>{today} — {townOnly(b)}</td>
            <td align="right"><Label color={p.muted} style={{ fontSize: 9 }}>From the desk at<br />{b.name}</Label></td>
          </tr></tbody></table>
        </div>
        <div style={{ padding: "20px 70px 10px" }}>
          <div style={{ background: "#ffffff", padding: "12px 12px 44px", boxShadow: "0 12px 28px rgba(0,0,0,.12)", transform: x.exp ? undefined : "rotate(-1.6deg)" }}>
            {x.img(0, 1)}
            <div style={{ fontFamily: handFont, fontSize: 22, color: p.ink, textAlign: "center", marginTop: 10 }}>{c.eyebrow.toLowerCase()} at {b.name.replace(/^The /, "the ")}</div>
          </div>
        </div>
        <div style={{ padding: "34px 52px 4px" }}>
          <H x={x} size={34} style={{ marginBottom: 18 }}>{c.headline}</H>
          <Para style={{ fontFamily: handFont, fontSize: 24, color: p.accent, margin: "0 0 10px" }}>Dear {x.greet},</Para>
          {c.paragraphs.map((r, i) => <Para key={i}>{r}</Para>)}
        </div>
        {c.offerItems && (
          <div style={{ margin: "8px 52px 0", padding: "18px 22px", border: `1.5px dashed ${p.accent}`, background: p.soft }}>
            <div style={{ fontFamily: handFont, fontSize: 24, color: p.accent, marginBottom: 6 }}>notes for your stay:</div>
            {c.offerItems.map(([a, bb], i) => <div key={i} style={{ fontSize: 15, padding: "4px 0" }}><span style={{ fontFamily: handFont, fontSize: 20, color: p.accent }}>✓ </span><b style={{ fontWeight: 600 }}>{a}</b> {bb.toLowerCase()}</div>)}
          </div>
        )}
        <div style={{ padding: "28px 52px 10px" }}><Btn x={x} label={c.cta} bg={p.accent} color={p.onAccent} radius={3} /></div>
        <div style={{ padding: "18px 52px 34px" }}><div style={{ fontFamily: handFont, fontSize: 30, color: p.ink }}>{b.signer}</div>{c.ps && <div style={{ fontFamily: handFont, fontSize: 20, color: p.muted, marginTop: 6 }}>p.s. {c.ps}</div>}</div>
        <Foot x={x} />
      </div>
    );
  },
};
