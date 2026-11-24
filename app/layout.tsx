import type { Metadata } from "next";
import "./globals.css";
import { googleFontsHref } from "@/lib/templates";
import { AuthProvider } from "@/lib/auth";
import { SmoothScroll } from "@/components/SmoothScroll";
import "lenis/dist/lenis.css";

export const metadata: Metadata = {
  title: { default: "boutiquehotelscmo · Marketing studio for boutique hotels", template: "%s · boutiquehotelscmo" },
  description: "Emails, social posts and review replies that sound like your hotel. Win more direct bookings without an agency.",
  metadataBase: new URL("https://boutiquehotelscmo.com"),
  icons: { icon: "/favicon.svg", apple: "/apple-touch-icon.png" },
  openGraph: { title: "boutiquehotelscmo", description: "The marketing studio for boutique hotels.", url: "https://boutiquehotelscmo.com", siteName: "boutiquehotelscmo", type: "website" },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" translate="no">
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
        <AuthProvider>{children}</AuthProvider>
      </body>
    </html>
  );
}
