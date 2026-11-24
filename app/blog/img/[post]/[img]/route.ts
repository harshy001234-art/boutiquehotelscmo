import { postImage } from "@/lib/blogServer";

/** Serves a blog image (cover or inline) stored in Firestore, with long caching. */
export async function GET(_: Request, { params }: { params: Promise<{ post: string; img: string }> }) {
  const { post, img } = await params;
  const im = await postImage(post, img.replace(/\.(jpe?g|png|webp)$/i, ""));
  if (!im) return new Response("Not found", { status: 404 });
  return new Response(new Uint8Array(im.bytes), { headers: { "content-type": im.type, "cache-control": "public, max-age=86400, s-maxage=604800, stale-while-revalidate=604800" } });
}
