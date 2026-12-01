"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

/** Two clear halves of Campaigns: emails you write, and emails that go out by themselves around each stay. */
export function CampaignTabs() {
  const path = usePathname();
  const tabs = [["/campaigns", "Your emails"], ["/campaigns/journey", "Automatic guest emails"], ["/templates", "Designs"]];
  return (
    <nav aria-label="Campaigns" className="seg-tabs">
      {tabs.map(([href, label]) => <Link key={href} href={href} className="chip-btn" aria-pressed={path === href} aria-current={path === href ? "page" : undefined} style={{ display: "inline-flex", alignItems: "center", textDecoration: "none" }}>{label}</Link>)}
    </nav>
  );
}
