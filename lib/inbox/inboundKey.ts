import { timingSafeEqual } from "crypto";

/** The inbound webhook URL carries ?key=INBOUND_SECRET; nothing else can post mail in. */
export function inboundKeyOk(req: Request) {
  const want = process.env.INBOUND_SECRET || "";
  const got = new URL(req.url).searchParams.get("key") || "";
  return want.length >= 16 && got.length === want.length && timingSafeEqual(Buffer.from(got), Buffer.from(want));
}
