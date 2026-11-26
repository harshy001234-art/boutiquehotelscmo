import { listingPhoto } from "@/lib/staysServer";

/** A hotel photo. URLs carry a version, so they can be cached for a long time. */
export async function GET(_: Request, { params }: { params: Promise<{ slug: string; id: string }> }) {
  const { slug, id } = await params;
  const im = await listingPhoto(slug, id).catch(() => null);
  if (!im) return new Response("Not found", { status: 404 });
  return new Response(new Uint8Array(im.bytes), { headers: { "content-type": im.type, "cache-control": "public, max-age=604800, s-maxage=2592000, immutable" } });
}
