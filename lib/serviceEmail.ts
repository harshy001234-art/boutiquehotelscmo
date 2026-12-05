const font = "Arial,Helvetica,sans-serif";
const ink = "#082927";
const muted = "#435e57";

export function escapeEmail(value: string) {
  return value.replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]!);
}

function emailParagraphs(value: string, linkify = false) {
  return value.trim().split(/\r?\n(?:[ \t]*\r?\n)+/).filter(Boolean).map((paragraph) => {
    const lines = paragraph.split(/\r?\n/).map((line) => (linkify ? line.split(/(https:\/\/[^\s<>]+)/) : [line]).map((part, index) => {
      const text = escapeEmail(part);
      return index % 2 ? `<a href="${text}" style="color:#215742;text-decoration:underline;word-break:break-word">${text}</a>` : text;
    }).join("")).join("<br>");
    return `<p style="margin:0 0 12px">${lines}</p>`;
  }).join("");
}

type Section = { label?: string; text?: string; rows?: [string, string][]; linkify?: boolean };
type Email = {
  title: string;
  category: string;
  brand?: string;
  intro?: string;
  code?: string;
  sections?: Section[];
  action?: { label: string; href: string };
  note?: string;
};

/** Shared, table-based layout for service emails. Content is always passed as plain text. */
export function serviceEmail({ title, category, brand, intro, code, sections = [], action, note }: Email) {
  const label = escapeEmail(brand || "boutiquehotels");
  const visibleTitle = escapeEmail(title);
  const blocks = sections.map(({ label: sectionLabel, text, rows, linkify }) => {
    const heading = sectionLabel ? `<p style="margin:0 0 7px;font-size:13px;font-weight:bold;color:${ink}">${escapeEmail(sectionLabel)}</p>` : "";
    const details = rows?.length ? `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="color:${ink};font:15px/1.45 ${font}">${rows.map(([key, value]) => `<tr><td valign="top" style="width:36%;padding:6px 12px 6px 0;color:${muted}">${escapeEmail(key)}</td><td valign="top" style="padding:6px 0;overflow-wrap:anywhere">${escapeEmail(value)}</td></tr>`).join("")}</table>` : "";
    return `<tr><td style="padding:0 22px 13px"><table role="presentation" width="100%" cellspacing="0" cellpadding="0" bgcolor="#f0f5ee" style="border:1px solid #e0e9dd;border-radius:12px"><tr><td style="padding:13px 15px 7px;overflow-wrap:anywhere">${heading}${details}${text ? emailParagraphs(text, linkify) : ""}</td></tr></table></td></tr>`;
  }).join("");
  const button = action && /^https:\/\//i.test(action.href) ? `<tr><td style="padding:4px 22px 22px"><table role="presentation" cellspacing="0" cellpadding="0"><tr><td bgcolor="${ink}" style="border-radius:9px"><a href="${escapeEmail(action.href)}" style="display:inline-block;padding:12px 18px;border:1px solid ${ink};border-radius:9px;font:600 15px/20px ${font};color:#fff;text-decoration:none">${escapeEmail(action.label)}</a></td></tr></table></td></tr>` : "";
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="x-apple-disable-message-reformatting"><title>${visibleTitle}</title></head>
<body style="margin:0;padding:0;background:#f5f4ee">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;mso-hide:all">${visibleTitle}</div>
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" bgcolor="#f5f4ee"><tr><td align="center" style="padding:22px 12px">
<!--[if mso]><table role="presentation" width="560" cellspacing="0" cellpadding="0"><tr><td><![endif]-->
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" bgcolor="#ffffff" style="max-width:560px;border:1px solid #dce6da;border-radius:16px;color:${ink};font:15px/1.55 ${font}">
<tr><td bgcolor="${ink}" style="padding:15px 22px;border-radius:15px 15px 0 0;color:#fff;font:600 18px/1.35 ${font}">${label}${brand ? "" : '<em style="font-family:Georgia,serif;color:#d6f6d8">cmo</em>'}</td></tr>
<tr><td style="padding:21px 22px 12px"><p style="margin:0 0 8px;color:#356252;font-size:12px;font-weight:bold">${escapeEmail(category)}</p><h1 style="margin:0 0 9px;font:bold 26px/1.17 ${font};color:${ink};overflow-wrap:anywhere">${visibleTitle}</h1>${intro ? `<p style="margin:0;color:${muted}">${escapeEmail(intro)}</p>` : ""}</td></tr>
${code ? `<tr><td style="padding:3px 22px 19px"><table role="presentation" width="100%" cellspacing="0" cellpadding="0" bgcolor="#e8f3e7" style="border:1px solid #d5e8d7;border-radius:10px"><tr><td align="center" style="padding:14px 4px;font:bold 28px/1.3 Consolas,monospace;letter-spacing:4px;color:${ink}">${escapeEmail(code)}</td></tr></table></td></tr>` : ""}
${blocks}${button}
${note ? `<tr><td style="padding:13px 22px;border-top:1px solid #e1e8de;border-radius:0 0 15px 15px;font:13px/1.5 ${font};color:${muted}">${escapeEmail(note)}</td></tr>` : ""}
</table><!--[if mso]></td></tr></table><![endif]-->
</td></tr></table></body></html>`;
  const text = [title, intro, code, ...sections.flatMap(({ label: sectionLabel, rows, text: sectionText }) => [sectionLabel, rows?.map(([key, value]) => `${key}: ${value}`).join("\n"), sectionText]), action && `${action.label}: ${action.href}`, note, brand || "boutiquehotelscmo"].filter(Boolean).join("\n\n");
  return { html, text };
}

/** Keep in-thread replies lightweight and preserve the hotel's own signature. */
export function replyEmail(body: string, footer = "") {
  return `<div style="max-width:600px;color:${ink};font:15px/1.6 ${font};overflow-wrap:anywhere">${emailParagraphs(body, true)}${footer ? `<p style="margin:18px 0 0;padding-top:12px;border-top:1px solid #dce6da;color:${muted};font-size:13px">${escapeEmail(footer)}</p>` : ""}</div>`;
}
