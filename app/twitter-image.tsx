import { ImageResponse } from "next/og";
import { LogoArt } from "@/components/LogoArt";

export const alt = "boutiquehotelscmo · Email marketing for boutique hotels";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OgImage() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", background: "#f7f6f2", padding: 72, fontFamily: "sans-serif" }}>
        <div style={{ display: "flex", alignItems: "center", fontSize: 38, color: "#001f1f", letterSpacing: -1 }}>
          <div style={{ display: "flex", marginRight: 12 }}><LogoArt size={46} /></div>
          <span>boutiquehotels</span><span style={{ color: "#247a6f", fontStyle: "italic" }}>cmo</span>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
          <div style={{ display: "flex", alignSelf: "flex-start", background: "#c9f7c9", border: "2px solid #001f1f", borderRadius: 40, padding: "10px 22px", fontSize: 26, color: "#001f1f" }}>Email marketing for boutique hotels</div>
          <div style={{ display: "flex", fontSize: 84, lineHeight: 1.02, color: "#001f1f", letterSpacing: -3, maxWidth: 980 }}>Marketing that fills your rooms direct</div>
        </div>
        <div style={{ display: "flex", fontSize: 28, color: "#5c7070" }}>Guest emails · Holiday campaigns · Review replies · Free 30-day trial</div>
      </div>
    ),
    size,
  );
}
