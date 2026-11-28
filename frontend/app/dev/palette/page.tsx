"use client";

import React, { useState } from "react";
import { BandShadedTrendChart } from "@/components/charts/BandShadedTrendChart";
import { RadialAqiInstrument } from "@/components/environmental/RadialAqiInstrument";
import { Badge, Button, Card, Input } from "@/components/ui/primitives";
import type { AqiBlock, EnvironmentalObservation, SeriesPoint } from "@/lib/types";

const MOCK_OBS: EnvironmentalObservation = {
  provider: "open_meteo",
  provider_label: "Open-Meteo Air Quality",
  averaging_basis: "1h modeled concentration",
  data_kind: "modeled_forecast",
  is_demo: false,
  location_label: "New Delhi, India",
  station_name: null,
  latitude: 28.6139,
  longitude: 77.209,
  observed_at: new Date().toISOString(),
  fetched_at: new Date().toISOString(),
  freshness: { observed_at: new Date().toISOString(), age_minutes: 6, stale_threshold_minutes: 90, is_stale: false, freshness_status: "fresh" },
  attribution: "Open-Meteo",
  license_name: "CC BY 4.0",
  pollutants: {
    pm25: { value: 142.4, unit: "ug/m3", label: "PM2.5" },
    pm10: { value: 210.0, unit: "ug/m3", label: "PM10" },
    no2: { value: 44.2, unit: "ug/m3", label: "NO2" },
    o3: { value: 38.0, unit: "ug/m3", label: "O3" },
    so2: { value: 12.1, unit: "ug/m3", label: "SO2" },
    co: { value: 1.4, unit: "mg/m3", label: "CO" },
  },
  weather: { temperature_c: 18, humidity_pct: 64, wind_speed_kmh: 7.4, wind_direction_deg: 280, summary: "Clear haze", relevance_note: "Moderate winter dispersion" },
  indices: {
    cpcb_official: { eligible: false, methodology: "CPCB", aqi: null, category: null, color_hex: null, dominant_pollutant: null },
    cpcb_indicative: { eligible: true, methodology: "CPCB", aqi: 317, category: "Very Poor", color_hex: "#B94740", dominant_pollutant: "pm25" },
    us_epa: { eligible: true, methodology: "EPA", aqi: 212, category: "Very Unhealthy", color_hex: "#B94740", dominant_pollutant: "pm25" },
    provider_reported: { us_aqi: 212, us_aqi_category: "Very Unhealthy", european_aqi: 140 },
  },
  who_2021_exceedances: [],
  limitations: [],
};

const MOCK_BLOCK: AqiBlock = MOCK_OBS.indices.cpcb_indicative;

const MOCK_SERIES: SeriesPoint[] = Array.from({ length: 12 }, (_, idx) => ({
  timestamp: new Date(Date.now() - (11 - idx) * 3600000).toISOString(),
  pm25_ugm3: 85 + Math.round(Math.sin(idx / 2) * 35),
  pm10_ugm3: 135 + Math.round(Math.cos(idx / 2) * 40),
  no2_ugm3: 32 + idx,
  o3_ugm3: 24 + idx * 2,
  so2_ugm3: 10,
  co_mgm3: 1.1,
  wind_speed_kmh: 6.5,
  cpcb_indicative_aqi: 220,
  cpcb_category: "Poor",
  us_aqi: 165,
  european_aqi: 110,
  temperature_c: 19,
  humidity_pct: 58,
  data_kind: "modeled_forecast",
  provider: "open_meteo",
  provider_label: "Open-Meteo Air Quality",
}));

export default function PaletteComparisonDevPage() {
  const [darkPreview, setDarkPreview] = useState(false);

  return (
    <div className="min-h-screen bg-[var(--bg-page)] px-6 py-10 text-[var(--text-primary)] space-y-8">
      <div className="mx-auto max-w-[1320px] flex flex-wrap items-center justify-between gap-4 border-b border-[var(--border)] pb-5">
        <div>
          <h1 className="text-2xl font-semibold">Palette Review: Clear Sky vs Ivory and Ember</h1>
          <p className="text-sm text-[var(--text-secondary)]">
            Side-by-side comparison showing Clear Sky (default) and Ivory &amp; Ember alternate tokens.
          </p>
        </div>
        <Button
          variant="outline"
          onClick={() => {
            const next = !darkPreview;
            setDarkPreview(next);
            document.documentElement.classList.toggle("dark", next);
          }}
        >
          Preview Mode: {darkPreview ? "Dark" : "Light"}
        </Button>
      </div>

      <div className="mx-auto max-w-[1320px] grid gap-8 lg:grid-cols-2">
        {[
          { id: "clear-sky", title: "1. Clear Sky (Default Palette)", attr: undefined },
          { id: "ember", title: "2. Ivory & Ember (Alternate Palette)", attr: "ember" },
        ].map((pal) => (
          <div
            key={pal.id}
            data-palette={pal.attr}
            className="rounded-[16px] border border-[var(--border-strong)] bg-[var(--bg-page)] p-6 space-y-5 text-[var(--text-primary)]"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold">{pal.title}</h2>
              <Badge variant="accent">Active Accent</Badge>
            </div>

            <Card elevation="raised" className="p-5 space-y-4">
              <div className="text-xl font-semibold">Understand Your Air. Protect Every Hour Indoors.</div>
              <div className="flex flex-wrap gap-2">
                <Button>Primary Action</Button>
                <Button variant="secondary">Secondary</Button>
                <Button variant="outline">Outline</Button>
                <Badge variant="good">AQI Good Only</Badge>
                <Badge variant="warning">Moderate</Badge>
              </div>
              <Input placeholder="Search city (e.g. New Delhi, Mumbai)..." readOnly />
            </Card>

            <Card elevation="base" className="p-5">
              <RadialAqiInstrument
                block={MOCK_BLOCK}
                observation={MOCK_OBS}
                standardLabel="CPCB NAQI Scale"
                whoMultiple={9.5}
              />
            </Card>

            <Card elevation="base" className="p-5">
              <BandShadedTrendChart
                data={MOCK_SERIES}
                loading={false}
                title="24-Hour Trajectory Sample"
                emptyMessage="No series"
              />
            </Card>
          </div>
        ))}
      </div>
    </div>
  );
}
