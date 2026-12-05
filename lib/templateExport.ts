"use client";
import { withAccent } from "./brand";
import { createElement } from "react";
import type { HotelBrand, LetterContent } from "@/components/EmailLetter";
import { Scene, Vignette } from "@/components/email/Scenes";
import { resolveSlot, TemplateEmail, type Slot } from "@/components/email/TemplateEmail";
import { bakePhoto, bakeSvg, loadImage, type Photo } from "./photos";
import { googleFontsHref, type Template } from "./templates";

type Opts = { t: Template; c: LetterContent; brand: HotelBrand; fontId?: string; accent?: string; photos: Photo[]; bookingUrl: string; websiteUrl?: string };

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

async function cropTo(src: string, aspect: number, zoom: number, x: number, y: number) {
  const img = await loadImage(src);
  const W = 1200, H = Math.round(W / aspect);
  const c = document.createElement("canvas"); c.width = W; c.height = H;
  const ctx = c.getContext("2d")!;
  const s0 = Math.max(W / img.naturalWidth, H / img.naturalHeight);
  const dw = img.naturalWidth * s0, dh = img.naturalHeight * s0;
  const l0 = (W - dw) * x / 100, t0 = (H - dh) * y / 100, px = W * x / 100, py = H * y / 100;
  ctx.drawImage(img, px + (l0 - px) * zoom, py + (t0 - py) * zoom, dw * zoom, dh * zoom);
  return c.toDataURL("image/jpeg", 0.86);
}

/** Bake every photo slot the template uses into a JPEG, keyed like the template expects. */
export async function bakeSlots(o: Opts) {
  const { renderToStaticMarkup } = await import("react-dom/server");
  const slots: Slot[] = [];
  renderToStaticMarkup(createElement(TemplateEmail, { ...o, mode: "export", collect: slots }));
  const baked: Record<string, string> = {};
  let sceneSvg: string | null = null;
  for (const s of slots) {
    if (baked[s.key]) continue;
    const r = resolveSlot(o.photos, s.idx);
    if (r.photo) {
      baked[s.key] = await bakePhoto({ ...r.photo, zoom: r.zoom, x: r.x, y: r.y }, s.aspect);
    } else if (r.vignette) {
      const p = withAccent(o.t.p, o.accent);
      baked[s.key] = await bakeSvg(renderToStaticMarkup(createElement(Vignette, { id: r.vignette, p })), s.aspect, 800);
    } else {
      const p = withAccent(o.t.p, o.accent);
      sceneSvg ??= await bakeSvg(renderToStaticMarkup(createElement(Scene, { id: o.t.scene, p, uid: "x" })), 3 / 2, 1500);
      baked[s.key] = await cropTo(sceneSvg, s.aspect, r.zoom, r.x, r.y);
    }
  }
  return baked;
}

/** Full email document: email-safe structure, merge tags, fonts with fallbacks, photos embedded. */
export async function exportTemplateHtml(o: Opts) {
  const { renderToStaticMarkup } = await import("react-dom/server");
  const baked = await bakeSlots(o);
  // Gmail drops a whole style attribute that contains &quot; (e.g. in font names), so use single quotes.
  const body = renderToStaticMarkup(createElement(TemplateEmail, { ...o, mode: "export", baked }))
    .replace(/style="([^"]*)"/g, (_, v: string) => `style="${v.replace(/&quot;/g, "'")}"`);
  return { baked, html: `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="x-apple-disable-message-reformatting">
<title>${esc(o.c.subject)}</title>
<link href="${googleFontsHref}" rel="stylesheet">
<style>body{margin:0;padding:0}img{border:0;line-height:100%;outline:none}a{text-decoration:none}@media (max-width:620px){h1{font-size:30px!important}}@media (max-width:420px){.email-split-masthead td{padding-left:12px!important;padding-right:12px!important}}</style>
</head><body style="margin:0;padding:0;background:${o.t.p.page}">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;mso-hide:all">${esc(o.c.preheader)}</div>
<!--[if mso]><table role="presentation" align="center" width="622" cellpadding="0" cellspacing="0"><tr><td><![endif]-->
${body}
<!--[if mso]></td></tr></table><![endif]-->
</body></html>` };
}
