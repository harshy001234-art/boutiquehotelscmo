"use client";

import { defineTheme, Theme } from "@astryxdesign/core/theme";
import { neutralTheme } from "@astryxdesign/theme-neutral";

const hospitality = defineTheme({
  name: "boutique-hospitality",
  extends: neutralTheme,
  motion: { tempo: 1.1, character: "crisp" },
  tokens: {
    "--color-background-body": "#F9F8F4",
    "--color-text-primary": "#042422",
    "--color-accent": "#042422",
    "--color-accent-muted": "#B9F5C2",
    "--color-text-accent": "#042422",
  },
});

export function BrandTheme({ children }: { children: React.ReactNode }) {
  return <Theme theme={hospitality} mode="light">{children}</Theme>;
}
