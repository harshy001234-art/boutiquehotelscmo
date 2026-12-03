import Link from "next/link";
import { Logo } from "@/components/Logo";

export function AuthHeader({ prompt, href, action }: { prompt: string; href: string; action: string }) {
  return (
    <header className="auth-header">
      <Logo size={18} />
      <p><span>{prompt} </span><Link href={href}>{action}</Link></p>
    </header>
  );
}
