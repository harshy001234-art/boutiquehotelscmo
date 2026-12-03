import type { Metadata, Viewport } from "next";
import { OfferMark } from "@/components/OfferMark";
import { Clarity } from "@/components/Clarity";
import { BRAND, DESCRIPTION, KEYWORDS, SITE, TAGLINE } from "@/lib/seo";
import "@fontsource-variable/geist";
import "@astryxdesign/core/reset.css";
import "@astryxdesign/core/astryx.css";
import "@astryxdesign/theme-neutral/theme.css";
import "./globals.css";
import { googleFontsHref } from "@/lib/templates";
import { AuthProvider } from "@/lib/auth";
import { SmoothScroll } from "@/components/SmoothScroll";
import { BrandTheme } from "@/components/BrandTheme";

export const metadata: Metadata = {
  metadataBase: new URL(SITE),
  title: { default: `${TAGLINE} | ${BRAND}`, template: `%s | ${BRAND}` },
  description: DESCRIPTION,
  applicationName: BRAND,
  keywords: KEYWORDS,
  authors: [{ name: BRAND, url: SITE }],
  creator: BRAND,
  publisher: BRAND,
  category: "Business software",
  icons: { icon: "/favicon.svg", apple: "/apple-touch-icon.png" },
  openGraph: { type: "website", siteName: BRAND, locale: "en_US", url: SITE, title: `${TAGLINE} | ${BRAND}`, description: DESCRIPTION },
  twitter: { card: "summary_large_image", title: `${TAGLINE} | ${BRAND}`, description: DESCRIPTION },
  robots: { index: true, follow: true, googleBot: { index: true, follow: true, "max-image-preview": "large", "max-snippet": -1, "max-video-preview": -1 } },
  formatDetection: { telephone: false, email: false, address: false },
};

export const viewport: Viewport = { themeColor: "#f7f6f2", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-US" translate="no">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        {/* eslint-disable-next-line @next/next/no-page-custom-font */}
        <link href={googleFontsHref} rel="stylesheet" />
      </head>
      <body>
        {/* If a script file is missing (old page after a new deploy), reload once to get the fresh page. */}
        <script dangerouslySetInnerHTML={{ __html: `window.addEventListener("error",function(e){var t=e&&e.target;if(t&&t.tagName==="SCRIPT"&&/\\/_next\\/static\\//.test(t.src||"")){try{if(sessionStorage.getItem("bhcmo-reloaded"))return;sessionStorage.setItem("bhcmo-reloaded","1");setTimeout(function(){sessionStorage.removeItem("bhcmo-reloaded")},30000)}catch(_){}location.reload()}},true);` }} />
        <SmoothScroll />
        <Clarity />
        <BrandTheme><AuthProvider>{children}</AuthProvider></BrandTheme>
        <OfferMark />
      </body>
    </html>
  );
}
