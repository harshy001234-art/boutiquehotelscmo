import Link from "next/link";
import { timeLeft } from "@/lib/useBilling";

/** Free-trial strip: time left, what the trial includes on this page, and the way to a plan. */
export function TrialStrip({ endsAt, items }: { endsAt?: string; items: string[] }) {
  const left = endsAt ? timeLeft(endsAt) : "";
  return (
    <div className="trial" role="status">
      <span className="trial-tag">Free trial{left && <span className="trial-left">{left}</span>}</span>
      <span className="trial-inc"><span className="trial-k">Includes</span>{items.map((t) => <span key={t} className="trial-chip">{t}</span>)}</span>
      <Link href="/billing" className="trial-cta">Upgrade<span aria-hidden>→</span></Link>
    </div>
  );
}
