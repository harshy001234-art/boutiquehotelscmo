import { firebaseAuthDomain, firebaseConfig } from "@/lib/firebaseConfig";

/** Firebase’s browser helper reads the public web app config from /__/firebase/init.json. */
export function GET(request: Request) {
  return Response.json({
    ...firebaseConfig,
    authDomain: firebaseAuthDomain(new URL(request.url).hostname),
  }, { headers: { "Cache-Control": "no-store" } });
}
