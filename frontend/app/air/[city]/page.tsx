import React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Code2, Radio, ShieldCheck, Wind } from "lucide-react";
import { PublicHeader } from "@/components/layout/PublicHeader";
import { PublicFooter } from "@/components/layout/PublicFooter";
import { Badge, Card } from "@/components/ui/primitives";
import { getBackendInternalUrl } from "@/lib/server-backend";
import type { EnvironmentalObservation, SeriesPoint } from "@/lib/types";

export const revalidate = 900;

const CITY_LOOKUP: Record<string, { label: string; lat: number; lon: number }> = {
  "new-delhi": { label: "New Delhi, Delhi, India", lat: 28.6139, lon: 77.209 },
  mumbai: { label: "Mumbai, Maharashtra, India", lat: 19.076, lon: 72.8777 },
  bengaluru: { label: "Bengaluru, Karnataka, India", lat: 12.9716, lon: 77.5946 },
  ahmedabad: { label: "Ahmedabad, Gujarat, India", lat: 23.0225, lon: 72.5714 },
  vadodara: { label: "Vadodara, Gujarat, India", lat: 22.3072, lon: 73.1812 },
  kolkata: { label: "Kolkata, West Bengal, India", lat: 22.5726, lon: 88.3639 },
  chennai: { label: "Chennai, Tamil Nadu, India", lat: 13.0827, lon: 80.2707 },
  london: { label: "London, United Kingdom", lat: 51.5072, lon: -0.1276 },
  paris: { label: "Paris, France", lat: 48.8566, lon: 2.3522 },
  "new-york": { label: "New York, United States", lat: 40.7128, lon: -74.006 },
};

async function fetchCitySnapshot(citySlug: string): Promise<{
  label: string;
  current: EnvironmentalObservation | null;
  forecast: SeriesPoint[];
}> {
  const slug = decodeURIComponent(citySlug).toLowerCase().trim();
  const known = CITY_LOOKUP[slug];
  const backendBase = getBackendInternalUrl();

  let lat = known?.lat ?? 28.6139;
  let lon = known?.lon ?? 77.209;
  let label = known?.label ?? slug.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());

  if (!known) {
    try {
      const geoRes = await fetch(
        `${backendBase}/api/air-quality/locations?q=${encodeURIComponent(label)}`,
        { next: { revalidate: 900 } }
      );
      if (geoRes.ok) {
        const geo = await geoRes.json();
        const first = geo.results?.[0];
        if (first) {
          lat = first.latitude;
          lon = first.longitude;
          label = first.display_label || first.name || label;
        }
      }
    } catch {
      // keep default coordinates safely
    }
  }

  try {
    const [curRes, fcRes] = await Promise.all([
      fetch(
        `${backendBase}/api/air-quality/current?lat=${lat}&lon=${lon}&label=${encodeURIComponent(label)}`,
        { next: { revalidate: 900 } }
      ),
      fetch(
        `${backendBase}/api/air-quality/forecast?lat=${lat}&lon=${lon}&label=${encodeURIComponent(label)}`,
        { next: { revalidate: 900 } }
      ),
    ]);
    const curJson = curRes.ok ? await curRes.json() : null;
    const fcJson = fcRes.ok ? await fcRes.json() : null;
    return {
      label,
      current: curJson?.current ?? null,
      forecast: fcJson?.forecast ?? [],
    };
  } catch {
    return { label, current: null, forecast: [] };
  }
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ city: string }>;
}): Promise<Metadata> {
  const { city } = await params;
  const snap = await fetchCitySnapshot(city);
  const aqi = snap.current?.indices?.cpcb_indicative?.aqi;
  const cat = snap.current?.indices?.cpcb_indicative?.category;
  const pm25 = snap.current?.pollutants?.pm25?.value;
  return {
    title: aqi ? `${snap.label} Air Quality: ${aqi} (${cat}) | ClearAir AI` : `${snap.label} Air Quality | ClearAir AI`,
    description: pm25
      ? `Live environmental reading for ${snap.label}: PM2.5 ${pm25} µg/m³, CPCB indicative AQI ${aqi} (${cat}). Source: Open-Meteo Copernicus CAMS.`
      : `Real-time air quality outlook, 24h and 72h forecast, and health guidance for ${snap.label}.`,
  };
}

export default async function PublicCityAirPage({
  params,
}: {
  params: Promise<{ city: string }>;
}) {
  const { city } = await params;
  const { label, current, forecast } = await fetchCitySnapshot(city);
  const cpcb = current?.indices?.cpcb_official?.eligible
    ? current.indices.cpcb_official
    : current?.indices?.cpcb_indicative;
  const epa = current?.indices?.us_epa;

  const next24 = forecast.slice(0, 24).filter((f) => typeof f.pm25_ugm3 === "number");
  const next72 = forecast.slice(0, 72).filter((f) => typeof f.pm25_ugm3 === "number");
  const best24 =
    next24.length > 0
      ? next24.reduce((a, b) => ((b.pm25_ugm3 ?? 9999) < (a.pm25_ugm3 ?? 9999) ? b : a))
      : null;
  const max72 =
    next72.length > 0 ? Math.max(...next72.map((x) => x.pm25_ugm3 ?? 0)) : null;
  const min72 =
    next72.length > 0 ? Math.min(...next72.map((x) => x.pm25_ugm3 ?? 0)) : null;

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Dataset",
    name: `${label} Air Quality & Meteorological Telemetry`,
    description: "Hourly modeled PM2.5, PM10, NO2, O3, SO2, CO and boundary-layer height from Open-Meteo Copernicus CAMS.",
    license: "https://creativecommons.org/licenses/by/4.0/",
    temporalCoverage: current?.observed_at || undefined,
  };

  return (
    <div className="flex min-h-screen flex-col">
      <PublicHeader />
      <main className="mx-auto w-full max-w-[1100px] flex-1 px-4 py-12 sm:px-6 space-y-6">
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />

        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[var(--border)] pb-5">
          <div>
            <div className="flex items-center gap-2 text-xs text-[var(--accent)] font-medium">
              <Radio className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{current?.provider_label || "Open-Meteo Copernicus CAMS"} (Revalidated every 15 min)</span>
            </div>
            <h1 className="mt-1 text-3xl font-semibold tracking-tight">{label}</h1>
            <p className="mt-1 text-sm text-[var(--text-secondary)]">
              Live atmospheric pollutants, CPCB / US EPA indices, planetary boundary layer mixing, and 72-hour outlook.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link
              href={`/embed/aqi?city=${encodeURIComponent(city)}`}
              className="inline-flex h-9 items-center gap-1.5 rounded-[8px] border border-[var(--border)] bg-[var(--bg-surface)] px-3.5 text-xs font-medium hover:bg-[var(--bg-subtle)]"
            >
              <Code2 className="h-3.5 w-3.5 text-[var(--accent)]" aria-hidden="true" />
              <span>Embed Widget</span>
            </Link>
            <Link
              href="/dashboard"
              className="inline-flex h-9 items-center gap-1.5 rounded-[8px] bg-[var(--accent)] px-4 text-xs font-medium text-[var(--on-accent)] hover:bg-[var(--accent-hover)]"
            >
              <span>Open Full Workspace</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>
        </div>

        {current ? (
          <>
            <div className="grid gap-4 md:grid-cols-3">
              <Card elevation="raised" className="p-5 space-y-2">
                <div className="text-xs font-medium text-[var(--text-secondary)]">
                  India CPCB NAQI ({cpcb?.eligible ? "24h Station" : "24h Avg Model Estimate"})
                </div>
                <div className="ltr-num font-mono text-4xl font-semibold text-[var(--text-primary)]">
                  {cpcb?.aqi ?? "--"}
                </div>
                <Badge variant={cpcb?.aqi && cpcb.aqi > 200 ? "danger" : cpcb?.aqi && cpcb.aqi > 100 ? "warning" : "good"}>
                  {cpcb?.category || "Unavailable"}
                </Badge>
                {typeof cpcb?.sub_indices?.pm25?.concentration === "number" && (
                  <p className="text-[11px] text-[var(--text-secondary)]">
                    24h trailing mean PM2.5 basis: {cpcb.sub_indices.pm25.concentration.toFixed(1)} µg/m³
                  </p>
                )}
              </Card>

              <Card elevation="raised" className="p-5 space-y-2">
                <div className="text-xs font-medium text-[var(--text-secondary)]">
                  US EPA 2024 Scale (1h Current)
                </div>
                <div className="ltr-num font-mono text-4xl font-semibold text-[var(--text-primary)]">
                  {epa?.aqi ?? "--"}
                </div>
                <Badge variant="outline">{epa?.category || "Unavailable"}</Badge>
                <p className="ltr-num text-[11px] text-[var(--text-secondary)]">
                  Current 1h PM2.5: {current.pollutants.pm25?.value ?? "--"} µg/m³ · PM10: {current.pollutants.pm10?.value ?? "--"} µg/m³
                </p>
              </Card>

              <Card elevation="raised" className="p-5 space-y-2">
                <div className="flex items-center gap-1.5 text-xs font-medium text-[var(--text-secondary)]">
                  <Wind className="h-3.5 w-3.5 text-[var(--accent)]" aria-hidden="true" />
                  <span>Dispersion & Best Outdoor Window</span>
                </div>
                <div className="ltr-num font-mono text-xl font-semibold text-[var(--text-primary)]">
                  {current.atmospheric_boundary?.boundary_layer_height_m != null
                    ? `${Math.round(current.atmospheric_boundary.boundary_layer_height_m)} m BLH`
                    : `${current.weather.wind_speed_kmh ?? "--"} km/h wind`}
                </div>
                <p className="text-xs text-[var(--text-secondary)]">
                  Cleanest next 24h hour:{" "}
                  <strong className="text-[var(--text-primary)]">
                    {best24 ? `${best24.timestamp.slice(11, 16)} UTC (${best24.pm25_ugm3} µg/m³)` : "--"}
                  </strong>
                </p>
                {min72 !== null && max72 !== null && (
                  <p className="ltr-num text-[11px] text-[var(--text-secondary)]">
                    72h range: {min72} to {max72} µg/m³ PM2.5
                  </p>
                )}
              </Card>
            </div>

            <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-6 text-xs">
              {Object.entries(current.pollutants).slice(0, 6).map(([k, item]) => (
                <Card key={k} elevation="base" className="p-3.5 space-y-1">
                  <div className="font-semibold text-[var(--text-secondary)]">{item.label}</div>
                  <div className="ltr-num font-mono text-lg font-semibold text-[var(--text-primary)]">
                    {item.value ?? "--"}
                  </div>
                  <div className="text-[10px] text-[var(--text-muted)]">
                    {item.unit === "ug/m3" ? "µg/m³" : item.unit}
                  </div>
                </Card>
              ))}
            </div>

            <Card elevation="subtle" className="p-5 text-xs text-[var(--text-secondary)] space-y-1.5">
              <div className="flex items-center gap-1.5 font-semibold text-[var(--text-primary)]">
                <ShieldCheck className="h-4 w-4 text-[var(--accent)]" aria-hidden="true" />
                <span>Health & Exposure Note</span>
              </div>
              <p>
                {cpcb?.aqi && cpcb.aqi > 200
                  ? "Move prolonged or vigorous exercise indoors, seal perimeter drafts, and size True HEPA filtration cleanly (4.8 ACH) for bedrooms."
                  : "Moderate to good outdoor ventilation windows are suitable for standard activity; sensitive respiratory groups should monitor hourly PM2.5 shifts."}
              </p>
              <p className="text-[11px]">
                Observed: {current.observed_at} · Attribution: {current.attribution} ({current.license_name})
              </p>
            </Card>
          </>
        ) : (
          <Card elevation="raised" className="p-6 text-sm text-[var(--text-secondary)]">
            Live telemetry is temporarily unreachable for {label}. Retry shortly or open the interactive workspace.
          </Card>
        )}

        <div className="flex flex-wrap gap-2 text-xs">
          {Object.entries(CITY_LOOKUP).map(([slug, meta]) => (
            <Link
              key={slug}
              href={`/air/${slug}`}
              className="rounded-[6px] border border-[var(--border)] bg-[var(--bg-surface)] px-2.5 py-1 hover:border-[var(--accent)]"
            >
              {meta.label.split(",")[0]}
            </Link>
          ))}
        </div>
      </main>
      <PublicFooter />
    </div>
  );
}
