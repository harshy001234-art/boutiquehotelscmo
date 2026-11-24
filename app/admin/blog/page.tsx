"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import { useAuth } from "@/lib/auth";
import { deletePost, refreshPublicBlog, savePost, useAllPosts } from "@/lib/blogAdmin";
import { colorsFor, fmtPostDate, imageUrl, type BlogPost } from "@/lib/blogCms";

export default function AdminPosts() {
  const { getToken } = useAuth();
  const { posts, error } = useAllPosts();
  const [f, setF] = useState<"all" | "published" | "draft">("all");
  const [q, setQ] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState("");

  const sorted = useMemo(() => [...(posts || [])].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)), [posts]);
  const list = sorted.filter((p) => (f === "all" || p.status === f) && (!q || (p.title + p.excerpt + p.tags?.join(" ")).toLowerCase().includes(q.toLowerCase())));
  const n = (s: string) => (posts || []).filter((p) => s === "all" || p.status === s).length;

  const toggle = async (p: BlogPost) => {
    setBusy(p.id);
    const now = new Date().toISOString();
    const next: BlogPost = p.status === "published" ? { ...p, status: "draft", updatedAt: now } : { ...p, status: "published", publishedAt: p.publishedAt || now, updatedAt: now };
    try { await savePost(next); await refreshPublicBlog(await getToken(), [p.slug]); setMsg(next.status === "published" ? `“${p.title}” is live.` : `“${p.title}” is back to draft.`); }
    catch { setMsg("Couldn't update the post. Check your connection."); }
    setBusy(null);
  };
  const remove = async (p: BlogPost) => {
    if (!window.confirm(`Delete “${p.title}”? This can't be undone.`)) return;
    setBusy(p.id);
    try { await deletePost(p.id); await refreshPublicBlog(await getToken(), [p.slug]); setMsg("Post deleted."); } catch { setMsg("Couldn't delete the post."); }
    setBusy(null);
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
      <section style={{ display: "flex", flexWrap: "wrap", gap: 16, justifyContent: "space-between", alignItems: "flex-end" }}>
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          <span className="label">Blog</span>
          <h1 style={{ fontSize: "clamp(36px,4.4vw,52px)", lineHeight: 1 }}>Posts</h1>
        </div>
        <Link href="/admin/blog/edit" className="btn">+ New post</Link>
      </section>

      <section className="grid-4">
        {[["All posts", n("all"), "var(--mint)"], ["Published", n("published"), "var(--meadow)"], ["Drafts", n("draft"), "var(--butter)"], ["Latest", sorted.find((p) => p.status === "published")?.publishedAt ? fmtPostDate(sorted.find((p) => p.status === "published")!.publishedAt).replace(/, \d{4}$/, "") : "–", "var(--lav)"]].map(([l, v, bg]) => (
          <div key={l as string} className="card" style={{ background: bg as string, padding: 20, display: "flex", flexDirection: "column", gap: 6 }}><span className="label">{l}</span><span style={{ fontSize: 32, fontWeight: 500, letterSpacing: "-0.02em", lineHeight: 1 }}>{v}</span></div>
        ))}
      </section>

      {error && <p className="error">{error}</p>}
      {msg && <p className="notice" role="status">{msg}</p>}

      <section className="card" style={{ padding: 0, overflow: "hidden" }}>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 12, justifyContent: "space-between", alignItems: "center", padding: "16px 20px", borderBottom: "1px solid #f0eee8" }}>
          <div className="chips" role="group" aria-label="Filter">{([["all", "All"], ["published", "Published"], ["draft", "Drafts"]] as const).map(([k, l]) => <button key={k} type="button" className="chip-btn chip-dark" aria-pressed={f === k} onClick={() => setF(k)}>{l} <span style={{ opacity: 0.6 }}>{n(k)}</span></button>)}</div>
          <label className="input-wrap" style={{ flex: "0 1 280px", paddingLeft: 12 }}><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#5c7070" strokeWidth="1.8" aria-hidden><circle cx="11" cy="11" r="7" /><path d="M20 20l-4-4" /></svg><input type="search" aria-label="Search posts" placeholder="Search posts" value={q} onChange={(e) => setQ(e.target.value)} /></label>
        </div>
        {posts === null ? <p className="muted" style={{ padding: 24 }}>Loading posts…</p> : list.length === 0 ? (
          <div style={{ padding: "48px 24px", textAlign: "center", display: "flex", flexDirection: "column", gap: 12, alignItems: "center" }}>
            <p className="muted">{posts.length ? "No posts match." : "No posts yet. Write the first one."}</p>
            <Link href="/admin/blog/edit" className="btn btn-sm">Write a post</Link>
          </div>
        ) : list.map((p) => {
          const [bg, ink] = colorsFor(p.category);
          return (
            <div key={p.id} className="guest-row" style={{ padding: "14px 20px", borderRadius: 0, flexWrap: "wrap" }}>
              <span style={{ flex: "none", width: 88, height: 60, borderRadius: 10, overflow: "hidden", background: bg, color: ink, display: "flex", alignItems: "center", justifyContent: "center", fontFamily: "var(--serif)", fontStyle: "italic", fontSize: 24 }}>
                {p.coverId && p.status === "published" ? <img src={imageUrl(p.id, p.coverId)} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} /> : p.title.charAt(0) || "·"}
              </span>
              <span style={{ flex: "1 1 280px", minWidth: 0, display: "flex", flexDirection: "column", gap: 4 }}>
                <Link href={`/admin/blog/edit?id=${p.id}`} style={{ fontWeight: 500, fontSize: 16, textDecoration: "none" }}>{p.title || "Untitled"}</Link>
                <span className="muted" style={{ fontSize: 13 }}>{p.category} · {p.readMins} min · {p.status === "published" ? `Published ${fmtPostDate(p.publishedAt)}` : `Edited ${fmtPostDate(p.updatedAt)}`}</span>
                <span className="muted" style={{ fontSize: 12 }}>/blog/{p.slug}</span>
              </span>
              <span className="pill" style={{ flex: "none", background: p.status === "published" ? "var(--meadow)" : "var(--butter)", color: p.status === "published" ? "var(--forest)" : "#6b4a0f" }}>{p.status === "published" ? "Published" : "Draft"}</span>
              <span style={{ display: "flex", gap: 6, flex: "none" }}>
                <Link href={`/admin/blog/edit?id=${p.id}`} className="btn btn-o btn-sm">Edit</Link>
                {p.status === "published" && <a href={`/blog/${p.slug}`} target="_blank" rel="noopener" className="btn btn-o btn-sm">View</a>}
                <button type="button" className="btn btn-o btn-sm" disabled={busy === p.id} onClick={() => toggle(p)}>{p.status === "published" ? "Unpublish" : "Publish"}</button>
                <button type="button" className="icon-btn" title="Delete post" aria-label={`Delete ${p.title}`} disabled={busy === p.id} onClick={() => remove(p)}><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" /></svg></button>
              </span>
            </div>
          );
        })}
      </section>
    </div>
  );
}
