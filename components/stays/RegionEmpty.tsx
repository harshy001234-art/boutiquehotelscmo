import Link from "next/link";

export function RegionEmpty({ name }: { name: string }) {
  return (
    <div className="stays-empty-card region-empty">
      <div>
        <h2>No hotels listed in {name} yet</h2>
        <p>Browse another destination or see upcoming events.</p>
      </div>
      <div className="region-actions">
        <Link href="/stays#hotels" className="btn btn-sm">Browse all hotels</Link>
        <Link href="/stays/events" className="btn btn-o btn-sm">Explore events</Link>
      </div>
    </div>
  );
}
