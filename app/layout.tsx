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
        <SmoothScroll />
        <AuthProvider>{children}</AuthProvider>
      </body>
    </html>
  );
}
