import type { HotelBrand, LetterContent } from "@/components/EmailLetter";

const esc = (s: string) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
const okColor = (c: string) => (/^#[0-9a-f]{6}$/i.test(c) ? c : "#5b1a2b");
const okUrl = (u: string) => (/^https:\/\//i.test(u) ? u : "#");

/**
 * Email-client-safe HTML (tables + inline styles). Uses {{first_name}} and {{unsubscribe_url}}
 * merge tags, which Mailchimp, Klaviyo and Brevo can map to their own.
 */
export function emailHtml(c: LetterContent, brand: HotelBrand, opts: { bookingUrl: string; artUrl?: string }) {
  const col = okColor(brand.color);
  const url = esc(okUrl(opts.bookingUrl));
  const serif = "Georgia,'Times New Roman',serif";
  const sans = "Arial,Helvetica,sans-serif";
  const paras = c.paragraphs.map((p) => `<tr><td style="padding:0 40px 14px;font-family:${serif};font-size:17px;line-height:1.6;color:#3e3235">${esc(p)}</td></tr>`).join("");
  const offer = c.offerItems?.length
    ? `<tr><td style="padding:12px 40px 8px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-top:3px double #2b2023;border-bottom:3px double #2b2023"><tr><td align="center" style="padding:22px 16px">
${c.offerTitle ? `<div style="font-family:${sans};font-size:10px;letter-spacing:3px;color:#8d6420">${esc(c.offerTitle.toUpperCase())}</div>` : ""}
${c.offerHeadline ? `<div style="font-family:${serif};font-size:24px;font-weight:bold;color:${col};padding:8px 0 14px">${esc(c.offerHeadline)}</div>` : ""}
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>${c.offerItems.map(([b, s], i) => `<td align="center" width="${Math.floor(100 / c.offerItems!.length)}%" style="font-family:${sans};font-size:10px;letter-spacing:1px;color:#3e3235;${i ? "border-left:1px solid #d9c7b4;" : ""}"><div style="font-family:${serif};font-size:20px;font-weight:bold;letter-spacing:0">${esc(b)}</div>${esc(s.toUpperCase())}</td>`).join("")}</tr></table>
<a href="${url}" style="display:inline-block;margin-top:18px;background:${col};color:#fbf7f0;text-decoration:none;padding:14px 26px;font-family:${sans};font-size:12px;letter-spacing:2px">${esc(c.cta.toUpperCase())}</a>
<div style="font-family:${serif};font-style:italic;font-size:14px;color:#8a7b7e;padding-top:12px">or simply reply to this letter. ${esc(brand.signer)} reads every one.</div>
</td></tr></table></td></tr>`
    : `<tr><td align="center" style="padding:10px 40px 20px"><a href="${url}" style="display:inline-block;background:${col};color:#fbf7f0;text-decoration:none;padding:14px 26px;font-family:${sans};font-size:12px;letter-spacing:2px">${esc(c.cta.toUpperCase())}</a></td></tr>`;
  const town = brand.town.split(",")[0];
  return `<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(c.subject)}</title></head>
<body style="margin:0;padding:0;background:#efe9df">
<div style="display:none;max-height:0;overflow:hidden">${esc(c.preheader)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#efe9df"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;background:#fbf7f0">
<tr><td align="center" style="padding:30px 36px 6px;font-family:${serif};font-style:italic;font-size:32px;color:${col}">${esc(brand.name)}</td></tr>
<tr><td align="center" style="padding:0 36px 10px;font-family:${sans};font-size:9px;letter-spacing:3px;color:#8a7b7e">A LETTER FROM ${esc(town.toUpperCase())}</td></tr>
${opts.artUrl ? `<tr><td style="padding:8px 36px 0"><img src="${esc(opts.artUrl)}" width="528" alt="" style="display:block;width:100%;height:auto;border:0"></td></tr>` : ""}
<tr><td style="padding:24px 40px 6px;font-family:${sans};font-size:10px;letter-spacing:3px;color:#8d6420">${esc(c.eyebrow.toUpperCase())}</td></tr>
<tr><td style="padding:0 40px 10px;font-family:${serif};font-size:36px;line-height:1.05;font-weight:bold;color:#2b2023">${esc(c.headline)}</td></tr>
<tr><td style="padding:0 40px 10px;font-family:${serif};font-style:italic;font-size:18px;color:${col}">Dear {{first_name}},</td></tr>
${paras}
${offer}
<tr><td style="padding:24px 40px 30px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
<td style="font-family:${serif};font-style:italic;font-size:16px;color:#3e3235">${esc(c.ps ?? `Until then, warmly, from all of us in ${town}.`)}</td>
<td align="right" style="font-family:${serif};font-style:italic;font-size:30px;color:${col};white-space:nowrap">${esc(brand.signer)}<div style="font-family:${sans};font-style:normal;font-size:9px;letter-spacing:2px;color:#8a7b7e">${esc(brand.signerRole.toUpperCase())}</div></td>
</tr></table></td></tr>
<tr><td align="center" style="background:#f1e9dc;padding:20px 30px;font-family:${sans};font-size:11px;line-height:1.7;color:#8a7b7e">${esc(brand.name)} · ${esc(brand.address)}<br>You're receiving this because you stayed with us. <a href="{{unsubscribe_url}}" style="color:#8a7b7e">Unsubscribe</a></td></tr>
</table></td></tr></table></body></html>`;
}

export function emailText(c: LetterContent, brand: HotelBrand, bookingUrl: string) {
  return [c.headline, "", "Dear {{first_name}},", "", ...c.paragraphs.flatMap((p) => [p, ""]), c.offerHeadline ?? "", `${c.cta}: ${bookingUrl}`, "", `${brand.signer}, ${brand.signerRole}`, `${brand.name} · ${brand.address}`, "Unsubscribe: {{unsubscribe_url}}"].join("\n").replace(/\n{3,}/g, "\n\n");
}
