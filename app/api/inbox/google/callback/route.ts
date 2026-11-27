import { NextResponse } from "next/server";
import { gFinish } from "@/lib/inbox/server";
import { siteUrl } from "@/lib/blogCms";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Google redirects here after the hotel signs in. */
export async function GET(req: Request) {
  const u = new URL(req.url);
  const code = u.searchParams.get("code"), state = u.searchParams.get("state");
  if (!code || !state) return NextResponse.redirect(`${siteUrl}/inbox?g=${u.searchParams.get("error") === "access_denied" ? "denied" : "failed"}`);
  return NextResponse.redirect(siteUrl + (await gFinish(code, state, siteUrl, u.searchParams.get("scope") || "")));
}
