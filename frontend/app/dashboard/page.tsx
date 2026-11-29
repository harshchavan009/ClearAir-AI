"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Bell,
  CalendarClock,
  Check,
  ChevronDown,
  ChevronUp,
  Droplets,
  GitCompare,
  GripVertical,
  Home,
  MapPin,
  MessageSquareText,
  RefreshCw,
  Sparkles,
  Thermometer,
  Wind,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { useApp } from "@/components/providers";
import { FreshnessBanner } from "@/components/environmental/FreshnessBanner";
import { LocationPicker } from "@/components/environmental/LocationPicker";
import { RadialAqiInstrument } from "@/components/environmental/RadialAqiInstrument";
import { PollutantSparkTiles } from "@/components/environmental/PollutantSparkTiles";
import { BandShadedTrendChart } from "@/components/charts/BandShadedTrendChart";
import { Badge, Button, Card, ProgressBar } from "@/components/ui/primitives";
import { apiFetch } from "@/lib/api";
import { formatCompactWindowTime, formatShortHour } from "@/lib/utils";

interface DailyPlanSummary {
  id: string;
  summary: string;
  actions: Array<{ id: string; time_block: string; action_title: string; suggested_time?: string; status: string }>;
}

interface ImpactSummary {
  environmental_impact: { total_co2e_avoided_kg: number; total_sustainable_trips: number };
  exposure_management: { total_completed_actions: number };
}

interface CompareCityEntry {
  label: string;
  latitude: number;
  longitude: number;
  available: boolean;
  pm25_ugm3: number | null;
  pm10_ugm3: number | null;
  cpcb_aqi: number | null;
  us_epa_aqi: number | null;
  category: string | null;
  provider_label?: string | null;
}

const COMPARE_PRESETS = [
  { label: "New Delhi, IN", latitude: 28.6139, longitude: 77.209 },
  { label: "Mumbai, IN", latitude: 19.076, longitude: 72.8777 },
  { label: "Bengaluru, IN", latitude: 12.9716, longitude: 77.5946 },
  { label: "Ahmedabad, IN", latitude: 23.0225, longitude: 72.5714 },
  { label: "London, UK", latitude: 51.5074, longitude: -0.1278 },
  { label: "Tokyo, JP", latitude: 35.6762, longitude: 139.6503 },
];

export default function DashboardOverviewPage() {
  const tDash = useTranslations("dashboard");
  const tCommon = useTranslations("common");
  const tNav = useTranslations("nav");
  const tEnums = useTranslations("enums");
  const tAq = useTranslations("airQuality");

  const {
    user,
    household,
    preferences,
    localDigits,
    savedLocations,
    activeLocation,
    setActiveLocation,
    reorderSavedLocations,
    envBundle,
    envLoading,
    refreshEnvironment,
    refreshProfile,
  } = useApp();

  const [dailyPlan, setDailyPlan] = useState<DailyPlanSummary | null>(null);
  const [impact, setImpact] = useState<ImpactSummary | null>(null);
  const [onboardingSaving, setOnboardingSaving] = useState(false);
  const [setupCollapsed, setSetupCollapsed] = useState(true);
  const [wizardStep, setWizardStep] = useState<1 | 2 | 3>(1);
  const [hasChildren, setHasChildren] = useState(false);
  const [hasOlderAdults, setHasOlderAdults] = useState(false);
  const [sensitivity, setSensitivity] = useState<"standard" | "elevated" | "high">("standard");
  const [hasHepa, setHasHepa] = useState(false);
  const [alertThreshold, setAlertThreshold] = useState(201);
  const [compareOpen, setCompareOpen] = useState(false);
  const [compareLoading, setCompareLoading] = useState(false);
  const [compareResults, setCompareResults] = useState<CompareCityEntry[]>([]);
  const [selectedCompareLabels, setSelectedCompareLabels] = useState<string[]>([
    "New Delhi, IN",
    "Mumbai, IN",
    "Bengaluru, IN",
  ]);
  const [dragIdx, setDragIdx] = useState<number | null>(null);

  useEffect(() => {
    if (user) {
      apiFetch<{ latest: DailyPlanSummary | null }>("/api/recommendations/daily")
        .then((res) => setDailyPlan(res.latest))
        .catch(() => setDailyPlan(null));
      apiFetch<ImpactSummary>("/api/impact/summary")
        .then((res) => setImpact(res))
        .catch(() => setImpact(null));
    } else {
      apiFetch<{ plan: DailyPlanSummary }>("/api/recommendations/generate", {
        method: "POST",
        body: JSON.stringify({
          latitude: activeLocation.latitude,
          longitude: activeLocation.longitude,
          location_label: activeLocation.name,
          demo_mode: preferences.demo_mode_enabled,
        }),
      })
        .then((res) => setDailyPlan(res.plan))
        .catch(() => setDailyPlan(null));
    }
  }, [user, activeLocation.latitude, activeLocation.longitude, activeLocation.name, preferences.demo_mode_enabled]);

  const completeQuickOnboarding = async (e: React.FormEvent) => {
    e.preventDefault();
    setOnboardingSaving(true);
    try {
      await apiFetch("/api/profile", {
        method: "PUT",
        body: JSON.stringify({
          household: {
            household_size: hasChildren || hasOlderAdults ? 4 : 2,
            has_children: hasChildren,
            has_older_adults: hasOlderAdults,
            sensitivity_level: sensitivity,
            filtration_available: hasHepa,
            onboarding_completed: true,
          },
        }),
      });
      if (wizardStep === 3) {
        await apiFetch("/api/notifications/preferences", {
          method: "PUT",
          body: JSON.stringify({ high_aqi_threshold: alertThreshold }),
        }).catch(() => undefined);
      }
      await refreshProfile();
    } finally {
      setOnboardingSaving(false);
    }
  };

  const runCityCompare = async (labels = selectedCompareLabels) => {
    setCompareLoading(true);
    try {
      const targets = COMPARE_PRESETS.filter((p) => labels.includes(p.label)).slice(0, 4);
      const res = await apiFetch<{ comparisons: CompareCityEntry[] }>("/api/air-quality/compare", {
        method: "POST",
        body: JSON.stringify({
          locations: targets,
          demo: preferences.demo_mode_enabled,
        }),
      });
      setCompareResults(res.comparisons || []);
    } catch {
      setCompareResults([]);
    } finally {
      setCompareLoading(false);
    }
  };

  const cur = envBundle?.current;
  const activeIdx =
    preferences.aqi_standard === "cpcb_india"
      ? cur?.indices?.cpcb_official?.eligible
        ? cur.indices.cpcb_official
        : cur?.indices?.cpcb_indicative
      : cur?.indices?.us_epa;

  const actionsTotal = dailyPlan?.actions.length || 0;
  const actionsCompleted = dailyPlan?.actions.filter((a) => a.status === "completed").length || 0;
  const forecastStrip = (envBundle?.forecast || []).slice(0, 6);

  const handleDropPlace = async (dropIdx: number) => {
    if (dragIdx === null || dragIdx === dropIdx) return;
    const copy = [...savedLocations];
    const [moved] = copy.splice(dragIdx, 1);
    copy.splice(dropIdx, 0, moved);
    setDragIdx(null);
    await reorderSavedLocations(copy);
  };

  return (
    <div className="space-y-5">
      {/* Compact Header + Quick Actions */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="type-kicker text-[var(--accent)]">{tNav("overview")}</div>
          <h1 className="mt-0.5 text-2xl font-semibold tracking-tight">{tDash("title")}</h1>
          <p className="text-sm text-[var(--text-secondary)]">
            {tDash("monitoringLocus", { location: activeLocation.name })}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            size="sm"
            variant="outline"
            onClick={() => {
              const next = !compareOpen;
              setCompareOpen(next);
              if (next && compareResults.length === 0) runCityCompare();
            }}
          >
            <GitCompare className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{tDash("compareCities")}</span>
          </Button>
          <Link
            href="/dashboard/air-quality"
            className="inline-flex h-9 items-center gap-1.5 rounded-[8px] border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3.5 text-xs font-medium hover:bg-[var(--bg-subtle)]"
          >
            {tDash("coverageMap")}
          </Link>
          <Link
            href="/dashboard/assistant"
            className="inline-flex h-9 items-center gap-1.5 rounded-[8px] bg-[var(--accent)] px-3.5 text-xs font-medium text-[var(--on-accent)] hover:bg-[var(--accent-hover)]"
          >
            <MessageSquareText className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{tDash("askAssistant")}</span>
          </Link>
        </div>
      </div>

      {/* Compact Search & Provenance Freshness Bar */}
      <LocationPicker />
      <FreshnessBanner observation={cur} onRefresh={() => refreshEnvironment(true)} loading={envLoading} />

      {/* Multi-City Comparison Drawer (on-demand) */}
      {compareOpen && (
        <Card elevation="raised" className="p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-sm font-semibold">{tDash("compareCities")}</h2>
            <Button size="sm" onClick={() => runCityCompare()} loading={compareLoading}>
              {tCommon("refresh")}
            </Button>
          </div>
          <div className="flex flex-wrap gap-2 text-xs">
            {COMPARE_PRESETS.map((city) => {
              const selected = selectedCompareLabels.includes(city.label);
              return (
                <button
                  key={city.label}
                  type="button"
                  onClick={() => {
                    const next = selected
                      ? selectedCompareLabels.filter((x) => x !== city.label)
                      : [...selectedCompareLabels, city.label].slice(0, 4);
                    setSelectedCompareLabels(next);
                    if (next.length > 0) runCityCompare(next);
                  }}
                  className={`inline-flex items-center gap-1.5 rounded-[7px] border px-2.5 py-1 font-medium ${
                    selected
                      ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]"
                      : "border-[var(--border)] bg-[var(--bg-surface)] text-[var(--text-secondary)]"
                  }`}
                >
                  {selected && <Check className="h-3 w-3" aria-hidden="true" />}
                  <span>{city.label}</span>
                </button>
              );
            })}
          </div>
          {compareResults.length > 0 && (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {compareResults.map((c) => {
                const aqiVal = preferences.aqi_standard === "cpcb_india" ? c.cpcb_aqi : c.us_epa_aqi;
                return (
                  <div
                    key={c.label}
                    className="rounded-[10px] border border-[var(--border)] bg-[var(--bg-surface)] p-3.5 text-xs space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-[var(--text-primary)]">{c.label}</span>
                      <Badge variant={aqiVal && aqiVal > 200 ? "danger" : aqiVal && aqiVal > 100 ? "warning" : "good"}>
                        <span>{aqiVal ?? tCommon("notAvailable")}</span>
                      </Badge>
                    </div>
                    <div className="ltr-num font-mono text-[11px] text-[var(--text-secondary)] tabular-nums">
                      <span>PM2.5 {c.pm25_ugm3 ?? tCommon("notAvailable")} µg/m³ · PM10 {c.pm10_ugm3 ?? tCommon("notAvailable")} µg/m³</span>
                    </div>
                    <div className="text-[11px] text-[var(--text-secondary)]">
                      {c.category || tEnums("modeled_forecast")}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </Card>
      )}

      {/* TOP ABOVE-THE-FOLD: AQI Instrument + 4 Core Status Cards */}
      <div className="grid gap-4 lg:grid-cols-12">
        <Card elevation="raised" className="p-5 sm:p-6 lg:col-span-7">
          {cur ? (
            <RadialAqiInstrument
              block={activeIdx}
              observation={cur}
              standardLabel={
                preferences.aqi_standard === "cpcb_india" ? tAq("cpcbStd") : tAq("epaStd")
              }
              whoMultiple={cur.who_2021_exceedances?.find((x) => x.pollutant === "PM2.5")?.multiple_of_guideline}
            />
          ) : envLoading ? (
            <div className="animate-pulse space-y-4 py-4">
              <div className="h-5 w-40 rounded bg-[var(--bg-subtle)]" />
              <div className="h-32 w-full rounded-[12px] bg-[var(--bg-subtle)]" />
              <div className="h-4 w-64 rounded bg-[var(--bg-subtle)]" />
            </div>
          ) : (
            <div className="flex flex-col items-start gap-3 py-6 text-sm text-[var(--text-secondary)]">
              <p>{envBundle?.unavailable_reason || "Current air-quality information is unavailable right now."}</p>
              <Button size="sm" onClick={() => refreshEnvironment(true)}>
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{tCommon("retry")}</span>
              </Button>
            </div>
          )}
        </Card>

        <div className="lg:col-span-5 grid gap-4 sm:grid-cols-2">
          <Card elevation="base" className="p-4 flex flex-col justify-between gap-2">
            <div className="flex items-center justify-between text-xs text-[var(--text-secondary)]">
              <span>{tDash("temperatureLabel")}</span>
              <Thermometer className="h-4 w-4 text-[var(--accent)]" aria-hidden="true" />
            </div>
            <div className="ltr-num font-mono text-2xl font-semibold tabular-nums">
              {cur?.weather.temperature_c ?? tCommon("notAvailable")}{" "}
              <span className="text-xs font-normal text-[var(--text-secondary)]">°C</span>
            </div>
            <div className="text-[11px] text-[var(--text-secondary)]">{tDash("surfaceAmbient")}</div>
          </Card>

          <Card elevation="base" className="p-4 flex flex-col justify-between gap-2">
            <div className="flex items-center justify-between text-xs text-[var(--text-secondary)]">
              <span>{tDash("humidityWindLabel")}</span>
              <div className="flex gap-1">
                <Droplets className="h-4 w-4 text-[var(--accent)]" aria-hidden="true" />
                <Wind className="h-4 w-4 text-[var(--accent)]" aria-hidden="true" />
              </div>
            </div>
            <div className="ltr-num font-mono text-xl font-semibold tabular-nums">
              {cur?.weather.humidity_pct ?? tCommon("notAvailable")}%{" "}
              <span className="text-xs font-normal text-[var(--text-secondary)]">
                · {cur?.weather.wind_speed_kmh ?? tCommon("notAvailable")} km/h
              </span>
            </div>
            <div className="text-[11px] text-[var(--text-secondary)] truncate">
              {cur?.weather.summary || tEnums("modeled_forecast")}
            </div>
          </Card>

          <Card elevation="base" className="p-4 flex flex-col justify-between gap-2">
            <div className="flex items-center justify-between text-xs text-[var(--text-secondary)]">
              <span>{tDash("routineProgressLabel")}</span>
              <CalendarClock className="h-4 w-4 text-[var(--accent)]" aria-hidden="true" />
            </div>
            {actionsTotal > 0 ? (
              <>
                <div className="ltr-num font-mono text-2xl font-semibold tabular-nums">
                  {actionsCompleted}/{actionsTotal}
                </div>
                <ProgressBar value={actionsCompleted} max={actionsTotal} label={tDash("routineProgressLabel")} />
              </>
            ) : (
              <>
                <div className="text-sm font-medium text-[var(--text-primary)]">{tDash("noPlanYet")}</div>
                <Link
                  href="/dashboard/daily-plan?generate=1"
                  className="inline-flex items-center gap-1 text-xs font-medium text-[var(--accent)] hover:underline"
                >
                  <span>{tDash("generateTodaysPlan")}</span>
                  <ArrowRight className="rtl-flip h-3 w-3" aria-hidden="true" />
                </Link>
              </>
            )}
          </Card>

          <Card elevation="base" className="p-4 flex flex-col justify-between gap-2">
            <div className="flex items-center justify-between text-xs text-[var(--text-secondary)]">
              <span>{tDash("householdLedgers")}</span>
              <Home className="h-4 w-4 text-[var(--accent)]" aria-hidden="true" />
            </div>
            <div className="ltr-num text-xs font-medium text-[var(--text-primary)] tabular-nums space-y-0.5">
              <div>{impact?.environmental_impact.total_co2e_avoided_kg ?? 0} kg CO₂e avoided</div>
              <div className="text-[var(--text-secondary)]">{impact?.exposure_management.total_completed_actions ?? 0} exposure actions completed</div>
            </div>
            <Link
              href="/dashboard/impact"
              className="inline-flex items-center gap-1 text-xs font-medium text-[var(--accent)] hover:underline"
            >
              <span>{tDash("openTracker")}</span>
              <ArrowRight className="rtl-flip h-3 w-3" aria-hidden="true" />
            </Link>
          </Card>
        </div>
      </div>

      {/* Six Pollutant Micro Sparklines */}
      <PollutantSparkTiles observation={cur} history={envBundle?.history || []} />

      {/* Atmospheric Dispersion, Satellite Fire Hotspots & 24h Delta Strip */}
      {cur && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4 text-xs">
          <Card elevation="base" className="p-4 space-y-1.5">
            <div className="font-semibold text-[var(--text-secondary)]">{tDash("boundaryMixingTitle")}</div>
            <div className="ltr-num font-mono text-lg font-semibold text-[var(--text-primary)] tabular-nums">
              {cur.atmospheric_boundary?.boundary_layer_height_m != null
                ? `${Math.round(cur.atmospheric_boundary.boundary_layer_height_m)} m`
                : tCommon("notAvailable")}
            </div>
            <div className="text-[11px] text-[var(--text-secondary)]">
              {cur.atmospheric_boundary?.inversion_risk === "high"
                ? tDash("inversionHigh")
                : cur.atmospheric_boundary?.inversion_risk === "moderate"
                  ? tDash("inversionModerate")
                  : tDash("inversionLow")}
            </div>
          </Card>

          <Card elevation="base" className="p-4 space-y-1.5">
            <div className="font-semibold text-[var(--text-secondary)]">{tDash("deltaYesterdayTitle")}</div>
            {(() => {
              const hist = envBundle?.history || [];
              const prev24 = hist.length >= 24 ? hist[hist.length - 24] : hist[0];
              const curPm = cur.pollutants?.pm25?.value;
              const prevPm = prev24?.pm25_ugm3;
              if (curPm == null || prevPm == null) {
                return <div className="text-sm text-[var(--text-secondary)]">{tCommon("notAvailable")}</div>;
              }
              const delta = Math.round((curPm - prevPm) * 10) / 10;
              return (
                <>
                  <div className={`ltr-num font-mono text-lg font-semibold tabular-nums ${delta > 0 ? "text-[var(--alert)]" : "text-[var(--aqi-good)]"}`}>
                    {delta > 0 ? `+${delta}` : delta} µg/m³
                  </div>
                  <div className="text-[11px] text-[var(--text-secondary)]">
                    {tDash("deltaYesterdaySub", { prev: prevPm })}
                  </div>
                </>
              );
            })()}
          </Card>

          <Card elevation="base" className="p-4 space-y-1.5">
            <div className="font-semibold text-[var(--text-secondary)]">{tDash("nextBestWindowTitle")}</div>
            {(() => {
              const pts = (envBundle?.forecast || []).filter((f) => typeof f.pm25_ugm3 === "number").slice(0, 24);
              const best = pts.length > 0 ? pts.reduce((a, b) => ((b.pm25_ugm3 ?? 9999) < (a.pm25_ugm3 ?? 9999) ? b : a)) : null;
              return best ? (
                <>
                  <div className="ltr-num font-mono text-sm font-semibold text-[var(--accent)] tabular-nums">
                    {formatCompactWindowTime(best.timestamp, preferences.language, localDigits, tDash("todayWord"), tDash("tomorrowWord"))}
                  </div>
                  <div className="ltr-num text-[11px] text-[var(--text-secondary)]">
                    {best.pm25_ugm3} µg/m³ PM2.5 ·{" "}
                    {(best.pm25_ugm3 ?? 0) > 90
                      ? "Still Poor (keep outdoor exposure brief)"
                      : (best.pm25_ugm3 ?? 0) > 60
                        ? "Moderately Polluted (limit vigorous effort)"
                        : (best.pm25_ugm3 ?? 0) > 30
                          ? "Satisfactory (monitor comfort)"
                          : "Good"}
                  </div>
                </>
              ) : (
                <div className="text-sm text-[var(--text-secondary)]">{tCommon("notAvailable")}</div>
              );
            })()}
          </Card>

          <Card elevation="base" className="p-4 space-y-1.5">
            <div className="font-semibold text-[var(--text-secondary)]">{tDash("fireHotspotsTitle")}</div>
            {envBundle?.firms?.configured ? (
              <>
                <div className="ltr-num font-mono text-lg font-semibold text-[var(--text-primary)] tabular-nums">
                  {envBundle.firms.count}
                </div>
                <div className="text-[11px] text-[var(--text-secondary)]">{envBundle.firms.note}</div>
              </>
            ) : (
              <>
                <div className="text-sm font-medium text-[var(--text-primary)]">{tDash("connectFirmsTitle")}</div>
                <Link href="/status" className="text-[11px] text-[var(--accent)] underline">
                  {tDash("fireHotspotNotEnabled")}
                </Link>
              </>
            )}
          </Card>
        </div>
      )}

      {/* Main Trend Chart + Next Actions & Forecast Strip */}
      <div className="grid gap-6 lg:grid-cols-12">
        <Card elevation="raised" className="p-5 sm:p-6 lg:col-span-8">
          <BandShadedTrendChart
            data={envBundle?.history || []}
            loading={envLoading}
            title={tDash("trendTitle")}
            emptyMessage={envBundle?.unavailable_reason || "Hourly air-quality trend history unavailable right now."}
          />
        </Card>

        <div className="lg:col-span-4 space-y-4">
          <Card elevation="base" className="p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold">{tDash("nextActionsTitle")}</h2>
              <Link href="/dashboard/daily-plan" className="text-xs font-medium text-[var(--accent)] hover:underline">
                {tDash("fullPlan")}
              </Link>
            </div>
            {dailyPlan && dailyPlan.actions.length > 0 ? (
              <ul className="space-y-2">
                {dailyPlan.actions.slice(0, 2).map((act) => (
                  <li key={act.id} className="rounded-[8px] border border-[var(--border)] bg-[var(--bg-subtle)]/70 p-3 text-xs space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-[10px] font-semibold uppercase text-[var(--accent)]">
                        {tEnums(
                          act.time_block === "afternoon" || act.time_block === "evening" || act.time_block === "night"
                            ? act.time_block
                            : "morning"
                        )}
                      </span>
                      <Badge variant={act.status === "completed" ? "good" : "neutral"}>
                        {tEnums(
                          act.status === "completed" || act.status === "dismissed" ? act.status : "pending"
                        )}
                      </Badge>
                    </div>
                    <div className="font-semibold text-[var(--text-primary)]">{act.action_title}</div>
                  </li>
                ))}
              </ul>
            ) : (
              <div className="rounded-[8px] border border-dashed border-[var(--border-strong)] p-4 text-xs text-[var(--text-secondary)] space-y-2">
                <p>{tDash("noPlanYet")}</p>
                <Link
                  href="/dashboard/daily-plan"
                  className="inline-flex h-8 items-center rounded-[6px] bg-[var(--accent)] px-3 text-xs font-medium text-[var(--on-accent)]"
                >
                  {tDash("generateTodaysPlan")}
                </Link>
              </div>
            )}
          </Card>

          <Card elevation="base" className="p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold">{tDash("nextHoursForecast")}</h2>
              <Sparkles className="h-3.5 w-3.5 text-[var(--accent)]" aria-hidden="true" />
            </div>
            {forecastStrip.length > 0 ? (
              <div className="grid grid-cols-3 gap-2 text-xs tabular-nums">
                {forecastStrip.map((pt, i) => (
                  <div key={i} className="rounded-[8px] border border-[var(--border)] bg-[var(--bg-subtle)]/60 p-2 text-center">
                    <div className="ltr-num font-mono text-[10px] text-[var(--text-secondary)] whitespace-nowrap">
                      {formatShortHour(pt.timestamp, preferences.language, localDigits)}
                    </div>
                    <div className="ltr-num mt-0.5 font-mono text-sm font-semibold text-[var(--text-primary)]">
                      {pt.pm25_ugm3 ?? tCommon("notAvailable")}
                    </div>
                    <div className="text-[10px] text-[var(--text-secondary)]">µg/m³</div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-[var(--text-secondary)]">{tCommon("notAvailable")}</p>
            )}
          </Card>
        </div>
      </div>

      {/* Draggable Family Saved Places Board */}
      {savedLocations.length > 0 && (
        <Card elevation="base" className="p-4">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-semibold text-[var(--text-secondary)] inline-flex items-center gap-1">
                <MapPin className="h-3.5 w-3.5 text-[var(--accent)]" />
                <span>{tDash("familyPlaces")}</span>
              </span>
              {savedLocations.map((loc, idx) => {
                const isActive = loc.name === activeLocation.name;
                return (
                  <button
                    key={loc.id || idx}
                    type="button"
                    draggable
                    onDragStart={() => setDragIdx(idx)}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={() => handleDropPlace(idx)}
                    onClick={() => setActiveLocation(loc)}
                    className={`inline-flex items-center gap-1 rounded-[7px] border px-2.5 py-1 font-medium transition-colors cursor-grab ${
                      isActive
                        ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]"
                        : "border-[var(--border)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                    }`}
                  >
                    <GripVertical className="h-3 w-3 opacity-60" aria-hidden="true" />
                    <span>{loc.city} ({loc.country_code})</span>
                  </button>
                );
              })}
              <span className="text-[11px] text-[var(--text-secondary)]">{tDash("dragHint")}</span>
            </div>
            <Link href="/dashboard/settings" className="text-[var(--accent)] underline">
              {tDash("managePlaces")}
            </Link>
          </div>
        </Card>
      )}

      {/* Slim Collapsible Optional Household Setup Strip (Below the Fold) */}
      {household && !household.onboarding_completed && (
        <Card elevation="base" className="border-[var(--accent)]/40 bg-[var(--accent-soft)]/35 px-4 py-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <h2 className="font-semibold text-[var(--text-primary)]">{tDash("setupTitle")}</h2>
              <Badge variant="outline">{tDash("setupStepBadge", { step: wizardStep })}</Badge>
              <span className="text-[var(--text-secondary)]">{tDash("setupDesc")}</span>
            </div>
            <button
              type="button"
              onClick={() => setSetupCollapsed((c) => !c)}
              className="inline-flex items-center gap-1 rounded-[6px] border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 py-1 text-xs font-medium"
            >
              <span>{setupCollapsed ? tDash("expand") : tDash("minimize")}</span>
              {setupCollapsed ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronUp className="h-3.5 w-3.5" />}
            </button>
          </div>

          {!setupCollapsed && (
            <form onSubmit={completeQuickOnboarding} className="mt-3 space-y-3 border-t border-[var(--border)] pt-3 text-xs">
              <div className="flex flex-wrap items-center gap-4">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={hasChildren}
                    onChange={(e) => setHasChildren(e.target.checked)}
                    className="h-4 w-4 accent-[var(--accent)]"
                  />
                  <span>{"Children (<= 12)"}</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={hasOlderAdults}
                    onChange={(e) => setHasOlderAdults(e.target.checked)}
                    className="h-4 w-4 accent-[var(--accent)]"
                  />
                  <span>{tDash("setupOlderAdults")}</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={hasHepa}
                    onChange={(e) => setHasHepa(e.target.checked)}
                    className="h-4 w-4 accent-[var(--accent)]"
                  />
                  <span>{"HEPA"}</span>
                </label>
                <select
                  aria-label="Sensitivity"
                  value={sensitivity}
                  onChange={(e) => setSensitivity(e.target.value as "standard" | "elevated" | "high")}
                  className="h-8 rounded-[6px] border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2 text-xs"
                >
                  <option value="standard">{"1 · Standard"}</option>
                  <option value="elevated">{"2 · Elevated"}</option>
                  <option value="high">{"3 · High"}</option>
                </select>
                <label className="flex items-center gap-1.5">
                  <Bell className="h-3.5 w-3.5 text-[var(--accent)]" />
                  <input
                    type="number"
                    min={50}
                    max={450}
                    value={alertThreshold}
                    onChange={(e) => setAlertThreshold(Number(e.target.value) || 201)}
                    className="h-8 w-20 rounded-[6px] border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2 font-mono text-xs"
                  />
                </label>
                <Button type="submit" size="sm" loading={onboardingSaving} onClick={() => setWizardStep(3)}>
                  {tCommon("save")}
                </Button>
              </div>
            </form>
          )}
        </Card>
      )}
    </div>
  );
}
