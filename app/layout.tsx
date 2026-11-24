import type { Metadata } from "next";
import "./globals.css";
import { AuthProvider } from "@/lib/auth";

export const metadata: Metadata = {
  title: { default: "boutiquehotelscmo · Marketing studio for boutique hotels", template: "%s · boutiquehotelscmo" },
  description: "Emails, social posts and review replies that sound like your hotel. Win more direct bookings without an agency.",
  metadataBase: new URL("https://boutiquehotelscmo.com"),
  icons: { icon: "/favicon.svg", apple: "/apple-touch-icon.png" },
  openGraph: { title: "boutiquehotelscmo", description: "The marketing studio for boutique hotels.", url: "https://boutiquehotelscmo.com", siteName: "boutiquehotelscmo", type: "website" },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        {/* eslint-disable-next-line @next/next/no-page-custom-font */}
        <link href="https://fonts.googleapis.com/css2?family=DM+Sans:opsz,wght@9..40,400;9..40,500;9..40,600&family=Cormorant+Garamond:ital,wght@0,500;0,600;1,500;1,600&family=Pinyon+Script&display=swap" rel="stylesheet" />
      </head>
      <body>
        <AuthProvider>{children}</AuthProvider>
      </body>
    </html>
  );
}
