"use client";
import Script from "next/script";
import { usePathname } from "next/navigation";

const PUBLIC = /^\/($|blog|designs|contact|privacy|terms|signup|login|stays)/;

/** Microsoft Clarity on public pages only. Never inside the studio, where hotels see their guests' details. */
export function Clarity() {
  const path = usePathname() || "/";
  const id = process.env.NEXT_PUBLIC_CLARITY_ID || "zixgofxmmc";
  if (!id || !PUBLIC.test(path)) return null;
  return (
    <Script id="ms-clarity" strategy="lazyOnload">
      {`(function(c,l,a,r,i,t,y){c[a]=c[a]||function(){(c[a].q=c[a].q||[]).push(arguments)};t=l.createElement(r);t.async=1;t.src="https://www.clarity.ms/tag/"+i;y=l.getElementsByTagName(r)[0];y.parentNode.insertBefore(t,y);})(window,document,"clarity","script","${id}");`}
    </Script>
  );
}
