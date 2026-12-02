import type { Metadata } from "next";
export const metadata: Metadata = {
  title: "Start your free trial",
  description: "Create your boutique hotel's marketing studio in five minutes. Free 30-day trial: up to 200 guests, no card needed to start.",
  alternates: { canonical: "/signup" },
};
export default function Layout({ children }: { children: React.ReactNode }) { return children; }
