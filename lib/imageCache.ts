/** Short-lived in-memory image store so Brevo can fetch our baked photos by URL. */
type Item = { buf: Buffer; type: string; exp: number };
const g = globalThis as unknown as { __bhcmoImgs?: Map<string, Item> };
export const imgCache = (g.__bhcmoImgs ??= new Map<string, Item>());
export function putImage(buf: Buffer, type: string) {
  const now = Date.now();
  for (const [k, v] of imgCache) if (v.exp < now) imgCache.delete(k);
  const id = crypto.randomUUID().replace(/-/g, "");
  imgCache.set(id, { buf, type, exp: now + 10 * 60_000 });
  return id;
}
