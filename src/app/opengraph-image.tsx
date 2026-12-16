import { ImageResponse } from "next/og";

export const alt = "Eco Digital Hub — hire Ethiopian freelancers and find work";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

/** Social-share card (Facebook, Telegram, LinkedIn, X) in the brand colours. */
export default function OgImage() {
  return new ImageResponse(
    <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", padding: 72, background: "#102A43", color: "white", fontFamily: "sans-serif" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
        <div style={{ width: 76, height: 76, borderRadius: 20, background: "#087C69", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 44, fontWeight: 700 }}>E</div>
        <div style={{ fontSize: 40, fontWeight: 700 }}>Eco Digital Hub</div>
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
        <div style={{ fontSize: 68, fontWeight: 700, lineHeight: 1.1, maxWidth: 950 }}>Hire skilled freelancers. Find meaningful work.</div>
        <div style={{ fontSize: 32, color: "#DDF5ED" }}>Ethiopia's marketplace for digital talent · English · Amharic · Tigrinya · Afaan Oromoo</div>
      </div>
      <div style={{ display: "flex", height: 12, width: 260, background: "#E9B44C", borderRadius: 6 }} />
    </div>,
    size,
  );
}
