import { imgCache } from "@/lib/imageCache";

export const runtime = "nodejs";

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const id = (await params).id.replace(/\.(jpe?g|png)$/, "");
  const it = imgCache.get(id);
  if (!it || it.exp < Date.now()) return new Response("Not found", { status: 404 });
  return new Response(new Uint8Array(it.buf), { headers: { "content-type": it.type, "cache-control": "no-store" } });
}
