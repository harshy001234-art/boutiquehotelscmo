"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Logo } from "@/components/Logo";
import { useAuth } from "@/lib/auth";
import { useProfile } from "@/lib/profile";
import { BillingBanner, PlanBadge } from "@/components/BillingPanel";
import { useBilling } from "@/lib/useBilling";
import { VerifyEmail } from "@/components/auth/VerifyEmail";

const nav = [
  ["/dashboard", "Home"],
  ["/inbox", "Inbox"],
  ["/campaigns", "Emails"],
  ["/guests", "Guests"],
  ["/reviews", "Reviews"],
  ["/hotel-page", "Hotel page"],
  ["/google", "Google"],
];
/** Pages that live under a tab without being one (Designs is part of Emails). */
const under: Record<string, string> = { "/templates": "/campaigns", "/welcome": "/dashboard", "/calendar": "/campaigns" };

const mi = (d: string) => <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" strokeLinecap="round" aria-hidden style={{ flex: "none", opacity: 0.75 }}><path d={d} /></svg>;

export default function AppLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const path = usePathname();
  const { user, loading, signOut, demo, needsVerification } = useAuth();
  const { profile, ready } = useProfile(user?.uid);
  const [menu, setMenu] = useState(false);
  const { billing } = useBilling();
  const acct = useRef<HTMLDivElement>(null);
  const leaving = useRef(false);
  const [closing, setClosing] = useState(false);
  const logOut = async () => { leaving.current = true; setClosing(true); setMenu(false); try { await signOut(); } finally { window.location.replace("/"); } };
  useEffect(() => {
    if (!menu) return;
    const close = (e: MouseEvent | KeyboardEvent) => { if (e instanceof KeyboardEvent ? e.key === "Escape" : !acct.current?.contains(e.target as Node)) setMenu(false); };
    document.addEventListener("mousedown", close); document.addEventListener("keydown", close);
    return () => { document.removeEventListener("mousedown", close); document.removeEventListener("keydown", close); };
  }, [menu]);
  useEffect(() => setMenu(false), [path]);

  useEffect(() => {
    if (!loading && !user && !leaving.current) router.replace(path && path !== "/dashboard" ? `/login?next=${encodeURIComponent(path)}` : "/login");
  }, [loading, user, router]);
  useEffect(() => {
    if (user && ready && !profile && !needsVerification) router.replace("/signup");
  }, [user, ready, profile, router]);

  if (user && needsVerification) return <div style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", padding: 24 }}><VerifyEmail /></div>;
  if (loading || !user || !ready || !profile) {
    return <div style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center" }}><span className="muted">{closing || leaving.current ? "Closing your studio…" : "Opening your studio…"}</span></div>;
  }

  const initial = (user.name || user.email || "?").charAt(0).toUpperCase();
  const hotelInitial = (profile.name.replace(/^the\s+/i, "") || "?").charAt(0).toUpperCase();
  return (
    <div style={{ minHeight: "100vh" }}>
      {demo && <div style={{ background: "var(--butter)", color: "#6b4a0f", fontSize: 13, textAlign: "center", padding: "8px 16px" }}>Demo mode: add your Firebase keys to .env.local to turn on real accounts.</div>}
      <BillingBanner billing={billing} />
      <header style={{ background: "var(--parch)", borderBottom: "1px solid rgba(0,31,31,.06)", position: "sticky", top: 0, zIndex: 20 }}>
        <div className="container" style={{ minHeight: 64, display: "flex", flexWrap: "wrap", alignItems: "center", gap: "8px 24px", paddingTop: 8 }}>
          <Logo href="/" size={19} />
          <nav aria-label="App" className="app-nav" style={{ display: "flex", flexWrap: "nowrap", gap: 2, flex: 1, minWidth: 0, fontSize: 14, fontWeight: 500 }}>
            {nav.map(([href, label]) => {
              const base = "/" + (path || "").split("/")[1];
              const active = path === href || under[base] === href || (href !== "/dashboard" && path?.startsWith(href.split("/").slice(0, 2).join("/")));
              return <Link key={href} href={href} className="app-tab" aria-current={active ? "page" : undefined} style={{ padding: "8px 12px", borderRadius: 10, whiteSpace: "nowrap", textDecoration: "none", color: active ? "var(--ink)" : "var(--slate)", background: active ? "#fff" : "transparent", boxShadow: active ? "0 0 0 1px var(--line)" : "none" }}>{label}</Link>;
            })}
          </nav>
          <div className="app-account" ref={acct} style={{ position: "relative" }}>
            <button type="button" className="acct-btn" onClick={() => setMenu((m) => !m)} aria-haspopup="menu" aria-expanded={menu}>
                            <span className="hide-sm"><PlanBadge billing={billing} /></span>
              <span style={{ width: 34, height: 34, borderRadius: "50%", background: profile.color || "var(--forest)", color: "#fff", fontWeight: 500, display: "flex", alignItems: "center", justifyContent: "center", fontFamily: "var(--serif)", fontStyle: "italic", fontSize: 16 }}>{hotelInitial}</span>
              <svg width="10" height="6" viewBox="0 0 10 6" aria-hidden style={{ transform: menu ? "rotate(180deg)" : "none", transition: "transform .2s ease" }}><path d="M1 1l4 4 4-4" fill="none" stroke="currentColor" strokeWidth="1.5" /></svg>
            </button>
            {menu && (
              <div role="menu" className="card acct-menu" style={{ position: "absolute", right: 0, top: 48, width: 260, padding: 8, display: "flex", flexDirection: "column", zIndex: 30, animation: "fadeUp .18s ease both" }}>
                <div style={{ display: "flex", gap: 12, alignItems: "center", padding: "10px 12px 12px" }}>
                  <span style={{ flex: "none", width: 38, height: 38, borderRadius: "50%", background: profile.color || "var(--forest)", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontFamily: "var(--serif)", fontStyle: "italic", fontSize: 17 }}>{hotelInitial}</span>
                  <span style={{ minWidth: 0, display: "flex", flexDirection: "column", gap: 2 }}>
                    <b style={{ fontWeight: 500, fontSize: 14, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{user.name || profile.name}</b>
                    <span style={{ fontSize: 13, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{profile.name}</span>
                    <span style={{ marginTop: 4 }}><PlanBadge billing={billing} big /></span>
                    <span className="muted" style={{ fontSize: 12, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{user.email}</span>
                  </span>
                </div>
                <div style={{ height: 1, background: "#f0eee8", margin: "0 4px 6px" }} />
                <Link role="menuitem" href="/settings" onClick={() => setMenu(false)}>{mi("M3 21V8l9-5 9 5v13M9 21v-6h6v6")}Hotel profile</Link>
                <Link role="menuitem" href="/hotel-page" onClick={() => setMenu(false)}>{mi("M12 21s-7-5.5-7-11a7 7 0 0 1 14 0c0 5.5-7 11-7 11zM12 12a2 2 0 1 0 0-4 2 2 0 0 0 0 4z")}Your hotel page</Link>
                <Link role="menuitem" href="/billing" onClick={() => setMenu(false)}>{mi("M3 6h18v12H3zM3 10h18M7 15h3")}Plan &amp; billing</Link>
                <Link role="menuitem" href="/calendar" onClick={() => setMenu(false)}>{mi("M4 6h16v15H4zM4 10h16M8 3v4M16 3v4")}Calendar &amp; dates</Link>
                <Link role="menuitem" href="/" onClick={() => setMenu(false)}>{mi("M3 11l9-7 9 7M5 10v10h14V10")}Go to website</Link>
                <div style={{ height: 1, background: "#f0eee8", margin: "6px 4px" }} />
                <button role="menuitem" type="button" onClick={logOut} style={{ color: "var(--oxblood)" }}>{mi("M15 4h4v16h-4M10 8l-4 4 4 4M6 12h10")}Log out</button>
              </div>
            )}
          </div>
        </div>
      </header>
      <main className="container" style={{ padding: "40px 24px 80px" }}>{children}</main>
    </div>
  );
}
