import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "boutiquehotelscmo · Email marketing for boutique hotels",
    short_name: "boutiquehotelscmo",
    description: "Email marketing studio for boutique and independent hotels.",
    start_url: "/",
    display: "standalone",
    background_color: "#f7f6f2",
    theme_color: "#f7f6f2",
    icons: [{ src: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" }, { src: "/favicon.svg", sizes: "any", type: "image/svg+xml" }],
  };
}
