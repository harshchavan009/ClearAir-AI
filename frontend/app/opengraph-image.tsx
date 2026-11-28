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
          backgroundColor: "#F6F4EF",
          color: "#1B1F23",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "72px",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "18px" }}>
          <div
            style={{
              width: "54px",
              height: "54px",
              borderRadius: "14px",
              backgroundColor: "#1F5F8B",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              color: "#FFFFFF",
              fontSize: "24px",
              fontWeight: 700,
            }}
          >
            CA
          </div>
          <span style={{ fontSize: "28px", fontWeight: 600 }}>ClearAir AI</span>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: "18px", maxWidth: "920px" }}>
          <div style={{ fontSize: "58px", fontWeight: 700, lineHeight: 1.08 }}>
            Understand Your Air. Protect Every Hour Indoors.
          </div>
          <div style={{ fontSize: "24px", color: "#5E6670", lineHeight: 1.4 }}>
            Real-time CPCB NAQI and US EPA 2024 telemetry, indoor HEPA sizing, and grounded family clean-air routines.
          </div>
        </div>

        <div style={{ display: "flex", justifyContent: "space-between", fontSize: "20px", color: "#1F5F8B", fontWeight: 600 }}>
          <span>Live Open-Meteo Copernicus CAMS Grounding</span>
          <span>11 Regional &amp; International Languages</span>
        </div>
      </div>
    ),
    size
  );
}
