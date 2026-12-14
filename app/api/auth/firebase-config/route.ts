import { firebaseAuthDomain, firebaseConfig, OWN_HOSTS } from "@/lib/firebaseConfig";

/** Firebase’s browser helper reads the public web app config from /__/firebase/init.json. */
export function GET(request: Request) {
  const requestUrl = new URL(request.url);
  // Hostinger proxies requests through an internal app hostname. Prefer its
  // forwarded public host so Firebase's helper config stays on our domain.
  const candidates = [
    request.headers.get("x-forwarded-host"),
    request.headers.get("host"),
    requestUrl.hostname,
  ].flatMap((value) => value ? value.split(",").map((part) => part.trim()) : [])
    .map((host) => {
      try { return new URL(`https://${host}`).hostname.toLowerCase(); }
      catch { return ""; }
    });
  const hostname = candidates.find((host) => OWN_HOSTS.includes(host)) || requestUrl.hostname;
  return Response.json({
    ...firebaseConfig,
    authDomain: firebaseAuthDomain(hostname),
  }, { headers: { "Cache-Control": "no-store" } });
}
