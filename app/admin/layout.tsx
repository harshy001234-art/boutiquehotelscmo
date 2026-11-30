"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";
import { Logo } from "@/components/Logo";
import { useAuth } from "@/lib/auth";
import { isAdminEmail } from "@/lib/blogCms";

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const { user, loading, demo, signOut } = useAuth();
  const router = useRouter();
  const path = usePathname();
  useEffect(() => { if (!loading && !user) router.replace(`/login?next=${encodeURIComponent(path || "/admin/blog")}`); }, [loading, user, router, path]);

  if (loading || !user) return <div style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center" }}><span className="muted">Opening admin…</span></div>;
  const allowed = demo || isAdminEmail(user.email);
  return (
    <div style={{ minHeight: "100vh" }}>
      <meta name="robots" content="noindex,nofollow" />
      <header style={{ background: "var(--parch)", borderBottom: "1px solid rgba(0,31,31,.08)", position: "sticky", top: 0, zIndex: 20 }}>
        <div className="container" style={{ minHeight: 60, display: "flex", alignItems: "center", gap: 20, flexWrap: "wrap" }}>
          <Logo href="/admin/blog" size={17} />
          <span className="pill" style={{ background: "var(--meadow)", color: "var(--forest)" }}>Admin</span>
          {allowed && (
            <nav style={{ display: "flex", gap: 4, flex: 1, fontSize: 14 }}>
              {[["/admin/blog", "Posts"], ["/admin/blog/edit", "New post"], ["/admin/hotels", "Hotel pages"]].map(([h, l]) => <Link key={h} href={h} style={{ padding: "7px 12px", borderRadius: 18, color: "var(--ink)", textDecoration: "none", background: path === h ? "var(--meadow)" : "transparent" }}>{l}</Link>)}
              <a href="/blog" target="_blank" rel="noopener" style={{ padding: "7px 12px", color: "var(--slate)", textDecoration: "none" }}>View blog ↗</a>
            </nav>
          )}
          <span style={{ marginLeft: "auto", display: "flex", gap: 12, alignItems: "center", fontSize: 13, color: "var(--slate)" }}>
            <span className="hide-sm">{user.email}</span>
            <button type="button" onClick={async () => { await signOut(); router.replace("/login?next=/admin/blog"); }} style={{ border: "1px solid #d9d5ca", background: "none", color: "var(--ink)", borderRadius: 18, padding: "6px 12px", cursor: "pointer", font: "13px var(--sans)" }}>Log out</button>
          </span>
        </div>
      </header>
      {demo && <p className="notice container" style={{ marginTop: 16 }}>Demo mode: posts are saved in this browser only and won&apos;t appear on the public blog.</p>}
      <main className="container" style={{ padding: "32px 24px 80px" }}>
        {allowed ? children : (
          <div className="card" style={{ maxWidth: 520, margin: "60px auto", padding: 32, display: "flex", flexDirection: "column", gap: 12 }}>
            <h1 style={{ fontSize: 30 }}>Admins only</h1>
            <p className="muted">{user.email} isn&apos;t a blog admin. Log in with an admin account to write and publish posts.</p>
            <div style={{ display: "flex", gap: 10 }}><button type="button" className="btn btn-sm" onClick={async () => { await signOut(); router.replace("/login?next=/admin/blog"); }}>Switch account</button><Link href="/" className="btn btn-o btn-sm">Go home</Link></div>
          </div>
        )}
      </main>
    </div>
  );
}
