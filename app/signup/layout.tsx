import type { Metadata } from "next";
export const metadata: Metadata = {
  title: "Start your free trial",
  description: "Create your boutique hotel's marketing studio in five minutes. Free 3-day trial: up to 300 guests, no card needed to start.",
  alternates: { canonical: "/signup" },
};
export default function Layout({ children }: { children: React.ReactNode }) { return children; }
