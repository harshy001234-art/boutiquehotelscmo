import { MIN_HOTEL_PHOTOS } from "@/lib/stays";

export function PhotoRequirement({ count }: { count: number }) {
  const remaining = Math.max(0, MIN_HOTEL_PHOTOS - count);
  return (
    <div className="hp-photo-requirement" data-complete={remaining === 0}>
      <span className="hp-photo-requirement-icon" aria-hidden="true">
        <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
          <path d={remaining ? "M4 5h16v14H4zM6 16l4-4 3 3 2-2 3 3M15 9h.01" : "m5 12 4 4L19 6"} />
        </svg>
      </span>
      <div className="hp-photo-requirement-copy" role="status">
        <strong>{remaining === 0 ? "Photo minimum met" : count ? `Add ${remaining} more ${remaining === 1 ? "photo" : "photos"}` : "Add at least 3 photos"}</strong>
        <span>{remaining ? "Required to publish" : "The first photo is your cover"}</span>
      </div>
      <div className="hp-photo-requirement-progress" aria-hidden="true">
        <span>{Math.min(count, MIN_HOTEL_PHOTOS)} of {MIN_HOTEL_PHOTOS}</span>
        <div>{Array.from({ length: MIN_HOTEL_PHOTOS }, (_, index) => <i key={index} data-added={index < count} />)}</div>
      </div>
    </div>
  );
}
