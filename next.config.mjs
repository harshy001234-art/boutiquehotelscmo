/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Hostinger build machines report 60+ CPUs; a few workers are enough and use far less memory.
  experimental: { cpus: 4 },
  async headers() {
    return [
      {
        // Pages: never let the hosting CDN or the browser keep an old page for long. After a deploy the old
        // page points at script files that no longer exist, which shows as a blank or stuck screen.
        source: "/((?!_next/static|_next/image|favicon|apple-touch-icon|.*\\.(?:png|jpg|jpeg|svg|webp|ico|woff2?)$).*)",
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
