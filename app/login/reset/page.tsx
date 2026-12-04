import type { Metadata } from "next";
import { ResetPassword } from "./ResetPassword";

export const metadata: Metadata = {
  title: "Reset your studio password",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

export default function ResetPage() {
  return <ResetPassword />;
}
