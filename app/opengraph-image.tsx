import { ImageResponse } from "next/og";

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          background: "#f3efe6",
          color: "#1c1915",
          padding: "72px",
        }}
      >
        <div style={{ display: "flex", gap: 12 }}>
          <div style={{ width: 28, height: 28, borderRadius: 6, background: "#3f6b52" }} />
          <div style={{ width: 28, height: 28, borderRadius: 6, background: "#e0b15a" }} />
          <div style={{ width: 28, height: 28, borderRadius: 6, background: "#d0653a" }} />
          <div style={{ width: 28, height: 28, borderRadius: 6, background: "#8f2d2d" }} />
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <div style={{ fontSize: 28, letterSpacing: 4, textTransform: "uppercase", color: "#9a5418" }}>Marlow Atelier</div>
          <div style={{ fontSize: 76, lineHeight: 1.05, maxWidth: 900 }}>Intelligent risk management</div>
        </div>
        <div style={{ fontSize: 28, color: "#4e463e" }}>A living register for project risk</div>
      </div>
    ),
    { ...size },
  );
}
