"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { Clock, ShieldCheck, Sparkles, Wind } from "lucide-react";
import { useTranslations } from "next-intl";
import { useApp } from "@/components/providers";
import { Badge, Button, Card, Input, Select } from "@/components/ui/primitives";
import { apiFetch } from "@/lib/api";
import { formatLocalTime } from "@/lib/utils";

interface MatrixRow {
  row_key: string;
  label: string;
  good_satisfactory: string;
  moderate: string;
  poor_or_worse: string;
  active_bucket?: string | null;
}

interface AdviceResult {
  activity_label: string;
  duration_minutes: number;
  verdict_key?: string;
  verdict: string;
  recommendation: string;
  reason: string;
  alternative_activity: string;
  activity_matrix?: MatrixRow[];
  i18n?: {
    verdict_key: string;
    recommendation_key: string;
    alternative_key: string;
    reason_key: string;
    disclaimer_key: string;
    params: Record<string, string | number>;
  };
  environmental_context: {
    location_label: string;
    aqi_value: number | null;
    aqi_category: string;
    source_label: string;
    observed_at: string;
    is_demo: boolean;
  };
  disclaimer: string;
}

const KNOWN_VERDICT_KEYS = new Set([
  "modify_indoors",
  "reduce_intensity",
  "proceed_precautions",
  "manageable_traffic",
  "favorable",
]);

export default function ExposureAdvisorPage() {
  const { activeLocation, household, preferences, localDigits, envBundle } = useApp();
  const tExp = useTranslations("exposure");
  const tCommon = useTranslations("common");
  const tServer = useTranslations("serverKeys");

  const [activity, setActivity] = useState("outdoor_exercise");
  const [duration, setDuration] = useState(45);
  const [sensitivity, setSensitivity] = useState(household?.sensitivity_level || "standard");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<AdviceResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  const windows = useMemo(() => {
    const pts = (envBundle?.forecast || []).filter((f) => typeof f.pm25_ugm3 === "number").slice(0, 24);
    if (pts.length === 0) return null;
    const best = pts.reduce((a, b) => ((b.pm25_ugm3 ?? 9999) < (a.pm25_ugm3 ?? 9999) ? b : a));
    const worst = pts.reduce((a, b) => ((b.pm25_ugm3 ?? 0) > (a.pm25_ugm3 ?? 0) ? b : a));
    return { best, worst };
  }, [envBundle]);

  const autoRanRef = React.useRef(false);
  const runAssessment = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiFetch<AdviceResult>("/api/recommendations/exposure-advice", {
        method: "POST",
        body: JSON.stringify({
          latitude: activeLocation.latitude,
          longitude: activeLocation.longitude,
          location_label: activeLocation.name,
          activity,
          duration_minutes: Number(duration),
          sensitivity_level: sensitivity,
          demo_mode: preferences.demo_mode_enabled,
        }),
      });
      setResult(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : tCommon("offlineNotice"));
    } finally {
      setLoading(false);
    }
  }, [activeLocation.latitude, activeLocation.longitude, activeLocation.name, activity, duration, sensitivity, preferences.demo_mode_enabled, tCommon]);

  React.useEffect(() => {
    if (autoRanRef.current) return;
    autoRanRef.current = true;
    runAssessment();
  }, [runAssessment]);

  const handleEvaluate = async (e: React.FormEvent) => {
    e.preventDefault();
    await runAssessment();
  };

  const cur = envBundle?.current;
  const vKey = result?.verdict_key && KNOWN_VERDICT_KEYS.has(result.verdict_key) ? result.verdict_key : null;
  const p = result?.i18n?.params || {};

  const verdictText = vKey
    ? tServer(`exposure.${vKey}.verdict` as Parameters<typeof tServer>[0])
    : result?.verdict || "";
  const recText = vKey
    ? tServer(`exposure.${vKey}.recommendation` as Parameters<typeof tServer>[0], {
        duration: String(p.duration ?? duration),
        aqiCategory: String(p.aqiCategory ?? result?.environmental_context.aqi_category ?? ""),
        pm25: String(p.pm25 ?? "--"),
      })
    : result?.recommendation || "";
  const altText = vKey
    ? tServer(`exposure.${vKey}.alternative` as Parameters<typeof tServer>[0])
    : result?.alternative_activity || "";
  const reasonText = result?.i18n?.reason_key
    ? tServer("exposure.reasonTemplate", {
        provider: String(p.provider ?? result.environmental_context.source_label ?? "Open-Meteo"),
        pm25: String(p.pm25 ?? "--"),
        pm10: String(p.pm10 ?? "--"),
        no2: String(p.no2 ?? "--"),
        o3: String(p.o3 ?? "--"),
        standard:
          String(p.standard ?? preferences.aqi_standard).toLowerCase() === "cpcb_india"
            ? "CPCB India"
            : String(p.standard ?? preferences.aqi_standard).toLowerCase() === "us_epa"
              ? "US EPA"
              : String(p.standard ?? preferences.aqi_standard),
      })
    : result?.reason || "";

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">{tExp("title")}</h1>
        <p className="text-sm text-[var(--text-secondary)]">
          {tExp("subtitle", { location: activeLocation.name })}
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <Card elevation="raised" className="p-4 space-y-1">
          <div className="flex items-center justify-between text-xs text-[var(--text-secondary)]">
            <span>{tExp("currentCond")}</span>
            <Wind className="h-4 w-4 text-[var(--accent)]" aria-hidden="true" />
          </div>
          <div className="ltr-num font-mono text-lg font-semibold tabular-nums">
            PM2.5 {cur?.pollutants.pm25?.value ?? tCommon("notAvailable")} µg/m³
          </div>
          <div className="ltr-num text-[11px] text-[var(--text-secondary)]">
            {tExp("windLabel", { speed: String(cur?.weather.wind_speed_kmh ?? tCommon("notAvailable")) })}
          </div>
        </Card>

        <Card elevation="base" className="p-4 space-y-1">
          <div className="flex items-center justify-between text-xs text-[var(--accent)]">
            <span>{tExp("cleanest24h")}</span>
            <Sparkles className="h-4 w-4" aria-hidden="true" />
          </div>
          <div className="ltr-num font-mono text-lg font-semibold tabular-nums">
            {windows
              ? `${formatLocalTime(windows.best.timestamp, preferences.language, localDigits)} (${windows.best.pm25_ugm3} µg/m³)`
              : tCommon("loading")}
          </div>
          <div className="text-[11px] text-[var(--text-secondary)]">{tExp("lowestPmHour")}</div>
        </Card>

        <Card elevation="base" className="p-4 space-y-1">
          <div className="flex items-center justify-between text-xs text-[var(--warning)]">
            <span>{tExp("peakRisk")}</span>
            <Clock className="h-4 w-4" aria-hidden="true" />
          </div>
          <div className="ltr-num font-mono text-lg font-semibold tabular-nums">
            {windows
              ? `${formatLocalTime(windows.worst.timestamp, preferences.language, localDigits)} (${windows.worst.pm25_ugm3} µg/m³)`
              : tCommon("loading")}
          </div>
          <div className="text-[11px] text-[var(--text-secondary)]">{tExp("shiftIndoors")}</div>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-12 items-start">
        <Card elevation="raised" className="p-5 lg:col-span-5">
          <form onSubmit={handleEvaluate} className="space-y-4 text-xs">
            <div>
              <label htmlFor="exposure-activity" className="block font-medium mb-1">{tExp("plannedActivity")}</label>
              <Select id="exposure-activity" value={activity} onChange={(e) => setActivity(e.target.value)}>
                <option value="outdoor_exercise">{tExp("actExercise")}</option>
                <option value="walking">{tExp("actWalking")}</option>
                <option value="cycling">{tExp("actCycling")}</option>
                <option value="childrens_play">{tExp("actChildren")}</option>
                <option value="school_commute">{tExp("actSchool")}</option>
                <option value="general_travel">{tExp("actTravel")}</option>
                <option value="outdoor_work">{tExp("actWork")}</option>
              </Select>
            </div>
            <div>
              <label htmlFor="exposure-duration" className="block font-medium mb-1">{tExp("durationLabel")}</label>
              <Input
                id="exposure-duration"
                type="number"
                min={5}
                max={720}
                value={duration}
                onChange={(e) => setDuration(Number(e.target.value))}
              />
            </div>
            <div>
              <label htmlFor="exposure-sensitivity" className="block font-medium mb-1">{tExp("sensitivityLabel")}</label>
              <Select
                id="exposure-sensitivity"
                value={sensitivity}
                onChange={(e) => setSensitivity(e.target.value as "standard" | "elevated" | "high")}
              >
                <option value="standard">{tExp("sensStandard")}</option>
                <option value="elevated">{tExp("sensElevated")}</option>
                <option value="high">{tExp("sensHigh")}</option>
              </Select>
            </div>
            {error && <div className="text-[var(--alert)]">{error}</div>}
            <Button type="submit" loading={loading} className="w-full">
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              <span>{tExp("assessBtn")}</span>
            </Button>
          </form>
        </Card>

        <Card elevation="raised" className="p-6 lg:col-span-7 space-y-4">
          {result ? (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-lg font-semibold text-[var(--text-primary)]">{verdictText}</h2>
                <Badge variant={result.environmental_context.is_demo ? "warning" : "accent"}>
                  <span className="ltr-num">
                    {result.environmental_context.aqi_category} ({result.environmental_context.aqi_value ?? tCommon("notAvailable")})
                  </span>
                </Badge>
              </div>
              <p className="text-sm leading-relaxed text-[var(--text-primary)]">{recText}</p>
              <div className="rounded-[10px] border border-[var(--border)] bg-[var(--bg-subtle)] p-4 text-xs space-y-2">
                <div>
                  <strong>{tExp("basisLabel")}:</strong> {reasonText}
                </div>
                <div>
                  <strong>{tExp("altLabel")}:</strong> {altText}
                </div>
                <div>
                  <strong>{tExp("sourceTimestamp")}:</strong> {result.environmental_context.source_label} (
                  {formatLocalTime(result.environmental_context.observed_at, preferences.language, localDigits)})
                </div>
              </div>
              <p className="text-[11px] text-[var(--text-secondary)]">
                {tServer("exposure.disclaimer")}
              </p>
              <Link href="/dashboard/assistant" className="inline-block text-xs font-medium text-[var(--accent)] underline">
                {tExp("askFollowUp")}
              </Link>
              {envBundle?.forecast && envBundle.forecast.length > 0 && (() => {
                const isEpa = preferences.aqi_standard === "us_epa";
                const getStripBand = (pm: number) => {
                  if (isEpa) {
                    if (pm <= 9.0) return { label: "Good", color: "var(--aqi-good)", fg: "#F8F6F1" };
                    if (pm <= 35.4) return { label: "Mod", color: "var(--aqi-moderate)", fg: "#F8F6F1" };
                    if (pm <= 55.4) return { label: "USG", color: "var(--aqi-poor)", fg: "#F8F6F1" };
                    if (pm <= 125.4) return { label: "Unh", color: "var(--aqi-very-poor)", fg: "#F8F6F1" };
                    return { label: "Haz", color: "var(--aqi-severe)", fg: "#F8F6F1" };
                  }
                  if (pm <= 30) return { label: "Good", color: "var(--aqi-good)", fg: "#F8F6F1" };
                  if (pm <= 60) return { label: "Satis", color: "var(--aqi-satisfactory)", fg: "#F8F6F1" };
                  if (pm <= 90) return { label: "Mod", color: "var(--aqi-moderate)", fg: "#F8F6F1" };
                  if (pm <= 120) return { label: "Poor", color: "var(--aqi-poor)", fg: "#F8F6F1" };
                  if (pm <= 250) return { label: "V.Poor", color: "var(--aqi-very-poor)", fg: "#F8F6F1" };
                  return { label: "Sev", color: "var(--aqi-severe)", fg: "#F8F6F1" };
                };
                return (
                  <div className="border-t border-[var(--border)] pt-3 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="text-xs font-semibold text-[var(--text-primary)]">{tExp("windowStrip24h")}</div>
                      <span className="text-[11px] font-medium text-[var(--text-secondary)]">
                        {isEpa ? "US EPA 2024 PM2.5 Scale (µg/m³)" : "India CPCB 24h PM2.5 Scale (µg/m³)"}
                      </span>
                    </div>
                    <div className="grid grid-cols-4 sm:grid-cols-6 md:grid-cols-8 gap-1.5">
                      {envBundle.forecast.slice(0, 24).map((pt) => {
                        const pm = pt.pm25_ugm3 ?? 0;
                        const b = getStripBand(pm);
                        const hr = new Date(pt.timestamp).toLocaleTimeString(preferences.language, { hour: "2-digit", minute: "2-digit", hour12: false });
                        return (
                          <div
                            key={pt.timestamp}
                            title={`${formatLocalTime(pt.timestamp, preferences.language, localDigits)}: ${pt.pm25_ugm3 ?? "--"} µg/m³ (${b.label})`}
                            className="ltr-num rounded-[6px] px-1.5 py-1 text-[10px] leading-tight"
                            style={{ backgroundColor: b.color, color: b.fg }}
                          >
                            <div className="font-mono font-semibold">{hr}</div>
                            <div className="truncate">{b.label} · {Math.round(pm)}</div>
                          </div>
                        );
                      })}
                    </div>
                    <div className="ltr-num flex flex-wrap gap-3 pt-1 text-[10px] text-[var(--text-secondary)]">
                      {isEpa ? (
                        <>
                          <span>Good ≤9</span>
                          <span>Mod 9.1-35.4</span>
                          <span>USG 35.5-55.4</span>
                          <span>Unh 55.5-125.4</span>
                          <span>V.Unh/Haz &gt;125.4 µg/m³</span>
                        </>
                      ) : (
                        <>
                          <span>Good ≤30</span>
                          <span>Satis 31-60</span>
                          <span>Mod 61-90</span>
                          <span>Poor 91-120</span>
                          <span>V.Poor 121-250</span>
                          <span>Sev &gt;250 µg/m³</span>
                        </>
                      )}
                    </div>
                  </div>
                );
              })()}
            </>
          ) : null}

          <div className={result ? "border-t border-[var(--border)] pt-4 space-y-3" : "space-y-4"}>
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">{tExp("matrixTitle")}</h2>
            <div className="overflow-x-auto rounded-[8px] border border-[var(--border)] text-xs">
              <table className="w-full text-start">
                <thead className="bg-[var(--bg-subtle)] text-[var(--text-secondary)]">
                  <tr>
                    <th className="p-2.5">{tExp("exertionCol")}</th>
                    <th className="p-2.5">{tExp("goodCol")}</th>
                    <th className="p-2.5">{tExp("modCol")}</th>
                    <th className="p-2.5">{tExp("poorCol")}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border)] bg-[var(--bg-surface)]">
                  {(result?.activity_matrix && result.activity_matrix.length > 0
                    ? result.activity_matrix
                    : [
                        {
                          row_key: "vigorous",
                          label: tExp("vigorousRow"),
                          good_satisfactory: tExp("vigorousGood"),
                          moderate: tExp("vigorousMod"),
                          poor_or_worse: tExp("vigorousPoor"),
                          active_bucket: null,
                        },
                        {
                          row_key: "light",
                          label: tExp("walkRow"),
                          good_satisfactory: tExp("walkGood"),
                          moderate: tExp("walkMod"),
                          poor_or_worse: tExp("walkPoor"),
                          active_bucket: null,
                        },
                      ]
                  ).map((row) => (
                    <tr key={row.row_key}>
                      <td className="p-2.5 font-medium">{row.row_key === "vigorous" ? tExp("vigorousRow") : tExp("walkRow")}</td>
                      <td className={`p-2.5 ${row.active_bucket === "good_satisfactory" ? "bg-[var(--accent-soft)]/50 font-semibold text-[var(--text-primary)]" : ""}`}>
                        {row.good_satisfactory}
                      </td>
                      <td className={`p-2.5 ${row.active_bucket === "moderate" ? "bg-[var(--accent-soft)]/50 font-semibold text-[var(--text-primary)]" : ""}`}>
                        {row.moderate}
                      </td>
                      <td className={`p-2.5 ${row.active_bucket === "poor_or_worse" ? "bg-[var(--alert)]/15 font-semibold text-[var(--alert)]" : row.row_key === "vigorous" ? "font-medium text-[var(--alert)]" : "text-[var(--warning)]"}`}>
                        {row.poor_or_worse}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </Card>
      </div>
    </div>
  );
}
