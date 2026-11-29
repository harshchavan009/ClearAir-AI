"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { Clock, ShieldCheck, Sparkles, Wind } from "lucide-react";
import { useTranslations } from "next-intl";
import { useApp } from "@/components/providers";
import { Badge, Button, Card, Input, Select } from "@/components/ui/primitives";
import { apiFetch } from "@/lib/api";
import { formatLocalTime } from "@/lib/utils";

interface AdviceResult {
  activity_label: string;
  duration_minutes: number;
  verdict_key?: string;
  verdict: string;
  recommendation: string;
  reason: string;
  alternative_activity: string;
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
              <label className="block font-medium mb-1">{tExp("plannedActivity")}</label>
              <Select value={activity} onChange={(e) => setActivity(e.target.value)}>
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
              <label className="block font-medium mb-1">{tExp("durationLabel")}</label>
              <Input
                type="number"
                min={5}
                max={720}
                value={duration}
                onChange={(e) => setDuration(Number(e.target.value))}
              />
            </div>
            <div>
              <label className="block font-medium mb-1">{tExp("sensitivityLabel")}</label>
              <Select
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
              {envBundle?.forecast && envBundle.forecast.length > 0 && (
                <div className="border-t border-[var(--border)] pt-3 space-y-2">
                  <div className="text-xs font-semibold text-[var(--text-primary)]">{tExp("windowStrip24h")}</div>
                  <div className="grid grid-cols-12 gap-1">
                    {envBundle.forecast.slice(0, 24).map((pt) => {
                      const pm = pt.pm25_ugm3 ?? 0;
                      const barColor =
                        pm <= 30
                          ? "var(--aqi-good)"
                          : pm <= 60
                            ? "var(--aqi-moderate)"
                            : pm <= 120
                              ? "var(--aqi-poor)"
                              : "var(--aqi-very-poor)";
                      return (
                        <div
                          key={pt.timestamp}
                          title={`${formatLocalTime(pt.timestamp, preferences.language, localDigits)}: ${pt.pm25_ugm3 ?? "--"} µg/m³`}
                          className="h-5 rounded-[3px]"
                          style={{ backgroundColor: barColor, opacity: 0.85 }}
                        />
                      );
                    })}
                  </div>
                </div>
              )}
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
                  <tr>
                    <td className="p-2.5 font-medium">{tExp("vigorousRow")}</td>
                    <td className="p-2.5">{tExp("vigorousGood")}</td>
                    <td className="p-2.5">{tExp("vigorousMod")}</td>
                    <td className="p-2.5 font-medium text-[var(--alert)]">{tExp("vigorousPoor")}</td>
                  </tr>
                  <tr>
                    <td className="p-2.5 font-medium">{tExp("walkRow")}</td>
                    <td className="p-2.5">{tExp("walkGood")}</td>
                    <td className="p-2.5">{tExp("walkMod")}</td>
                    <td className="p-2.5 text-[var(--warning)]">{tExp("walkPoor")}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </Card>
      </div>
    </div>
  );
}
