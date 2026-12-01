"use client";
import { PageHeader } from "@/components/PageHeader";
import { useEffect, useMemo, useRef, useState } from "react";
import { useAuth } from "@/lib/auth";
import { useProfile } from "@/lib/profile";
import { firstName, platformLinks, platforms, replyVariants, writeReply, type Platform, type Review } from "@/lib/reviewReply";
import { useReviews } from "@/lib/store";
import { useUnsaved } from "@/lib/useUnsaved";

const starsText = (n: number) => "★★★★★".slice(0, n) + "☆☆☆☆☆".slice(0, 5 - n);

export default function ReviewsPage() {
  const { user } = useAuth();
  const { profile } = useProfile(user?.uid);
  const [reviews, save, { ready }] = useReviews(user?.uid);

  const [id, setId] = useState<string | null>(null);
  const [guest, setGuest] = useState("");
  const [platform, setPlatform] = useState<Platform>("Google");
  const [stars, setStars] = useState(5);
  const [text, setText] = useState("");
  const [fix, setFix] = useState("");
  const [reply, setReply] = useState("");
  const [v, setV] = useState(0);
  const [msg, setMsg] = useState("");
  const [filter, setFilter] = useState<"all" | "draft" | "posted">("all");
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const flash = (m: string) => { setMsg(m); clearTimeout(timer.current); timer.current = setTimeout(() => setMsg(""), 3500); };
  useEffect(() => () => clearTimeout(timer.current), []);
  const box = useRef<HTMLTextAreaElement>(null);
  useEffect(() => { const t = box.current; if (t) { t.style.height = "auto"; t.style.height = `${Math.max(120, t.scrollHeight + 4)}px`; } }, [reply]);

  const sorted = useMemo(() => [...reviews].sort((a, b) => b.savedAt.localeCompare(a.savedAt)), [reviews]);
  const shown = sorted.filter((r) => filter === "all" || r.status === filter);
  const counts = { all: reviews.length, draft: reviews.filter((r) => r.status === "draft").length, posted: reviews.filter((r) => r.status === "posted").length };
  // A reply you wrote but didn't save or copy counts as unsaved.
  const savedItem = id ? reviews.find((r) => r.id === id) : undefined;
  const dirty = !!reply.trim() && (!savedItem || savedItem.reply !== reply.trim() || savedItem.text !== text.trim() || savedItem.guest !== guest.trim() || savedItem.stars !== stars || savedItem.platform !== platform);
  const guard = useUnsaved(dirty, async () => store(savedItem?.status === "posted" ? "posted" : "draft"));
  const [toast, setToast] = useState<{ t: string; undo?: () => void } | null>(null);
  useEffect(() => { if (!toast) return; const t = setTimeout(() => setToast(null), 6000); return () => clearTimeout(t); }, [toast]);
  if (!profile || !ready) return (
    <div style={{ display: "flex", flexDirection: "column", gap: 24 }} aria-busy="true">
      <div className="hp-skh"><span className="ov-sk" style={{ width: 60, height: 12 }} /><span className="ov-sk" style={{ width: 260, height: 36 }} /></div>
      <div className="grid-2" style={{ gridTemplateColumns: "minmax(0,1fr) minmax(0,1.1fr)" }}><span className="ov-sk" style={{ height: 420, borderRadius: 16 }} /><span className="ov-sk" style={{ height: 260, borderRadius: 16 }} /></div>
    </div>
  );
  const remove = (r: Review) => {
    const before = reviews;
    save(reviews.filter((x) => x.id !== r.id));
    if (id === r.id) reset();
    setToast({ t: `Review from ${r.guest || "a guest"} deleted`, undo: () => save(before) });
  };

  const write = (nv = v) => {
    if (!text.trim() && !stars) return;
    setReply(writeReply({ guest, platform, stars, text, fix }, profile, nv));
  };
  const another = () => { const nv = (v + 1) % replyVariants; setV(nv); write(nv); };
  const reset = () => { setId(null); setGuest(""); setText(""); setFix(""); setReply(""); setStars(5); setPlatform("Google"); setV(0); };
  const open = async (r: Review) => {
    // Opening another review keeps the one in progress: it's saved as a draft first.
    if (dirty && r.id !== id) { if (!(await store(savedItem?.status === "posted" ? "posted" : "draft"))) return; flash("Your reply was saved as a draft."); } setId(r.id); setGuest(r.guest); setPlatform(r.platform); setStars(r.stars); setText(r.text); setFix(r.fix || ""); setReply(r.reply); window.scrollTo({ top: 0, behavior: "smooth" }); };

  const store = async (status: Review["status"]) => {
    const rid = id || `r${Date.now().toString(36)}`;
    const item: Review = { id: rid, guest: guest.trim(), platform, stars, text: text.trim(), fix: fix.trim(), reply: reply.trim(), status, savedAt: new Date().toISOString() };
    const ok = await save([...reviews.filter((r) => r.id !== rid), item]);
    if (!ok) { flash("Couldn't save. Check your connection and try again."); return false; }
    setId(rid);
    return true;
  };
  const copy = async () => {
    const link = platformLinks[platform];
    // Start the copy and open the site in the same click: browsers block pop-ups opened after a wait.
    const copying = navigator.clipboard?.writeText(reply.trim());
    if (link) window.open(link, "_blank", "noopener");
    try { await copying; } catch {
      const a = document.createElement("textarea"); a.value = reply.trim(); a.style.position = "fixed"; a.style.opacity = "0"; document.body.appendChild(a); a.select();
      const ok = (() => { try { return document.execCommand("copy"); } catch { return false; } })(); a.remove();
      if (!ok) { flash("Couldn't copy. Select the reply and copy it yourself."); return; }
    }
    await store(id && reviews.find((r) => r.id === id)?.status === "posted" ? "posted" : "draft");
    flash(link ? `Reply copied. Paste it under ${firstName(guest) || "the guest"}'s review on ${platform}, then mark it as posted.` : "Reply copied.");
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 28 }}>
      {guard}
      <PageHeader kicker="Reviews" title="Review replies" status={<>Paste a review, get a reply signed by {profile.signer || "you"}, then post it on the review site.</>} />

      <section className="grid-2" style={{ gridTemplateColumns: "minmax(0,1fr) minmax(0,1.1fr)", alignItems: "start" }}>
        <div className="card" style={{ padding: 24, display: "flex", flexDirection: "column", gap: 16 }}>
          <h2 style={{ fontSize: 22 }}>{id ? "Edit review" : "New review"}</h2>
          <div className="field"><span>Where is the review?</span>
            <div className="chips">{platforms.map((p) => <button key={p} type="button" className="chip-btn" aria-pressed={p === platform} onClick={() => setPlatform(p)}>{p}</button>)}</div>
          </div>
          <div className="grid-2" style={{ gridTemplateColumns: "minmax(0,1fr) auto", gap: 14, alignItems: "end" }}>
            <label className="field"><span>Guest name</span><input className="input" value={guest} onChange={(e) => setGuest(e.target.value)} placeholder="e.g. Jordan P." /></label>
            <div className="field"><span>Stars</span>
              <div role="radiogroup" aria-label="Stars" style={{ display: "flex", gap: 2, minHeight: 46, alignItems: "center" }}>
                {[1, 2, 3, 4, 5].map((n) => <button key={n} type="button" role="radio" aria-checked={n === stars} aria-label={`${n} star${n > 1 ? "s" : ""}`} onClick={() => setStars(n)} style={{ border: 0, background: "transparent", fontSize: 26, lineHeight: 1, cursor: "pointer", padding: 2, color: n <= stars ? "var(--saffron)" : "#d9d5ca" }}>★</button>)}
              </div>
            </div>
          </div>
          <label className="field"><span>The review</span><textarea className="input" rows={5} value={text} onChange={(e) => setText(e.target.value)} placeholder="Paste the guest’s review here. Leave it empty for a stars-only review." /></label>
          <label className="field"><span>What did you change? <span className="muted" style={{ fontWeight: 400 }}>optional</span></span><input className="input" value={fix} onChange={(e) => setFix(e.target.value)} placeholder="e.g. added a second cook on weekends" />
            <span className="muted" style={{ fontWeight: 400, fontSize: 13 }}>Only add what you really did. The reply never promises refunds or fixes on its own.</span>
          </label>
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
            <button type="button" className="btn btn-teal" onClick={() => write()}>{reply ? "Write it again" : "Write reply"}</button>
            {(id || text || reply) && <button type="button" className="btn btn-o" onClick={reset}>New review</button>}
          </div>
        </div>

        <div className="card" style={{ padding: 24, display: "flex", flexDirection: "column", gap: 14 }}>
          <h2 style={{ fontSize: 22 }}>Your reply</h2>
          {!reply ? (
            <div style={{ background: "var(--surface-2)", borderRadius: 18, padding: "24px 22px", display: "flex", flexDirection: "column", gap: 14 }}>
                            <span style={{ fontSize: 18, fontWeight: 500 }}>Your reply appears here</span>
              <ol style={{ margin: 0, paddingLeft: 20, display: "flex", flexDirection: "column", gap: 8, fontSize: 14, color: "var(--slate)", lineHeight: 1.45 }}>
                <li>Pick where the review is, add the guest&apos;s name and stars.</li>
                <li>Paste the review and press <b style={{ fontWeight: 500, color: "var(--ink)" }}>Write reply</b>.</li>
                <li>Edit anything, then copy it and paste it under the review.</li>
              </ol>
            </div>
          ) : (<>
          <div style={{ background: "#fff", borderRadius: 22, padding: 20, display: "flex", flexDirection: "column", gap: 12 }}>
            <div style={{ display: "flex", gap: 10 }}>
              <span style={{ flex: "none", width: 32, height: 32, borderRadius: "50%", background: "var(--surface-2)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 13, fontWeight: 500 }}>{(guest.trim() || "G").charAt(0).toUpperCase()}</span>
              <div style={{ background: "var(--parch)", borderRadius: "4px 14px 14px 14px", padding: "10px 14px", display: "flex", flexDirection: "column", gap: 4, fontSize: 14, minWidth: 0 }}>
                <span className="muted" style={{ fontSize: 12 }}><b style={{ fontWeight: 500, color: "var(--ink)" }}>{guest.trim() || "Guest"}</b> {platform} · <span style={{ color: "var(--saffron)" }}>{starsText(stars)}</span></span>
                <span style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{text.trim() || <span className="muted">Stars only, no written review.</span>}</span>
              </div>
            </div>
            <div style={{ display: "flex", gap: 10, flexDirection: "row-reverse" }}>
              <span title={profile.signer || "You"} style={{ flex: "none", width: 32, height: 32, borderRadius: "50%", background: "#003d3d", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 13, fontWeight: 600 }}>{(profile.signer || profile.name || "Y").charAt(0).toUpperCase()}</span>
              <textarea ref={box} aria-label="Reply" value={reply} onChange={(e) => setReply(e.target.value)} placeholder="Press “Write reply” and your reply appears here. You can edit every word." rows={5} style={{ flex: 1, minWidth: 0, background: "var(--surface-2)", border: "1px solid var(--line)", borderRadius: "14px 4px 14px 14px", padding: "10px 14px", font: "14px/1.45 var(--sans)", color: "var(--ink)", resize: "vertical" }} />
            </div>
            {reply && <span className="muted" style={{ fontSize: 12, textAlign: "right" }}>{reply.trim().length} characters{platform === "Google" && reply.length > 4000 ? " · Google allows up to 4,096" : ""}</span>}
          </div>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", justifyContent: "flex-end" }}>
            <button type="button" className="btn btn-o" onClick={another} disabled={!reply}>Another version</button>
            <button type="button" className="btn btn-o" onClick={async () => { if (await store("draft")) flash("Saved."); }} disabled={!reply.trim()}>Save</button>
            <button type="button" className="btn" onClick={copy} disabled={!reply.trim()}>{platformLinks[platform] ? `Copy & open ${platform}` : "Copy reply"}</button>
          </div>
          </>)}
          {id && reply.trim() && <button type="button" className="btn btn-o" style={{ alignSelf: "flex-end" }} onClick={async () => { if (await store("posted")) flash("Marked as posted."); }}>✓ Mark as posted</button>}
          {msg && <p className="notice" role="status">{msg}</p>}
        </div>
      </section>

      <section className="card" style={{ padding: 24, display: "flex", flexDirection: "column", gap: 16 }}>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 12, justifyContent: "space-between", alignItems: "center" }}>
          <h2 style={{ fontSize: 22 }}>Your reviews</h2>
          <div className="chips" role="group" aria-label="Filter">
            {([["all", "All"], ["draft", "To post"], ["posted", "Posted"]] as const).map(([k, l]) => <button key={k} type="button" className="chip-btn chip-dark" aria-pressed={filter === k} onClick={() => setFilter(k)}>{l} <span style={{ opacity: 0.6 }}>{counts[k]}</span></button>)}
          </div>
        </div>
        {!shown.length && <div className="cp-none"><span>{reviews.length ? (filter === "draft" ? "Every reply is posted." : "Nothing posted yet. Copy a reply, post it, then mark it as posted.") : "Replies you save show here, so you can see which reviews still need an answer."}</span>{reviews.length > 0 && <button type="button" className="ov-ghost" onClick={() => setFilter("all")}>Show all</button>}</div>}
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          {shown.map((r) => (
            <div key={r.id} className="rv-wrap">
            <button type="button" className="review-row" aria-pressed={r.id === id} onClick={() => open(r)} aria-label={`${r.guest || "Guest"}, ${r.stars} stars on ${r.platform}. ${r.status === "posted" ? "Posted" : "To post"}. Open`}>
              <span style={{ flex: "none", width: 40, height: 40, borderRadius: "50%", background: "#f1efe9", color: r.stars >= 4 ? "#0e4f4f" : r.stars === 3 ? "#2c4357" : "#a3352b", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 15, fontWeight: 600 }}>{(r.guest || "G").charAt(0).toUpperCase()}</span>
              <span style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", gap: 4 }}>
                <span style={{ fontSize: 13, display: "flex", flexWrap: "wrap", gap: "2px 8px", alignItems: "center" }}><b style={{ fontWeight: 500, fontSize: 15 }}>{r.guest || "Guest"}</b><span style={{ color: "#d39b1f", letterSpacing: 1 }}>{starsText(r.stars)}</span><span className="pill" style={{ background: "var(--surface-2)", color: "var(--slate)", fontSize: 11, padding: "1px 8px" }}>{r.platform}</span><span className="muted">{new Date(r.savedAt).toLocaleDateString("en-US", { month: "short", day: "numeric" })}</span></span>
                <span style={{ fontSize: 14, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>“{r.text || "Stars only"}”</span>
                {r.reply && <span style={{ fontSize: 13, color: "var(--slate)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", borderLeft: "2px solid var(--line)", paddingLeft: 10, marginTop: 2 }}>Your reply: {r.reply.split("\n")[0]}</span>}
              </span>
              <span className={r.status === "posted" ? "rv-st ok" : "rv-st"}><span aria-hidden />{r.status === "posted" ? "Posted" : "To post"}</span>
            </button>
            <button type="button" className="gx-del rv-del" onClick={() => remove(r)} aria-label={`Delete the review from ${r.guest || "this guest"}`} title="Delete"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" /></svg></button>
            </div>
          ))}
        </div>
      </section>
      {toast && <div className="hd-toast" role="status" aria-live="polite"><span>{toast.t}</span>{toast.undo && <button type="button" onClick={() => { toast.undo?.(); setToast(null); }}>Undo</button>}<button type="button" className="hd-toast-x" onClick={() => setToast(null)} aria-label="Dismiss">×</button></div>}
    </div>
  );
}
