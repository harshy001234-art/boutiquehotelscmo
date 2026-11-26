/**
 * Server-side reads of published blog posts, straight from Firestore's REST API
 * (public reads are allowed for published posts by firestore.rules). Cached by Next
 * and refreshed when the admin publishes (see /api/blog/revalidate).
 */
import { firebaseConfig } from "./firebaseConfig";
import { cleanSlug, cleanTitle, readMinutes, type BlogPost, type PostCard } from "./blogCms";
import { allPosts as legacy } from "./blog";

/** The original built-in articles that have a full body stay live alongside admin posts. */
const builtIn: BlogPost[] = legacy.filter((p) => p.body?.length).map((p) => {
  const body = p.body!.map((b) => `${b.h ? `## ${b.h}\n\n` : ""}${b.p}`).join("\n\n");
  const when = new Date(p.date);
  const iso = isNaN(+when) ? "2026-01-01T00:00:00.000Z" : when.toISOString();
  return { id: `builtin-${p.slug}`, title: p.title, slug: p.slug, excerpt: p.excerpt, body, category: p.category, tags: [], author: "boutiquehotelscmo team", status: "published", publishedAt: iso, updatedAt: iso, createdAt: iso, readMins: readMinutes(body) };
});

const base = `https://firestore.googleapis.com/v1/projects/${firebaseConfig.projectId}/databases/(default)/documents`;
const key = `key=${firebaseConfig.apiKey}`;
export const BLOG_TAG = "blog";

type FsValue = { stringValue?: string; integerValue?: string; doubleValue?: number; booleanValue?: boolean; timestampValue?: string; nullValue?: null; arrayValue?: { values?: FsValue[] }; mapValue?: { fields?: Record<string, FsValue> } };
function val(v: FsValue): unknown {
  if ("stringValue" in v) return v.stringValue;
  if ("integerValue" in v) return Number(v.integerValue);
  if ("doubleValue" in v) return v.doubleValue;
  if ("booleanValue" in v) return v.booleanValue;
  if ("timestampValue" in v) return v.timestampValue;
  if ("arrayValue" in v) return (v.arrayValue?.values || []).map(val);
  if ("mapValue" in v) return fields(v.mapValue?.fields || {});
  return null;
}
const fields = (f: Record<string, FsValue>) => Object.fromEntries(Object.entries(f).map(([k, v]) => [k, val(v)]));
const idOf = (name: string) => name.split("/").pop()!;

async function runQuery(where: Record<string, string>, select?: string[]) {
  const filters = Object.entries(where).map(([f, v]) => ({ fieldFilter: { field: { fieldPath: f }, op: "EQUAL", value: { stringValue: v } } }));
  const structuredQuery = {
    from: [{ collectionId: "posts" }],
    where: filters.length > 1 ? { compositeFilter: { op: "AND", filters } } : filters[0],
    ...(select ? { select: { fields: select.map((fieldPath) => ({ fieldPath })) } } : {}),
  };
  try {
    const r = await fetch(`${base}:runQuery?${key}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ structuredQuery }), next: { revalidate: 300, tags: [BLOG_TAG] } });
    if (!r.ok) return [];
    const rows = (await r.json()) as { document?: { name: string; fields?: Record<string, FsValue> } }[];
    return rows.filter((x) => x.document).map((x) => ({ id: idOf(x.document!.name), ...fields(x.document!.fields || {}) }));
  } catch { return []; }
}

const cardFields = ["title", "slug", "excerpt", "category", "author", "coverId", "coverAlt", "publishedAt", "updatedAt", "readMins", "tags"];

/** Published posts, newest first (title/excerpt/cover only, no body). */
const tidy = <T extends { slug: string; title: string }>(p: T): T => ({ ...p, slug: cleanSlug(p.slug), title: cleanTitle(p.title) });

export async function publishedPosts(): Promise<PostCard[]> {
  const rows = ((await runQuery({ status: "published" }, cardFields)) as unknown as PostCard[]).map(tidy);
  const slugs = new Set(rows.map((r) => r.slug));
  return [...rows, ...builtIn.filter((b) => !slugs.has(b.slug))].sort((a, b) => (b.publishedAt || "").localeCompare(a.publishedAt || ""));
}

/** Finds a post by its clean URL, including posts still saved under an old "blog-" slug. */
export async function postBySlug(slug: string): Promise<BlogPost | null> {
  const want = cleanSlug(slug);
  for (const s of [want, `blog-${want}`]) {
    const rows = (await runQuery({ status: "published", slug: s })) as unknown as BlogPost[];
    if (rows[0]) return tidy(rows[0]);
  }
  return builtIn.find((b) => b.slug === want) ?? null;
}

/** An uploaded image (cover or inline) of a published post, as bytes. */
export async function postImage(postId: string, imgId: string): Promise<{ type: string; bytes: Buffer } | null> {
  if (!/^[\w-]{1,64}$/.test(postId) || !/^[\w-]{1,64}$/.test(imgId)) return null;
  try {
    const r = await fetch(`${base}/posts/${postId}/images/${imgId}?${key}`, { next: { revalidate: 3600, tags: [BLOG_TAG] } });
    if (!r.ok) return null;
    const d = fields(((await r.json()) as { fields?: Record<string, FsValue> }).fields || {}) as { data?: string };
    const m = d.data?.match(/^data:(image\/[\w.+-]+);base64,(.+)$/);
    return m ? { type: m[1], bytes: Buffer.from(m[2], "base64") } : null;
  } catch { return null; }
}
