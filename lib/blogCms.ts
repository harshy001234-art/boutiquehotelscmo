/**
 * Blog posts written in the admin panel (/admin/blog), stored in Firestore:
 *   posts/{id}                 BlogPost (markdown body)
 *   posts/{id}/images/{imgId}  { data: "data:image/jpeg;base64,…", alt }
 * Published posts are public; only admin emails can write (see firestore.rules).
 */
import { Marked } from "marked";

export type PostStatus = "draft" | "published";
export type BlogPost = {
  id: string;
  title: string;
  slug: string;
  excerpt: string;
  body: string;
  category: string;
  tags: string[];
  author: string;
  coverId?: string;
  coverAlt?: string;
  seoTitle?: string;
  seoDescription?: string;
  status: PostStatus;
  publishedAt?: string;
  updatedAt: string;
  createdAt: string;
  readMins: number;
};
export type PostCard = Pick<BlogPost, "id" | "title" | "slug" | "excerpt" | "category" | "author" | "coverId" | "coverAlt" | "publishedAt" | "updatedAt" | "readMins" | "tags">;

export const blogCategories = ["Email marketing", "Holiday campaigns", "Direct bookings", "Reviews", "Social media", "Hotel marketing"];
export const catColors: Record<string, [string, string]> = {
  "Email marketing": ["#e4f7f9", "#003d3d"],
  "Email templates": ["#e4f7f9", "#003d3d"],
  "Holiday campaigns": ["#fff3c2", "#a36a14"],
  "Direct bookings": ["#cdface", "#2a4e1c"],
  Reviews: ["#e1e1fa", "#652ea3"],
  "Social media": ["#fde5ff", "#7a2251"],
  Social: ["#fde5ff", "#7a2251"],
  "Hotel marketing": ["#f3f1ea", "#3b2f2a"],
};
export const colorsFor = (c: string): [string, string] => catColors[c] ?? ["#f3f1ea", "#3b2f2a"];

const fallbackAdmins = "editsmedia.pvt@gmail.com";
/** Emails allowed into /admin. Keep in sync with firestore.rules. */
export const adminEmails = (process.env.NEXT_PUBLIC_ADMIN_EMAILS || fallbackAdmins).split(",").map((s) => s.trim().toLowerCase()).filter(Boolean);
export const isAdminEmail = (e?: string | null) => !!e && adminEmails.includes(e.toLowerCase());

export const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || "https://boutiquehotelscmo.com").replace(/\/$/, "");

export function slugify(s: string) {
  return s.toLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g, "").replace(/&/g, " and ").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 80);
}
/** Words a search-friendly URL can do without. */
const STOP = new Set(["a", "an", "the", "and", "or", "of", "to", "for", "in", "on", "at", "with", "is", "are", "how", "why", "what", "do", "does", "it", "its", "that", "this", "from", "by", "be", "can"]);
/** Titles sometimes start with a label like "Blog:" — never part of the headline. */
export const cleanTitle = (t: string) => (t || "").replace(/^\s*(blog|post|article|guide)\s*[:|\-–—]\s*/i, "").trim();
/** Short, keyword-only URL from a title: no "blog-" prefix, no filler words, at most ~60 characters. */
export function postSlug(title: string) {
  const words = slugify(cleanTitle(title)).split("-").filter(Boolean);
  const keep = words.filter((w) => !STOP.has(w));
  const list = keep.length >= 3 ? keep : words;
  let out = "";
  for (const w of list) { if ((out + "-" + w).length > 60) break; out = out ? `${out}-${w}` : w; }
  return out;
}
/** Older posts were saved with a "blog-" prefix; this is the URL they live at now. */
export const cleanSlug = (s: string) => (s || "").replace(/^(blog-)+/, "");
export const wordCount = (md: string) => (md.replace(/[#>*_`\[\]()!-]/g, " ").match(/\S+/g) || []).length;
export const readMinutes = (md: string) => Math.max(1, Math.round(wordCount(md) / 230));
export const fmtPostDate = (iso?: string) => (iso ? new Date(iso).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" }) : "");
export const imageUrl = (postId: string, imgId: string) => `/blog/img/${postId}/${imgId}`;

const md = new Marked({ gfm: true, breaks: false });
md.use({
  renderer: {
    // Headings get ids so the table of contents can link to them.
    heading({ tokens, depth }) {
      const text = this.parser.parseInline(tokens);
      const id = slugify(text.replace(/<[^>]+>/g, "").replace(/&amp;/g, "&").replace(/&[#\w]+;/g, " "));
      return `<h${depth} id="${id}">${text}</h${depth}>\n`;
    },
    link({ href, title, tokens }) {
      const text = this.parser.parseInline(tokens);
      const ext = /^https?:\/\//i.test(href) && !href.startsWith(siteUrl);
      return `<a href="${href}"${title ? ` title="${title}"` : ""}${ext ? ' target="_blank" rel="noopener"' : ""}>${text}</a>`;
    },
    image({ href, title, text }) {
      return `<figure><img src="${href}" alt="${text.replace(/"/g, "&quot;")}" loading="lazy" decoding="async"/>${title ? `<figcaption>${title}</figcaption>` : ""}</figure>`;
    },
  },
});

/** Markdown → HTML. Admin-written, but scripts and inline handlers are still stripped. */
export function renderMarkdown(src: string) {
  const html = md.parse(src || "", { async: false }) as string;
  return html
    .replace(/<\s*(script|style|iframe|object|embed)[\s\S]*?<\s*\/\s*\1\s*>/gi, "")
    .replace(/<\s*(script|style|iframe|object|embed)[^>]*\/?>/gi, "")
    .replace(/\son\w+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, "")
    .replace(/(href|src)\s*=\s*"\s*javascript:[^"]*"/gi, '$1="#"');
}

/** The h2/h3 headings, for an "In this article" list. */
export function headingsOf(src: string) {
  return [...(src || "").matchAll(/^(#{2,3})\s+(.+)$/gm)].map((m) => ({ depth: m[1].length, text: m[2].replace(/[*_`]/g, "").trim(), id: slugify(m[2].replace(/[*_`]/g, "")) }));
}
