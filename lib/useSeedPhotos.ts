"use client";
import { useEffect, useRef } from "react";
import { useHotelDoc } from "./db";
import { compressImage, newPhoto, usePhotos } from "./photos";
import { photoUrl } from "./stays";

/**
 * Once the hotel page is live, its photos become the email photos, so every design shows the real hotel.
 * Only when the email library is empty, and only once: photos the hotel removes later stay removed.
 */
export function useSeedPhotos(uid: string | undefined, getToken: () => Promise<string | null | undefined>, page: string, off = false) {
  const [photos, setPhotos, meta] = usePhotos(uid);
  const { value: flag, ready, save } = useHotelDoc<{ fromPageAt?: number }>(uid, { sub: ["meta", "photos"], localName: "photos-meta" });
  const tried = useRef(false);
  const last = useRef(0);
  // Try again on another page (at most once a minute) until the hotel page is live.
  useEffect(() => { if (Date.now() - last.current > 60_000) tried.current = false; }, [page]);
  useEffect(() => {
    if (off || !uid || tried.current || !meta.ready || meta.error || !ready || flag?.fromPageAt || photos.length) return;
    tried.current = true; last.current = Date.now();
    (async () => {
      try {
        const r = await fetch("/api/stays", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action: "get", idToken: await getToken() }) });
        if (!r.ok) return;
        const l = ((await r.json()) as { listing?: { slug?: string; published?: boolean; photos?: { id: string; v: number }[] } }).listing;
        if (!l?.published || !l.slug || !l.photos?.length) return;
        const picked = [];
        for (const ph of l.photos.slice(0, 3)) {
          try {
            const b = await (await fetch(photoUrl(l.slug, ph))).blob();
            picked.push(newPhoto(await compressImage(new File([b], `${ph.id}.jpg`, { type: b.type || "image/jpeg" }))));
          } catch { /* skip a photo that won't load */ }
        }
        if (!picked.length) return;
        setPhotos(picked);
        await save({ fromPageAt: Date.now() });
      } catch { tried.current = false; }
    })();
  }, [off, uid, meta.ready, meta.error, ready, flag?.fromPageAt, photos.length, getToken, setPhotos, save]);
}
