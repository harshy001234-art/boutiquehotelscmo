"use client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useAuth } from "@/lib/auth";
import { imagePreview, loadPost, newPostId, refreshPublicBlog, savePost, uploadPostImage, useAllPosts } from "@/lib/blogAdmin";
import { blogCategories, imageUrl, readMinutes, renderMarkdown, siteUrl, slugify, postSlug, cleanSlug, cleanTitle, wordCount, type BlogPost } from "@/lib/blogCms";

const blank = (id: string, author: string): BlogPost => {
  const now = new Date().toISOString();
  return { id, title: "", slug: "", excerpt: "", body: "", category: blogCategories[0], tags: [], author, coverAlt: "", seoTitle: "", seoDescription: "", status: "draft", createdAt: now, updatedAt: now, readMins: 1 };
};

function Counter({ n, max }: { n: number; max: number }) {
  return <span style={{ fontSize: 12, fontWeight: 400, color: n > max ? "var(--oxblood)" : "var(--mist)" }}>{n}/{max}</span>;
}

function Editor() {
  const params = useSearchParams();
  const router = useRouter();
  const { user, getToken } = useAuth();
  const { posts } = useAllPosts();
  const idParam = params.get("id");
  const [id] = useState(() => idParam || newPostId());
  const [p, setP] = useState<BlogPost | null>(idParam ? null : blank(id, user?.name || ""));
  const [saved, setSaved] = useState<string>("");
  const [slugTouched, setSlugTouched] = useState(!!idParam);
  const [tab, setTab] = useState<"write" | "preview">("write");
  const [busy, setBusy] = useState<"" | "save" | "publish" | "cover" | "image">("");
  const [msg, setMsg] = useState<{ t: string; bad?: boolean } | null>(null);
  const [tagText, setTagText] = useState("");
  const [imgs, setImgs] = useState<Record<string, string>>({});
  const body = useRef<HTMLTextAreaElement>(null);
  const coverIn = useRef<HTMLInputElement>(null);
  const imgIn = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!idParam) { setSaved(JSON.stringify(blank(id, user?.name || ""))); return; }
    loadPost(idParam).then((x) => {
      if (!x) { setMsg({ t: "That post doesn't exist.", bad: true }); setP(blank(id, user?.name || "")); return; }
      setP(x); setSaved(JSON.stringify(x));
      const ids = [x.coverId, ...[...x.body.matchAll(/\/blog\/img\/[\w-]+\/([\w-]+)/g)].map((m) => m[1])].filter(Boolean) as string[];
      ids.forEach((im) => imagePreview(x.id, im).then((src) => src && setImgs((o) => ({ ...o, [im]: src }))));
    }).catch(() => setMsg({ t: "Couldn't load the post.", bad: true }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [idParam]);

  const dirty = !!p && saved !== "" && JSON.stringify(p) !== saved;
  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => { if (dirty) { e.preventDefault(); e.returnValue = ""; } };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const set = <K extends keyof BlogPost>(k: K, v: BlogPost[K]) => setP((o) => (o ? { ...o, [k]: v } : o));
  const slugTaken = useMemo(() => !!p?.slug && (posts || []).some((x) => x.slug === p.slug && x.id !== p.id), [posts, p?.slug, p?.id]);

  const problems = (pub: boolean) => {
    if (!p) return "Still loading.";
    if (!p.title.trim()) return "Add a title.";
    if (!p.slug) return "Add a URL slug.";
    if (slugTaken) return "Another post already uses this URL. Change the slug.";
    if (pub && wordCount(p.body) < 50) return "Write a bit more before publishing (at least 50 words).";
    if (pub && !p.excerpt.trim()) return "Add a short summary. It shows on the blog page and in Google.";
    return "";
  };

  const save = useCallback(async (status?: BlogPost["status"]) => {
    if (!p) return;
    const target = status ?? p.status;
    const bad = problems(target === "published");
    if (bad) { setMsg({ t: bad, bad: true }); return; }
    setBusy(status === "published" && p.status !== "published" ? "publish" : "save");
    const now = new Date().toISOString();
    const next: BlogPost = { ...p, title: cleanTitle(p.title), slug: cleanSlug(p.slug) || postSlug(p.title), excerpt: p.excerpt.trim(), status: target, readMins: readMinutes(p.body), updatedAt: now, publishedAt: target === "published" ? p.publishedAt || now : p.publishedAt };
    try {
      await savePost(next);
      setP(next); setSaved(JSON.stringify(next));
      if (!idParam) router.replace(`/admin/blog/edit?id=${next.id}`);
      if (next.status === "published" || p.status === "published") await refreshPublicBlog(await getToken(), [next.slug]);
      setMsg({ t: target === "published" ? (p.status === "published" ? "Changes are live." : "Published. It's live on the blog.") : p.status === "published" ? "Moved back to draft." : "Draft saved." });
    } catch (e) {
      setMsg({ t: (e as { code?: string }).code === "permission-denied" ? "This account isn't allowed to save posts." : "Couldn't save. Check your connection and try again.", bad: true });
    }
    setBusy("");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [p, idParam, slugTaken]);

  useEffect(() => {
    const k = (e: KeyboardEvent) => { if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "s") { e.preventDefault(); save(); } };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [save]);

  if (!p) return <p className="muted">Loading post…</p>;

  const wrap = (before: string, after = before, placeholder = "text") => {
    const t = body.current; if (!t) return;
    const { selectionStart: a, selectionEnd: b, value } = t;
    const sel = value.slice(a, b) || placeholder;
    const next = value.slice(0, a) + before + sel + after + value.slice(b);
    set("body", next);
    requestAnimationFrame(() => { t.focus(); t.setSelectionRange(a + before.length, a + before.length + sel.length); });
  };
  const line = (prefix: string) => {
    const t = body.current; if (!t) return;
    const { selectionStart: a, selectionEnd: b, value } = t;
    const start = value.lastIndexOf("\n", a - 1) + 1;
    const block = value.slice(start, b).split("\n").map((l, i) => (prefix === "1. " ? `${i + 1}. ` : prefix) + l.replace(/^(#{1,6} |> |- |\d+\. )/, "")).join("\n");
    set("body", value.slice(0, start) + block + value.slice(b));
    requestAnimationFrame(() => t.focus());
  };
  const insert = (text: string) => {
    const t = body.current; const v = p.body;
    const a = t ? t.selectionStart : v.length;
    set("body", v.slice(0, a) + text + v.slice(a));
    requestAnimationFrame(() => { if (t) { t.focus(); t.setSelectionRange(a + text.length, a + text.length); } });
  };
  const addLink = () => { const url = window.prompt("Link address (https://…)"); if (url) wrap("[", `](${url.trim()})`, "link text"); };

  const uploadCover = async (f?: File) => {
    if (!f) return;
    setBusy("cover");
    try { const { id: im, preview } = await uploadPostImage(p.id, f, p.coverAlt || p.title, 1600); setImgs((o) => ({ ...o, [im]: preview })); set("coverId", im); if (!p.coverAlt) set("coverAlt", p.title); setMsg({ t: "Thumbnail added. Save to keep it." }); }
    catch { setMsg({ t: "Couldn't upload that image. Try a JPG or PNG.", bad: true }); }
    setBusy("");
  };
  const uploadInline = async (f?: File) => {
    if (!f) return;
    setBusy("image");
    try {
      const alt = window.prompt("Describe the image (for Google and screen readers)", "") || "";
      const { id: im, preview } = await uploadPostImage(p.id, f, alt, 1400);
      setImgs((o) => ({ ...o, [im]: preview }));
      insert(`\n\n![${alt.replace(/[\[\]]/g, "")}](${imageUrl(p.id, im)})\n\n`);
    } catch { setMsg({ t: "Couldn't upload that image.", bad: true }); }
    setBusy("");
  };
  const addTags = (raw: string) => {
    const add = raw.split(",").map((s) => s.trim().toLowerCase().replace(/^#/, "")).filter(Boolean);
    if (add.length) set("tags", [...new Set([...p.tags, ...add])].slice(0, 12));
    setTagText("");
  };

  const previewHtml = renderMarkdown(p.body).replace(/src="\/blog\/img\/[\w-]+\/([\w-]+)"/g, (m, im) => (imgs[im] ? `src="${imgs[im]}"` : m));
  const words = wordCount(p.body);
  const seoTitle = p.seoTitle || p.title || "Post title";
  const seoDesc = p.seoDescription || p.excerpt || "Your summary shows here in Google results.";
  const isPub = p.status === "published";
  const coverSrc = p.coverId ? imgs[p.coverId] : null;
  const tools: [string, string, () => void][] = [
    ["H2", "Section heading", () => line("## ")], ["H3", "Sub-heading", () => line("### ")], ["B", "Bold", () => wrap("**")], ["I", "Italic", () => wrap("_")],
    ["🔗", "Link", addLink], ["•", "Bullet list", () => line("- ")], ["1.", "Numbered list", () => line("1. ")], ["❝", "Quote", () => line("> ")], ["―", "Divider", () => insert("\n\n---\n\n")],
  ];

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 12, alignItems: "center", justifyContent: "space-between" }}>
        <Link href="/admin/blog" style={{ fontSize: 14, fontWeight: 500, textDecoration: "none", color: "var(--lichen)" }}>← All posts</Link>
        <span style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
          <span className="pill" style={{ background: isPub ? "var(--meadow)" : "var(--butter)", color: isPub ? "var(--forest)" : "#6b4a0f" }}>{isPub ? "Published" : "Draft"}</span>
          <span className="muted" style={{ fontSize: 13 }}>{dirty ? "Unsaved changes" : "All changes saved"}</span>
          {isPub && <a href={`/blog/${p.slug}`} target="_blank" rel="noopener" className="btn btn-o btn-sm">View live ↗</a>}
          <button type="button" className="btn btn-o btn-sm" disabled={!!busy} onClick={() => save(isPub ? "draft" : undefined)}>{busy === "save" ? "Saving…" : isPub ? "Unpublish" : "Save draft"}</button>
          <button type="button" className="btn btn-sm" disabled={!!busy || (isPub && !dirty)} onClick={() => save("published")}>{busy === "publish" ? "Publishing…" : isPub ? "Update" : "Publish"}</button>
        </span>
      </div>
      {msg && <p className={msg.bad ? "error" : "notice"} role="status" style={msg.bad ? { background: "#fbe9ec", padding: "10px 14px", borderRadius: 12 } : { background: "var(--meadow)", color: "var(--forest)" }}>{msg.t}</p>}

      <div className="editor-grid">
        <div style={{ display: "flex", flexDirection: "column", gap: 16, minWidth: 0 }}>
          <textarea aria-label="Title" className="title-input" rows={1} value={p.title} placeholder="Post title" maxLength={120}
            onChange={(e) => { const v = e.target.value.replace(/\n/g, " "); setP((o) => o && ({ ...o, title: v, slug: slugTouched ? o.slug : postSlug(v) })); }} />
          <label className="field" style={{ gap: 4 }}><span style={{ display: "flex", justifyContent: "space-between" }}>Summary <Counter n={p.excerpt.length} max={160} /></span>
            <textarea className="input" rows={2} value={p.excerpt} onChange={(e) => set("excerpt", e.target.value)} placeholder="One or two sentences. Shown on the blog page, in Google and when shared." /></label>

          <div className="card" style={{ padding: 0, overflow: "hidden", display: "flex", flexDirection: "column" }}>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 4, alignItems: "center", padding: "8px 10px", borderBottom: "1px solid #f0eee8", background: "#faf9f5" }}>
              <div className="chips" role="tablist" style={{ gap: 4, marginRight: 8 }}>
                {(["write", "preview"] as const).map((t) => <button key={t} type="button" role="tab" aria-selected={tab === t} className="chip-btn" aria-pressed={tab === t} style={{ minHeight: 32, fontSize: 13 }} onClick={() => setTab(t)}>{t === "write" ? "Write" : "Preview"}</button>)}
              </div>
              {tab === "write" && <>
                {tools.map(([l, title, fn]) => <button key={title} type="button" className="md-tool" title={title} aria-label={title} onClick={fn} style={l === "B" ? { fontWeight: 700 } : l === "I" ? { fontStyle: "italic" } : undefined}>{l}</button>)}
                <button type="button" className="md-tool" title="Upload an image" aria-label="Upload an image" onClick={() => imgIn.current?.click()} disabled={busy === "image"} style={{ width: "auto", padding: "0 10px" }}>{busy === "image" ? "Uploading…" : "🖼 Image"}</button>
                <input ref={imgIn} type="file" accept="image/*" hidden onChange={(e) => { uploadInline(e.target.files?.[0]); e.target.value = ""; }} />
              </>}
              <span className="muted" style={{ marginLeft: "auto", fontSize: 12 }}>{words.toLocaleString("en-US")} words · {readMinutes(p.body)} min read</span>
            </div>
            {tab === "write" ? (
              <textarea ref={body} aria-label="Post body" className="md-area" value={p.body} onChange={(e) => set("body", e.target.value)} data-lenis-prevent
                placeholder={"Start writing…\n\n## Use headings for each section\n\nShort paragraphs read best. Select text and use the buttons above for **bold**, links and lists."} />
            ) : (
              <div className="prose" style={{ padding: "24px 28px", minHeight: 480 }} dangerouslySetInnerHTML={{ __html: previewHtml || "<p style='color:#8a9a99'>Nothing to preview yet.</p>" }} />
            )}
          </div>
          <span className="muted" style={{ fontSize: 12 }}>Tip: Ctrl/⌘ + S saves. Formatting uses Markdown: ## heading, **bold**, - list, [text](link).</span>
        </div>

        <aside style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          <div className="card side-card">
            <span className="side-h">Thumbnail</span>
            <button type="button" onClick={() => coverIn.current?.click()} onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); uploadCover(e.dataTransfer.files?.[0]); }}
              style={{ border: coverSrc ? 0 : "1.5px dashed #d9d5ca", borderRadius: 14, background: "#faf9f5", aspectRatio: "16/9", width: "100%", padding: 0, cursor: "pointer", overflow: "hidden", display: "flex", alignItems: "center", justifyContent: "center", color: "var(--slate)", font: "14px var(--sans)" }}>
              {busy === "cover" ? "Uploading…" : coverSrc ? <img src={coverSrc} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} /> : p.coverId ? "Thumbnail set (loading preview…)" : <span style={{ display: "flex", flexDirection: "column", gap: 6, alignItems: "center" }}><span style={{ fontSize: 22 }}>＋</span>Upload or drop an image<span style={{ fontSize: 12, color: "var(--mist)" }}>1600×900 works best</span></span>}
            </button>
            <input ref={coverIn} type="file" accept="image/*" hidden onChange={(e) => { uploadCover(e.target.files?.[0]); e.target.value = ""; }} />
            {p.coverId && <div style={{ display: "flex", gap: 8 }}><button type="button" className="btn btn-o btn-sm" onClick={() => coverIn.current?.click()}>Replace</button><button type="button" className="btn btn-o btn-sm" onClick={() => { set("coverId", undefined); }}>Remove</button></div>}
            <label className="field" style={{ gap: 4 }}>Image description (alt text)<input className="input" value={p.coverAlt || ""} onChange={(e) => set("coverAlt", e.target.value)} placeholder="e.g. Fireplace in a cozy inn lobby" /></label>
          </div>

          <div className="card side-card">
            <span className="side-h">Post details</span>
            <label className="field" style={{ gap: 4 }}>URL
              <span className="input-wrap" style={{ paddingLeft: 12 }}><span className="muted" style={{ fontSize: 13, whiteSpace: "nowrap" }}>/blog/</span><input value={p.slug} onChange={(e) => { setSlugTouched(true); set("slug", cleanSlug(slugify(e.target.value))); }} aria-label="URL slug" /></span>
              {slugTaken && <span className="error" style={{ fontSize: 12 }}>Another post already uses this URL.</span>}
              {isPub && dirty && <span className="muted" style={{ fontSize: 12, fontWeight: 400 }}>Changing the URL of a live post breaks old links to it.</span>}
            </label>
            <label className="field" style={{ gap: 4 }}>Category
              <input className="input" list="cats" value={p.category} onChange={(e) => set("category", e.target.value)} />
              <datalist id="cats">{blogCategories.map((c) => <option key={c} value={c} />)}</datalist>
            </label>
            <div className="field" style={{ gap: 6 }}><span>Tags</span>
              {p.tags.length > 0 && <div className="chips" style={{ gap: 6 }}>{p.tags.map((t) => <button key={t} type="button" className="pill" onClick={() => set("tags", p.tags.filter((x) => x !== t))} style={{ background: "#f3f1ea", border: 0, cursor: "pointer" }} title="Remove tag">#{t} ×</button>)}</div>}
              <input className="input" value={tagText} onChange={(e) => (e.target.value.endsWith(",") ? addTags(e.target.value) : setTagText(e.target.value))} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addTags(tagText); } }} onBlur={() => tagText && addTags(tagText)} placeholder="email marketing, holidays" />
            </div>
            <label className="field" style={{ gap: 4 }}>Author<input className="input" value={p.author} onChange={(e) => set("author", e.target.value)} placeholder="boutiquehotelscmo team" /></label>
          </div>

          <div className="card side-card">
            <span className="side-h">Google &amp; sharing</span>
            <div style={{ background: "#fff", border: "1px solid #ece9e1", borderRadius: 12, padding: 14, display: "flex", flexDirection: "column", gap: 3, fontFamily: "Arial, sans-serif" }}>
              <span style={{ fontSize: 12, color: "#4d5156", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{siteUrl.replace(/^https?:\/\//, "")} › blog › {p.slug || "your-post"}</span>
              <span style={{ fontSize: 18, color: "#1a0dab", lineHeight: 1.3 }}>{seoTitle.length > 60 ? seoTitle.slice(0, 58) + "…" : seoTitle}</span>
              <span style={{ fontSize: 13, color: "#4d5156", lineHeight: 1.45 }}>{seoDesc.length > 160 ? seoDesc.slice(0, 157) + "…" : seoDesc}</span>
            </div>
            <label className="field" style={{ gap: 4 }}><span style={{ display: "flex", justifyContent: "space-between" }}>SEO title <Counter n={(p.seoTitle || "").length} max={60} /></span><input className="input" value={p.seoTitle || ""} onChange={(e) => set("seoTitle", e.target.value)} placeholder="Leave empty to use the post title" /></label>
            <label className="field" style={{ gap: 4 }}><span style={{ display: "flex", justifyContent: "space-between" }}>Meta description <Counter n={(p.seoDescription || "").length} max={160} /></span><textarea className="input" rows={3} value={p.seoDescription || ""} onChange={(e) => set("seoDescription", e.target.value)} placeholder="Leave empty to use the summary" /></label>
            <SeoChecks p={p} words={words} />
          </div>
        </aside>
      </div>
    </div>
  );
}

function SeoChecks({ p, words }: { p: BlogPost; words: number }) {
  const title = p.seoTitle || p.title;
  const desc = p.seoDescription || p.excerpt;
  const h2 = (p.body.match(/^## /gm) || []).length;
  const checks: [boolean, string][] = [
    [title.length >= 20 && title.length <= 60, "Title is 20–60 characters"],
    [desc.length >= 70 && desc.length <= 160, "Description is 70–160 characters"],
    [!!p.coverId, "Has a thumbnail"],
    [!p.coverId || !!p.coverAlt?.trim(), "Thumbnail has alt text"],
    [words >= 600, `600+ words (${words})`],
    [h2 >= 2, "At least two ## section headings"],
    [/\]\(\//.test(p.body) || /\]\(https:\/\/boutiquehotelscmo/.test(p.body), "Links to another page on this site"],
  ];
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 6, fontSize: 13 }}>
      <span style={{ fontWeight: 500 }}>SEO checklist · {checks.filter((c) => c[0]).length}/{checks.length}</span>
      {checks.map(([ok, t]) => <span key={t} style={{ display: "flex", gap: 8, color: ok ? "var(--forest)" : "var(--slate)" }}><span aria-hidden>{ok ? "✓" : "○"}</span>{t}</span>)}
    </div>
  );
}

function Keyed() {
  const id = useSearchParams().get("id");
  return <Editor key={id || "new"} />;
}

export default function EditPostPage() {
  return <Suspense fallback={<p className="muted">Loading…</p>}><Keyed /></Suspense>;
}
