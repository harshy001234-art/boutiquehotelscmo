import { NextResponse } from "next/server";
import { bookingLinkFor } from "@/lib/proposalServer";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** From an accepted proposal to the hotel's own booking engine, on the guest's dates. */
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const url = await bookingLinkFor(id).catch(() => null);
  return NextResponse.redirect(url || new URL(`/p/${id}`, req.url).toString(), 302);
}
