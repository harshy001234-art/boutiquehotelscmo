"use client";

import { useState } from "react";
import type { EventArtwork } from "@/lib/eventArtwork";

export function EventCover({ artwork, name }: { artwork: EventArtwork; name: string }) {
  const [failed, setFailed] = useState(false);
  if (failed) return null;
  return (
    <figure className="event-detail-cover">
      <div className="event-detail-image" data-poster={artwork.poster || undefined}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={artwork.url} alt={`${name} event artwork`} fetchPriority="high" referrerPolicy="no-referrer" onError={() => setFailed(true)} />
      </div>
      <figcaption>Image from <a href={artwork.sourceUrl} target="_blank" rel="noopener">{artwork.credit}</a></figcaption>
    </figure>
  );
}
