import { NextResponse } from "next/server";
import { revalidatePath, revalidateTag } from "next/cache";
import { firebaseConfig } from "@/lib/firebaseConfig";
import { isAdminEmail } from "@/lib/blogCms";
import { BLOG_TAG } from "@/lib/blogServer";

/** Called by the admin editor after saving, so published changes show up immediately. */
export async function POST(req: Request) {
  const { idToken, slugs } = (await req.json().catch(() => ({}))) as { idToken?: string; slugs?: string[] };
  if (!idToken) return NextResponse.json({ error: "Sign in first." }, { status: 401 });
  const r = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${firebaseConfig.apiKey}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ idToken }) });
  const u = (await r.json().catch(() => ({}))) as { users?: { email?: string; emailVerified?: boolean }[] };
  const who = u.users?.[0];
  if (!r.ok || !who?.emailVerified || !isAdminEmail(who.email)) return NextResponse.json({ error: "Not allowed." }, { status: 403 });
  revalidateTag(BLOG_TAG, "max");
  revalidatePath("/blog");
  revalidatePath("/sitemap.xml");
  revalidatePath("/blog/rss.xml");
  for (const s of (slugs || []).slice(0, 10)) if (/^[a-z0-9-]{1,90}$/.test(s)) { revalidatePath(`/blog/${s}`); revalidatePath(`/blog/${s.replace(/^(blog-)+/, "")}`); }
  return NextResponse.json({ ok: true });
}
