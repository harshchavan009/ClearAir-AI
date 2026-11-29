"use client";

import { useEffect } from "react";
import { useApp } from "@/components/providers";

function getBandMeta(aqi: number | null, std: "cpcb_india" | "us_epa") {
  if (aqi == null) return { color: "#1F5F8B", short: "--" };
  if (std === "cpcb_india") {
    if (aqi <= 50) return { color: "#1D683F", short: "Good" };
    if (aqi <= 100) return { color: "#3B6D1F", short: "Satisfactory" };
    if (aqi <= 200) return { color: "#8A550A", short: "Moderate" };
    if (aqi <= 300) return { color: "#A1430E", short: "Poor" };
    if (aqi <= 400) return { color: "#A33730", short: "Very Poor" };
    return { color: "#8C1D24", short: "Severe" };
  }
  if (aqi <= 50) return { color: "#1D683F", short: "Good" };
  if (aqi <= 100) return { color: "#8A550A", short: "Moderate" };
  if (aqi <= 150) return { color: "#A1430E", short: "USG" };
  if (aqi <= 200) return { color: "#A33730", short: "Unhealthy" };
  return { color: "#8C1D24", short: "Very Unhealthy" };
}

export function AqiTabStatus() {
  const { envBundle, preferences, activeLocation } = useApp();

  useEffect(() => {
    const cur = envBundle?.current;
    if (!cur) return;
    const block =
      preferences.aqi_standard === "cpcb_india"
        ? cur.indices.cpcb_official?.eligible
          ? cur.indices.cpcb_official
          : cur.indices.cpcb_indicative
        : cur.indices.us_epa;
    const aqi = block?.aqi ?? null;
    if (aqi === null) return;

    const meta = getBandMeta(aqi, preferences.aqi_standard);
    document.title = `${aqi} ${meta.short} · ${activeLocation.city} | ClearAir AI`;

    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="14" fill="${meta.color}"/><text x="32" y="39" text-anchor="middle" font-family="system-ui,sans-serif" font-size="${aqi >= 100 ? "23" : "27"}" font-weight="700" fill="#F8F6F1">${aqi}</text></svg>`;
    const href = `data:image/svg+xml,${encodeURIComponent(svg)}`;
    let link = document.querySelector('link[data-clearair-favicon="1"]') as HTMLLinkElement | null;
    if (!link) {
      link = document.createElement("link");
      link.rel = "icon";
      link.setAttribute("data-clearair-favicon", "1");
      document.head.appendChild(link);
    }
    link.href = href;
  }, [envBundle, preferences.aqi_standard, activeLocation.city]);

  return null;
}
