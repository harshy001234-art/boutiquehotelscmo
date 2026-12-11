/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Hostinger build machines report 60+ CPUs; a few workers are enough and use far less memory.
  experimental: { cpus: 4 },
  // Google sign-in through our own domain. Browsers block the storage a sign-in window on another domain
  // (the default *.firebaseapp.com) needs, which ends sign-in with an unhelpful error. Serving Firebase's
  // sign-in helper here lets NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN be our own domain.
  async rewrites() {
    const firebase = `https://${process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || "boutiquehotelscmo-54af2"}.firebaseapp.com`;
    return [
      { source: "/__/auth/:path*", destination: `${firebase}/__/auth/:path*` },
      { source: "/__/firebase/init.json", destination: `${firebase}/__/firebase/init.json` },
    ];
  },
  async headers() {
    return [
      {
        // Pages: never let the hosting CDN or the browser keep an old page for long. After a deploy the old
        // page points at script files that no longer exist, which shows as a blank or stuck screen.
        source: "/((?!_next/static|_next/image|__/auth|favicon|apple-touch-icon|.*\\.(?:png|jpg|jpeg|svg|webp|ico|woff2?)$).*)",
        headers: [{ key: "Cache-Control", value: "public, max-age=0, s-maxage=60, must-revalidate" }],
      },
      {
        source: "/:locale(es|fr|de)/:path*",
        headers: [{ key: "Content-Language", value: ":locale" }],
      },
      {
        source: "/:route(signup|login|verify)",
        headers: [{ key: "Cache-Control", value: "private, no-store" }],
      },
      {
        // Script and style files have unique names per build, so they can be cached forever.
        source: "/_next/static/:path*",
        headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }],
      },
    ];
  },
};

export default nextConfig;
