"use client";

import React, { useEffect, useState } from "react";
import { Calendar, ChevronDown, Info, Layers, Scale, TrendingUp } from "lucide-react";
import { useTranslations } from "next-intl";
import { useApp } from "@/components/providers";
import { FreshnessBanner } from "@/components/environmental/FreshnessBanner";
import { LocationPicker } from "@/components/environmental/LocationPicker";
import { RadialAqiInstrument } from "@/components/environmental/RadialAqiInstrument";
import { PollutantComparisonChart } from "@/components/environmental/PollutantCharts";
import { BandShadedTrendChart } from "@/components/charts/BandShadedTrendChart";
import { ForecastRibbon3D } from "@/components/three/ForecastRibbon3D";
import { PollutionMap3D } from "@/components/environmental/PollutionMap3D";
import { Badge, Card } from "@/components/ui/primitives";
import { apiFetch } from "@/lib/api";
import type { EnvironmentalBundle } from "@/lib/types";

interface AnalyticsResponse {
  days: number;
  stored_observations_count: number;
  analytics_source: string;
  summary: { mean_pm25: number | null; peak_pm25: number | null; min_pm25: number | null };
  series: EnvironmentalBundle["forecast"];
}

export default function AirQualityDetailPage() {
  const { activeLocation, envBundle, envLoading, refreshEnvironment, preferences, setAqiStandard } = useApp();
  const tAq = useTranslations("airQuality");
  const tCommon = useTranslations("common");
  const tEnums = useTranslations("enums");
  const tDash = useTranslations("dashboard");
  const tCharts = useTranslations("charts");

  const [forecastView, setForecastView] = useState<"2d" | "3d">("2d");
  const [provenanceOpen, setProvenanceOpen] = useState(false);
  const [analyticsDays, setAnalyticsDays] = useState<7 | 30>(7);
  const [analytics, setAnalytics] = useState<AnalyticsResponse | null>(null);
  const [analyticsLoading, setAnalyticsLoading] = useState(false);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(async () => {
      if (!active) return;
      setAnalyticsLoading(true);
      try {
        const q = new URLSearchParams({
          lat: String(activeLocation.latitude),
          lon: String(activeLocation.longitude),
          days: String(analyticsDays),
          demo: String(preferences.demo_mode_enabled),
        });
        const res = await apiFetch<AnalyticsResponse>(`/api/air-quality/analytics?${q.toString()}`);
        if (active) setAnalytics(res);
      } catch {
        if (active) setAnalytics(null);
      } finally {
        if (active) setAnalyticsLoading(false);
      }
    });
    return () => {
      active = false;
    };
  }, [activeLocation.latitude, activeLocation.longitude, analyticsDays, preferences.demo_mode_enabled]);

  const cur = envBundle?.current;
  const stationObs = envBundle?.station_observation;
  const cpcbOfficialEligible = Boolean(cur?.indices?.cpcb_official?.eligible && !cur?.is_demo);
  const cpcbBlock = cpcbOfficialEligible ? cur?.indices?.cpcb_official : cur?.indices?.cpcb_indicative;

  const kindKey =
    cur?.is_demo || cur?.data_kind === "demo_fixture"
      ? "demo_fixture"
      : cur?.data_kind === "station_measurement"
        ? "station_measurement"
        : "modeled_forecast";

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="type-kicker text-[var(--accent)]">{tAq("title")}</div>
          <h1 className="mt-0.5 text-2xl font-semibold tracking-tight">{tAq("title")}</h1>
          <p className="text-sm text-[var(--text-secondary)]">
            {tAq("subtitle", { location: activeLocation.name })}
          </p>
        </div>
        <div className="flex items-center gap-1.5 rounded-[8px] border border-[var(--border-strong)] bg-[var(--bg-surface)] p-1 text-xs">
          <button
            type="button"
            onClick={() => setAqiStandard("cpcb_india")}
            className={`rounded-[6px] px-3 py-1.5 font-medium transition-colors ${
              preferences.aqi_standard === "cpcb_india"
                ? "bg-[var(--accent)] text-[var(--on-accent)]"
                : "text-[var(--text-secondary)]"
            }`}
          >
            {tAq("cpcbStd")}
          </button>
          <button
            type="button"
            onClick={() => setAqiStandard("us_epa")}
            className={`rounded-[6px] px-3 py-1.5 font-medium transition-colors ${
              preferences.aqi_standard === "us_epa"
                ? "bg-[var(--accent)] text-[var(--on-accent)]"
                : "text-[var(--text-secondary)]"
            }`}
          >
            {tAq("epaStd")}
          </button>
        </div>
      </div>

      <LocationPicker />
      <FreshnessBanner observation={cur} onRefresh={() => refreshEnvironment(true)} loading={envLoading} />

      <div className="grid gap-5 lg:grid-cols-2">
        <Card elevation="raised" className="p-5 sm:p-6">
          <RadialAqiInstrument
            block={cpcbBlock}
            observation={cur}
            standardLabel={tAq("cpcbStd")}
            whoMultiple={cur?.who_2021_exceedances?.find((x) => x.pollutant === "PM2.5")?.multiple_of_guideline}
          />
        </Card>
        <Card elevation="base" className="p-5 sm:p-6">
          <RadialAqiInstrument
            block={cur?.indices?.us_epa}
            observation={cur}
            standardLabel={tAq("epaStd")}
          />
        </Card>
      </div>

      <Card elevation="subtle" className="p-4 text-xs">
        <button
          type="button"
          onClick={() => setProvenanceOpen((o) => !o)}
          className="flex w-full items-center justify-between gap-2 text-start font-semibold text-[var(--text-primary)]"
          aria-expanded={provenanceOpen}
        >
          <span className="flex items-center gap-2">
            <Info className="h-4 w-4 text-[var(--accent)]" aria-hidden="true" />
            <span>{tEnums(kindKey)} · {tAq("cpcbStd")}</span>
          </span>
          <ChevronDown className={`h-4 w-4 transition-transform ${provenanceOpen ? "rotate-180" : ""}`} />
        </button>

        {provenanceOpen && (
          <div className="mt-3 space-y-2 border-t border-[var(--border)] pt-3 text-[var(--text-secondary)]">
            <p>{cur?.indices?.cpcb_official?.reason || cur?.attribution}</p>
            {stationObs && (
              <div className="rounded-[8px] border border-[var(--accent)] bg-[var(--bg-surface)] p-3 text-[var(--text-primary)]">
                <strong>{stationObs.provider_label}:</strong>{" "}
                <span className="ltr-num">
                  PM2.5 {stationObs.pollutants.pm25?.value ?? tCommon("notAvailable")} µg/m³, PM10{" "}
                  {stationObs.pollutants.pm10?.value ?? tCommon("notAvailable")} µg/m³
                </span>
              </div>
            )}
          </div>
        )}
      </Card>

      <Card elevation="raised" className="p-5 sm:p-6 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-semibold">{tAq("mapTitle")}</h2>
          <Badge variant="outline">
            <span className="ltr-num">
              {(envBundle?.stations?.length || 0) > 0
                ? `${envBundle?.stations?.length} ${tAq("stationsLabel")}`
                : "Model grid active (0 ground stations)"}
            </span>
          </Badge>
        </div>
        <PollutionMap3D
          latitude={activeLocation.latitude}
          longitude={activeLocation.longitude}
          locationLabel={activeLocation.name}
          stations={envBundle?.stations || []}
        />
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card elevation="base" className="p-5">
          <BandShadedTrendChart
            data={envBundle?.history || []}
            loading={envLoading}
            title={tDash("trendTitle")}
            emptyMessage={tCommon("notAvailable")}
          />
        </Card>

        <Card elevation="raised" className="p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-sm font-semibold">{tDash("nextHoursForecast")}</span>
            <div className="flex items-center gap-1 rounded-[8px] border border-[var(--border)] bg-[var(--bg-surface)] p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setForecastView("2d")}
                className={`inline-flex items-center gap-1 rounded-[6px] px-2.5 py-1 font-medium ${
                  forecastView === "2d" ? "bg-[var(--accent-soft)] text-[var(--accent)]" : "text-[var(--text-secondary)]"
                }`}
              >
                <TrendingUp className="h-3.5 w-3.5" aria-hidden="true" />
                <span>2D</span>
              </button>
              <button
                type="button"
                onClick={() => setForecastView("3d")}
                className={`inline-flex items-center gap-1 rounded-[6px] px-2.5 py-1 font-medium ${
                  forecastView === "3d" ? "bg-[var(--accent-soft)] text-[var(--accent)]" : "text-[var(--text-secondary)]"
                }`}
              >
                <Layers className="h-3.5 w-3.5" aria-hidden="true" />
                <span>3D</span>
              </button>
            </div>
          </div>

          {forecastView === "2d" ? (
            <BandShadedTrendChart
              data={envBundle?.forecast || []}
              loading={envLoading}
              title={tDash("nextHoursForecast")}
              emptyMessage={tCommon("notAvailable")}
            />
          ) : (
            <ForecastRibbon3D forecast={envBundle?.forecast || []} />
          )}
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <Card elevation="base" className="p-5 lg:col-span-5 space-y-3 text-xs">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 font-semibold text-sm text-[var(--text-primary)]">
              <Scale className="h-4 w-4 text-[var(--accent)]" aria-hidden="true" />
              <span>{tAq("discrepancyTitle")}</span>
            </div>
            <Badge variant={stationObs ? "good" : "outline"}>
              {stationObs ? tEnums("station_measurement") : tEnums("modeled_forecast")}
            </Badge>
          </div>
          <div className="grid grid-cols-2 gap-3 pt-1">
            <div className="rounded-[8px] border border-[var(--border)] bg-[var(--bg-subtle)]/60 p-3">
              <div className="text-[11px] text-[var(--text-secondary)]">{tEnums("modeled_forecast")}</div>
              <div className="ltr-num mt-1 font-mono text-lg font-semibold tabular-nums">
                {cur?.pollutants?.pm25?.value ?? tCommon("notAvailable")} µg/m³
              </div>
              <div className="text-[10px] text-[var(--text-secondary)]">{cur?.provider_label || "Open-Meteo CAMS"}</div>
            </div>
            <div className="rounded-[8px] border border-[var(--border)] bg-[var(--bg-subtle)]/60 p-3">
              <div className="text-[11px] text-[var(--text-secondary)]">{tEnums("station_measurement")}</div>
              <div className="ltr-num mt-1 font-mono text-lg font-semibold tabular-nums">
                {stationObs?.pollutants?.pm25?.value ?? tCommon("notAvailable")} µg/m³
              </div>
              <div className="text-[10px] text-[var(--text-secondary)]">
                {stationObs ? stationObs.station_name || stationObs.provider_label : tCommon("notAvailable")}
              </div>
            </div>
          </div>
        </Card>

        <Card elevation="raised" className="p-5 lg:col-span-7 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="flex items-center gap-2 font-semibold text-sm text-[var(--text-primary)]">
                <Calendar className="h-4 w-4 text-[var(--accent)]" aria-hidden="true" />
                <span>{tAq("storedAnalyticsTitle", { days: analyticsDays })}</span>
              </div>
              <p className="ltr-num text-xs text-[var(--text-secondary)]">
                {analytics ? `${analytics.stored_observations_count} (${analytics.analytics_source})` : tCommon("loading")}
              </p>
            </div>
            <div className="flex items-center gap-1 rounded-[8px] border border-[var(--border)] bg-[var(--bg-surface)] p-0.5 text-xs">
              {([7, 30] as const).map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => setAnalyticsDays(d)}
                  className={`rounded-[6px] px-2.5 py-1 font-medium ${
                    analyticsDays === d ? "bg-[var(--accent-soft)] text-[var(--accent)]" : "text-[var(--text-secondary)]"
                  }`}
                >
                  {d}D
                </button>
              ))}
            </div>
          </div>

          {analytics?.summary && (
            <div className="grid grid-cols-3 gap-2 text-xs tabular-nums">
              <div className="rounded-[8px] border border-[var(--border)] bg-[var(--bg-subtle)]/50 px-3 py-2">
                <span className="text-[var(--text-secondary)]">Mean PM2.5</span>
                <div className="ltr-num font-mono font-semibold text-sm">
                  {analytics.summary.mean_pm25 ?? tCommon("notAvailable")} µg/m³
                </div>
              </div>
              <div className="rounded-[8px] border border-[var(--border)] bg-[var(--bg-subtle)]/50 px-3 py-2">
                <span className="text-[var(--text-secondary)]">{tCharts("peakLabel")} PM2.5</span>
                <div className="ltr-num font-mono font-semibold text-sm">
                  {analytics.summary.peak_pm25 ?? tCommon("notAvailable")} µg/m³
                </div>
              </div>
              <div className="rounded-[8px] border border-[var(--border)] bg-[var(--bg-subtle)]/50 px-3 py-2">
                <span className="text-[var(--text-secondary)]">{tCharts("lowestLabel")} PM2.5</span>
                <div className="ltr-num font-mono font-semibold text-sm">
                  {analytics.summary.min_pm25 ?? tCommon("notAvailable")} µg/m³
                </div>
              </div>
            </div>
          )}

          <BandShadedTrendChart
            data={analytics?.series || []}
            loading={analyticsLoading}
            title={tAq("storedAnalyticsTitle", { days: analyticsDays })}
            emptyMessage={tCommon("notAvailable")}
          />
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <Card elevation="base" className="p-5 lg:col-span-7 space-y-3">
          <h2 className="text-sm font-semibold">{tAq("whoComparisonTitle")}</h2>
          <PollutantComparisonChart observation={cur} />
          {cur?.who_2021_exceedances && cur.who_2021_exceedances.length > 0 && (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 pt-2 text-xs tabular-nums">
              {cur.who_2021_exceedances.map((item) => (
                <div key={item.pollutant} className="flex items-center justify-between rounded-[8px] border border-[var(--border)] px-2.5 py-1.5">
                  <span className="font-mono uppercase">{item.pollutant}</span>
                  <Badge variant={item.exceeds ? "warning" : "good"}>
                    <span className="ltr-num">{item.multiple_of_guideline}x WHO</span>
                  </Badge>
                </div>
              ))}
            </div>
          )}
        </Card>

        {cur && (
          <Card elevation="subtle" className="p-5 lg:col-span-5 space-y-2.5 text-xs">
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">{tAq("weatherContextTitle")}</h2>
            <p className="leading-relaxed text-[var(--text-secondary)]">{cur.weather.relevance_note}</p>
            <ul className="list-disc ps-5 space-y-1.5 text-[var(--text-secondary)]">
              {cur.limitations.map((lim) => (
                <li key={lim}>{lim}</li>
              ))}
            </ul>
          </Card>
        )}
      </div>
    </div>
  );
}
