"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Logo } from "@/components/Logo";
import { useAuth } from "@/lib/auth";
import { useProfile } from "@/lib/profile";

const nav = [
  ["/dashboard", "Dashboard"],
  ["/campaigns", "Campaigns"],
  ["/templates", "Designs"],
  ["/guests", "Guests"],
  ["/reviews", "Reviews"],
  ["/calendar", "Calendar"],
  ["/settings", "Hotel profile"],
];

export default function AppLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const path = usePathname();
  const { user, loading, signOut, demo } = useAuth();
  const { profile, ready } = useProfile(user?.uid);
  const [menu, setMenu] = useState(false);

  useEffect(() => {
    if (!loading && !user) router.replace("/login");
  }, [loading, user, router]);
  useEffect(() => {
    if (user && ready && !profile) router.replace("/signup");
  }, [user, ready, profile, router]);

  if (loading || !user || !ready || !profile) {
    return <div style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center" }}><span className="muted">Opening your studio…</span></div>;
  }

  const initial = (user.name || user.email || "?").charAt(0).toUpperCase();
  return (
    <div style={{ minHeight: "100vh" }}>
      {demo && <div style={{ background: "var(--butter)", color: "#6b4a0f", fontSize: 13, textAlign: "center", padding: "8px 16px" }}>Demo mode: add your Firebase keys to .env.local to turn on real accounts.</div>}
      <header style={{ background: "var(--parch)", borderBottom: "1px solid rgba(0,31,31,.06)", position: "sticky", top: 0, zIndex: 20 }}>
        <div className="container" style={{ minHeight: 64, display: "flex", flexWrap: "wrap", alignItems: "center", gap: "8px 32px", paddingTop: 8 }}>
          <Logo href="/dashboard" size={19} />
          <nav aria-label="App" className="app-nav" style={{ display: "flex", flexWrap: "wrap", gap: 4, flex: 1, fontSize: 14, fontWeight: 500 }}>
            {nav.map(([href, label]) => {
              const active = path === href || (href !== "/dashboard" && path?.startsWith(href.split("/").slice(0, 2).join("/")));
              return <Link key={href} href={href} style={{ padding: "8px 14px", borderRadius: 22, textDecoration: "none", color: active ? "var(--ink)" : "var(--slate)", background: active ? "var(--meadow)" : "transparent" }}>{label}</Link>;
            })}
          </nav>
          <div className="app-account" style={{ position: "relative", display: "flex", alignItems: "center", gap: 10, fontSize: 14 }}>
            <span className="muted hide-sm">{profile.name}</span>
            <button type="button" onClick={() => setMenu((m) => !m)} aria-label="Account menu" aria-expanded={menu} style={{ width: 36, height: 36, borderRadius: "50%", border: 0, background: "var(--butter)", fontWeight: 500, cursor: "pointer" }}>{initial}</button>
            {menu && (
              <div className="card" style={{ position: "absolute", right: 0, top: 46, width: 220, padding: 8, display: "flex", flexDirection: "column", zIndex: 30 }}>
                <span className="muted" style={{ fontSize: 13, padding: "8px 10px", overflow: "hidden", textOverflow: "ellipsis" }}>{user.email}</span>
                <Link href="/settings" onClick={() => setMenu(false)} style={{ padding: "10px", borderRadius: 10, textDecoration: "none" }}>Hotel profile</Link>
                <button type="button" onClick={async () => { await signOut(); router.replace("/"); }} style={{ textAlign: "left", padding: 10, border: 0, borderRadius: 10, background: "transparent", font: "15px var(--sans)", cursor: "pointer" }}>Log out</button>
              </div>
            )}
          </div>
        </div>
      </header>
      <main className="container" style={{ padding: "40px 24px 80px" }}>{children}</main>
    </div>
  );
}
