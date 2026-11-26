import Link from "next/link";

const DOT = { info: "#6b55c7", warn: "#c98a1b", danger: "#c0392b", success: "#2a7a4b" } as const;

/** One-line status message: white, bordered, a colored dot for its meaning, an optional action on the right. */
export function Notice({ tone = "info", children, action }: { tone?: keyof typeof DOT; children: React.ReactNode; action?: { href: string; label: string } }) {
  return (
    <div role="status" style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap", background: "#fff", border: "1px solid var(--line)", borderRadius: 14, padding: "12px 14px 12px 16px", fontSize: 14, color: "var(--ink)" }}>
      <span aria-hidden style={{ width: 8, height: 8, borderRadius: "50%", background: DOT[tone], flex: "none" }} />
      <span style={{ flex: "1 1 260px", lineHeight: 1.4 }}>{children}</span>
      {action && <Link href={action.href} className="btn btn-o btn-sm" style={{ flex: "none" }}>{action.label}</Link>}
    </div>
  );
}
