import Link from "next/link";
import { Logo } from "@/components/Logo";

export function AuthHeader({ prompt, href, action, hideAction = false }: { prompt: string; href: string; action: string; hideAction?: boolean }) {
  return (
    <header className="auth-header">
      <Logo size={18} />
      {!hideAction && <p><span>{prompt} </span><Link href={href}>{action}</Link></p>}
    </header>
  );
}
