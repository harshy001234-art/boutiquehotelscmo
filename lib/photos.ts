"use client";
import { useCallback, useEffect, useState } from "react";

export type Photo = { id: string; src: string; zoom: number; x: number; y: number; brightness: number; contrast: number; saturate: number; warmth: number; preset: string };

export const presets: { id: string; name: string; v: Pick<Photo, "brightness" | "contrast" | "saturate" | "warmth"> }[] = [
  { id: "original", name: "Original", v: { brightness: 1, contrast: 1, saturate: 1, warmth: 0 } },
  { id: "warm", name: "Warm", v: { brightness: 1.04, contrast: 1.02, saturate: 1.1, warmth: 0.45 } },
  { id: "film", name: "Film", v: { brightness: 1.03, contrast: 0.9, saturate: 0.82, warmth: 0.35 } },
  { id: "bright", name: "Bright", v: { brightness: 1.12, contrast: 0.97, saturate: 1.05, warmth: 0.1 } },
  { id: "moody", name: "Moody", v: { brightness: 0.9, contrast: 1.15, saturate: 0.85, warmth: 0.15 } },
  { id: "mono", name: "Mono", v: { brightness: 1.02, contrast: 1.1, saturate: 0, warmth: 0 } },
];

export const newPhoto = (src: string): Photo => ({ id: Math.random().toString(36).slice(2, 10), src, zoom: 1, x: 50, y: 50, preset: "original", ...presets[0].v });

export const filterCss = (p: Photo) => `brightness(${p.brightness}) contrast(${p.contrast}) saturate(${p.saturate}) sepia(${(p.warmth * 0.35).toFixed(3)})`;

/** Read a file, shrink it to at most 1600px and re-encode as JPEG to keep storage small. */
export async function compressImage(file: File, max = 1600): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const img = await loadImage(url);
    const s = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
    const c = document.createElement("canvas");
    c.width = Math.round(img.naturalWidth * s); c.height = Math.round(img.naturalHeight * s);
    c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
    return c.toDataURL("image/jpeg", 0.84);
  } finally { URL.revokeObjectURL(url); }
}

export function loadImage(src: string) {
  return new Promise<HTMLImageElement>((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error("Could not read that image")); i.src = src; });
}

/** Same maths as the CSS preview: object-fit cover + object-position + scale around the focal point. */
function drawCover(ctx: CanvasRenderingContext2D, img: CanvasImageSource, iw: number, ih: number, W: number, H: number, zoom = 1, x = 50, y = 50) {
  const s0 = Math.max(W / iw, H / ih);
  const dw0 = iw * s0, dh0 = ih * s0;
  const l0 = (W - dw0) * (x / 100), t0 = (H - dh0) * (y / 100);
  const px = W * (x / 100), py = H * (y / 100);
  ctx.drawImage(img, px + (l0 - px) * zoom, py + (t0 - py) * zoom, dw0 * zoom, dh0 * zoom);
}

function applyFilters(ctx: CanvasRenderingContext2D, W: number, H: number, p: Photo) {
  if (p.brightness === 1 && p.contrast === 1 && p.saturate === 1 && p.warmth === 0) return;
  const d = ctx.getImageData(0, 0, W, H); const a = d.data;
  const s = p.saturate, q = 1 - p.warmth * 0.35;
  for (let i = 0; i < a.length; i += 4) {
    let r = a[i] * p.brightness, g = a[i + 1] * p.brightness, b = a[i + 2] * p.brightness;
    r = (r - 128) * p.contrast + 128; g = (g - 128) * p.contrast + 128; b = (b - 128) * p.contrast + 128;
    const r1 = (0.213 + 0.787 * s) * r + (0.715 - 0.715 * s) * g + (0.072 - 0.072 * s) * b;
    const g1 = (0.213 - 0.213 * s) * r + (0.715 + 0.285 * s) * g + (0.072 - 0.072 * s) * b;
    const b1 = (0.213 - 0.213 * s) * r + (0.715 - 0.715 * s) * g + (0.072 + 0.928 * s) * b;
    a[i] = (0.393 + 0.607 * q) * r1 + (0.769 - 0.769 * q) * g1 + (0.189 - 0.189 * q) * b1;
    a[i + 1] = (0.349 - 0.349 * q) * r1 + (0.686 + 0.314 * q) * g1 + (0.168 - 0.168 * q) * b1;
    a[i + 2] = (0.272 - 0.272 * q) * r1 + (0.534 - 0.534 * q) * g1 + (0.131 + 0.869 * q) * b1;
  }
  ctx.putImageData(d, 0, 0);
}

/** Render an edited photo into a JPEG of the given aspect ratio, ready for email. */
export async function bakePhoto(p: Photo, aspect: number, width = 1200) {
  const W = width, H = Math.round(width / aspect);
  const c = document.createElement("canvas"); c.width = W; c.height = H;
  const ctx = c.getContext("2d")!;
  const img = await loadImage(p.src);
  drawCover(ctx, img, img.naturalWidth, img.naturalHeight, W, H, p.zoom, p.x, p.y);
  applyFilters(ctx, W, H, p);
  return c.toDataURL("image/jpeg", 0.85);
}

/** Render an SVG scene string into a JPEG of the given aspect ratio. */
export async function bakeSvg(svg: string, aspect: number, width = 1200) {
  const W = width, H = Math.round(width / aspect);
  const sized = svg.replace("<svg ", `<svg width="${W}" height="${H}" `).replace(/width="100%" height="100%"/, "");
  const img = await loadImage("data:image/svg+xml;charset=utf-8," + encodeURIComponent(sized));
  const c = document.createElement("canvas"); c.width = W; c.height = H;
  c.getContext("2d")!.drawImage(img, 0, 0, W, H);
  return c.toDataURL("image/jpeg", 0.88);
}

/** The hotel's photo library, stored in this browser for now (Firebase Storage later). */
export function usePhotos(uid?: string) {
  const k = uid ? `bhcmo-photos-${uid}` : "";
  const [photos, setPhotos] = useState<Photo[]>([]);
  useEffect(() => {
    if (!k) return;
    try { const raw = localStorage.getItem(k); if (raw) setPhotos(JSON.parse(raw)); } catch {}
  }, [k]);
  const save = useCallback((v: Photo[]) => {
    setPhotos(v);
    if (!k) return true;
    try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; }
  }, [k]);
  return [photos, save] as const;
}
