import Link from "next/link";

export function RegionEmpty({ name, eventsHref }: { name: string; eventsHref: string }) {
  return (
    <div className="stays-empty-card region-empty">
      <div>
        <h2>No hotels listed in {name} yet</h2>
        <p>See what’s on in the area, or look for a stay in another destination.</p>
      </div>
      <div className="region-actions">
        <Link href={eventsHref} className="btn btn-sm">See local events</Link>
        <Link href="/stays#hotels" className="btn btn-o btn-sm">Browse all hotels</Link>
      </div>
    </div>
  );
}
