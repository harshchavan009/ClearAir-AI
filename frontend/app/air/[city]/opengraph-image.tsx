import { ImageResponse } from "next/og";
import { getBackendInternalUrl } from "@/lib/server-backend";

export const runtime = "edge";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function CityOpenGraphImage({
  params,
}: {
  params: Promise<{ city: string }>;
}) {
  const { city } = await params;
  const label = decodeURIComponent(city).replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());

  let aqiText = "Live Telemetry";
  let pmText = "Open-Meteo CAMS & CPCB / US EPA";
  try {
    const backendBase = getBackendInternalUrl();
    const r = await fetch(`${backendBase}/api/air-quality/current?label=${encodeURIComponent(label)}`, {
      cache: "no-store",
    });
    if (r.ok) {
      const data = await r.json();
      const cpcb = data?.current?.indices?.cpcb_indicative;
      const pm25 = data?.current?.pollutants?.pm25?.value;
      if (cpcb?.aqi) {
        aqiText = `CPCB ${cpcb.aqi} · ${cpcb.category || ""}`;
      }
      if (pm25 != null) {
        pmText = `PM2.5 ${pm25} µg/m³ (1h) · Model Estimate`;
      }
    }
  } catch {
    // keep clean default
  }

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          backgroundColor: "#E9E6DF",
          color: "#1B1F23",
          padding: "56px 64px",
        }}
      >
        <div style={{ fontSize: 26, fontWeight: 700, color: "#1F5F8B" }}>ClearAir AI · Real-Time Air Quality</div>
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <div style={{ fontSize: 64, fontWeight: 700 }}>{label}</div>
          <div style={{ fontSize: 44, fontWeight: 700, color: "#A33730" }}>{aqiText}</div>
          <div style={{ fontSize: 28, color: "#545C66" }}>{pmText}</div>
        </div>
        <div style={{ fontSize: 22, color: "#545C66" }}>Source: Open-Meteo Copernicus CAMS (CC BY 4.0)</div>
      </div>
    ),
    { ...size }
  );
}
