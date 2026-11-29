"use client";

import React, { useState } from "react";
import { motion } from "framer-motion";
import { AlertTriangle, CheckCircle2, Clock, Database, Info, ShieldAlert, Wind } from "lucide-react";
import { useTranslations } from "next-intl";
import { Badge } from "@/components/ui/primitives";
import { DataLineagePopover } from "@/components/environmental/DataLineagePopover";
import { useApp } from "@/components/providers";
import { getAqiBandSurface, getAqiToneColor } from "@/lib/labels";
import { formatRelativeMinutes } from "@/lib/utils";
import type { AqiBlock, EnvironmentalObservation } from "@/lib/types";

const CPCB_SEGMENTS = [
  { key: "good", min: 0, max: 50, color: "var(--aqi-good)" },
  { key: "satisfactory", min: 51, max: 100, color: "var(--aqi-satisfactory)" },
  { key: "moderate", min: 101, max: 200, color: "var(--aqi-moderate)" },
  { key: "poor", min: 201, max: 300, color: "var(--aqi-poor)" },
  { key: "very_poor", min: 301, max: 400, color: "var(--aqi-very-poor)" },
  { key: "severe", min: 401, max: 500, color: "var(--aqi-severe)" },
] as const;

const EPA_SEGMENTS = [
  { key: "good", min: 0, max: 50, color: "var(--aqi-good)" },
  { key: "moderate", min: 51, max: 100, color: "var(--aqi-moderate)" },
  { key: "usg", min: 101, max: 150, color: "var(--aqi-poor)" },
  { key: "unhealthy", min: 151, max: 200, color: "var(--aqi-very-poor)" },
  { key: "very_unhealthy", min: 201, max: 300, color: "var(--aqi-severe)" },
  { key: "hazardous", min: 301, max: 500, color: "#6E131A" },
] as const;

function mapCategoryKey(cat?: string | null): string {
  const c = (cat || "").toLowerCase();
  if (c.includes("good")) return "good";
  if (c.includes("satisfactory")) return "satisfactory";
  if (c.includes("moderately polluted")) return "moderately_polluted";
  if (c.includes("moderate")) return "moderate";
  if (c.includes("very poor")) return "very_poor";
  if (c.includes("poor")) return "poor";
  if (c.includes("severe")) return "severe";
  if (c.includes("sensitive")) return "usg";
  if (c.includes("very unhealthy")) return "very_unhealthy";
  if (c.includes("unhealthy")) return "unhealthy";
  if (c.includes("hazardous")) return "hazardous";
  return "moderate";
}

function BandIcon({ category }: { category: string | null }) {
  const cat = (category || "").toLowerCase();
  if (cat.includes("good") || cat.includes("satisfactory")) {
    return <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />;
  }
  if (cat.includes("moderate")) {
    return <Info className="h-4 w-4 shrink-0" aria-hidden="true" />;
  }
  if (cat.includes("very poor") || cat.includes("very unhealthy") || cat.includes("severe") || cat.includes("hazardous")) {
    return <ShieldAlert className="h-4 w-4 shrink-0" aria-hidden="true" />;
  }
  return <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />;
}

function polarToCartesian(cx: number, cy: number, r: number, deg: number) {
  const rad = ((deg - 90) * Math.PI) / 180;
  return { x: cx + r * Math.cos(rad), y: cy + r * Math.sin(rad) };
}

function describeArc(cx: number, cy: number, r: number, startAngle: number, endAngle: number) {
  const start = polarToCartesian(cx, cy, r, endAngle);
  const end = polarToCartesian(cx, cy, r, startAngle);
  const largeArc = endAngle - startAngle <= 180 ? "0" : "1";
  return `M ${start.x.toFixed(2)} ${start.y.toFixed(2)} A ${r} ${r} 0 ${largeArc} 0 ${end.x.toFixed(2)} ${end.y.toFixed(2)}`;
}

export function RadialAqiInstrument({
  block,
  observation,
  standardLabel,
  whoMultiple,
  compact = false,
}: {
  block: AqiBlock | null | undefined;
  observation?: EnvironmentalObservation | null;
  standardLabel: string;
  whoMultiple?: number | null;
  compact?: boolean;
}) {
  const { preferences } = useApp();
  const tRadial = useTranslations("radial");
  const tBands = useTranslations("aqiBands");
  const tEnums = useTranslations("enums");
  const tCommon = useTranslations("common");
  const [showBandsTip, setShowBandsTip] = useState(false);

  const rawKind = String(observation?.data_kind || "modeled_forecast");
  const kindKey =
    observation?.is_demo || rawKind === "demo_fixture"
      ? "demo_fixture"
      : rawKind === "station_measurement"
        ? "station_measurement"
        : rawKind === "community_sensor"
          ? "community_sensor"
          : rawKind === "user_entered"
            ? "user_entered"
            : "modeled_forecast";

  const aqi = block?.eligible && block.aqi !== null ? block.aqi : null;
  const tone = getAqiToneColor(block?.category);
  const bandSurface = getAqiBandSurface(block?.category);
  const clampedRatio = aqi !== null ? Math.min(1, Math.max(0.01, aqi / 500)) : 0;

  const isEpa = standardLabel.toLowerCase().includes("epa");
  const segments = isEpa ? EPA_SEGMENTS : CPCB_SEGMENTS;

  const startDeg = -120;
  const sweepDeg = 240;
  const activeDeg = startDeg + clampedRatio * sweepDeg;
  const markerOuter = polarToCartesian(110, 110, 82, activeDeg);
  const markerInner = polarToCartesian(110, 110, 66, activeDeg);
  const markerDot = polarToCartesian(110, 110, 74, activeDeg);

  const diameter = compact ? 182 : 224;
  const isGoodCategory =
    (block?.category || "").toLowerCase().includes("good") ||
    (block?.category || "").toLowerCase().includes("satisfactory");

  const leadPollutantText = block?.dominant_pollutant
    ? tRadial("leadPollutant", {
        pollutant: block.dominant_pollutant === "pm25" ? "PM2.5" : block.dominant_pollutant.toUpperCase(),
      })
    : tRadial("noData");

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 relative">
          <span className="text-xs font-semibold text-[var(--text-secondary)]">{standardLabel}</span>
          <button
            type="button"
            onClick={() => setShowBandsTip((s) => !s)}
            aria-label={tRadial("bandThresholdsAria")}
            className="inline-flex h-5 w-5 items-center justify-center rounded-[5px] text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
          >
            <Info className="h-3.5 w-3.5" aria-hidden="true" />
          </button>

          {showBandsTip && (
            <div className="absolute start-0 top-7 z-30 w-64 rounded-[10px] border border-[var(--border-strong)] bg-[var(--bg-overlay)] p-3 text-[11px] shadow-[var(--shadow-overlay)] space-y-1.5">
              <div className="font-semibold text-[var(--text-primary)]">
                {isEpa ? tRadial("epaBandsTitle") : tRadial("cpcbBandsTitle")}
              </div>
              {segments.map((seg) => (
                <div key={seg.key} className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-[var(--text-primary)]">
                    <span className="h-2.5 w-2.5 rounded-[2px]" style={{ backgroundColor: seg.color }} />
                    <span>{tBands(seg.key)}</span>
                  </span>
                  <span className="ltr-num tabular-nums text-[var(--text-secondary)]">
                    {seg.min}–{seg.max}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {observation && (
          <Badge variant={observation.is_demo ? "warning" : isGoodCategory ? "good" : "accent"}>
            <Database className="h-3 w-3" aria-hidden="true" />
            <span>{tEnums(kindKey)}</span>
          </Badge>
        )}
      </div>

      <div className={`grid gap-5 ${compact ? "grid-cols-1" : "sm:grid-cols-[224px_1fr] sm:items-center"}`}>
        <div className="relative mx-auto flex items-center justify-center" style={{ width: diameter, height: compact ? 152 : 188 }}>
          <svg
            viewBox="0 0 220 190"
            className="h-full w-full"
            role="img"
            aria-label={aqi !== null ? `${standardLabel} ${aqi}` : standardLabel}
          >
            {segments.map((seg) => {
              const segStart = startDeg + (seg.min / 500) * sweepDeg + 1.4;
              const segEnd = startDeg + (seg.max / 500) * sweepDeg - 1.4;
              const isActiveBand = aqi !== null && aqi >= seg.min && aqi <= seg.max;
              return (
                <path
                  key={seg.key}
                  d={describeArc(110, 110, 74, segStart, Math.max(segStart + 2, segEnd))}
                  fill="none"
                  stroke={seg.color}
                  strokeWidth={isActiveBand ? "13" : "9"}
                  strokeLinecap="butt"
                  opacity={isActiveBand ? 0.96 : 0.28}
                />
              );
            })}

            {aqi !== null && (
              <motion.g
                key={aqi}
                initial={{ opacity: 0.4, scale: 0.92 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.45, ease: "easeOut" }}
              >
                <line
                  x1={markerInner.x}
                  y1={markerInner.y}
                  x2={markerOuter.x}
                  y2={markerOuter.y}
                  stroke="var(--text-primary)"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                />
                <circle
                  cx={markerDot.x}
                  cy={markerDot.y}
                  r="5.5"
                  fill="var(--bg-surface)"
                  stroke={tone}
                  strokeWidth="3"
                />
              </motion.g>
            )}

            <text
              x="110"
              y="108"
              textAnchor="middle"
              className="fill-[var(--text-primary)] type-metric text-[44px] font-semibold tabular-nums"
            >
              {aqi !== null ? aqi : tCommon("notAvailable")}
            </text>
            <text
              x="110"
              y="128"
              textAnchor="middle"
              className="fill-[var(--text-secondary)] text-[10px] font-semibold uppercase tracking-[0.06em]"
            >
              {leadPollutantText}
            </text>

            <text x="36" y="168" textAnchor="middle" className="fill-[var(--text-secondary)] text-[10px] tabular-nums">0</text>
            <text x="184" y="168" textAnchor="middle" className="fill-[var(--text-secondary)] text-[10px] tabular-nums">500</text>
          </svg>
        </div>

        <div className="space-y-3 min-w-0">
          {aqi !== null && block ? (
            <>
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className="inline-flex items-center gap-1.5 rounded-[6px] border px-2.5 py-1 text-xs font-semibold"
                  style={{
                    backgroundColor: bandSurface.bg,
                    color: bandSurface.color,
                    borderColor: bandSurface.color,
                  }}
                >
                  <BandIcon category={block.category} />
                  <span>{tBands(mapCategoryKey(block.category))}</span>
                </span>
                {typeof whoMultiple === "number" && Number.isFinite(whoMultiple) && (
                  <span className="ltr-num rounded-[6px] border border-[var(--border)] bg-[var(--bg-subtle)] px-2.5 py-1 text-xs font-medium text-[var(--text-primary)] tabular-nums">
                    {tRadial("whoMultipleLabel", { val: whoMultiple.toFixed(1) })}
                  </span>
                )}
              </div>

              <div className="grid grid-cols-2 gap-2.5 text-xs">
                <div className="rounded-[8px] border border-[var(--border)] bg-[var(--bg-surface)] px-3 py-2">
                  <div className="text-[11px] text-[var(--text-secondary)]">
                    {tRadial("pm25Conc")} ({tRadial("window1h")})
                  </div>
                  <div className="ltr-num mt-0.5 text-sm font-semibold tabular-nums">
                    {observation?.pollutants.pm25.value ?? tCommon("notAvailable")} µg/m³
                  </div>
                  {!isEpa && typeof block.sub_indices?.pm25?.concentration === "number" && (
                    <div className="ltr-num mt-0.5 text-[10px] text-[var(--text-secondary)] tabular-nums">
                      {tRadial("window24hBasis", {
                        val: block.sub_indices.pm25.concentration.toFixed(1),
                      })}
                    </div>
                  )}
                  {isEpa && block.averaging_window_basis && (
                    <div className="ltr-num mt-0.5 text-[10px] text-[var(--text-secondary)] tabular-nums">
                      {typeof block.sub_indices?.pm25?.concentration_converted === "number"
                        ? `Basis: ${block.sub_indices.pm25.averaging_basis || "NowCast"} (${block.sub_indices.pm25.concentration_converted} µg/m³)`
                        : block.averaging_window_basis}
                    </div>
                  )}
                </div>
                <div className="rounded-[8px] border border-[var(--border)] bg-[var(--bg-surface)] px-3 py-2">
                  <div className="text-[11px] text-[var(--text-secondary)] flex items-center gap-1">
                    <Wind className="h-3 w-3" aria-hidden="true" />
                    <span>{tRadial("windDispersion")}</span>
                  </div>
                  <div className="ltr-num mt-0.5 text-sm font-semibold tabular-nums">
                    {observation?.weather.wind_speed_kmh ?? tCommon("notAvailable")} km/h
                  </div>
                  {observation?.atmospheric_boundary?.boundary_layer_height_m != null && (
                    <div className="ltr-num mt-0.5 text-[10px] text-[var(--text-secondary)] tabular-nums">
                      {tRadial("blhLabel", {
                        meters: Math.round(observation.atmospheric_boundary.boundary_layer_height_m),
                      })}
                    </div>
                  )}
                </div>
              </div>

              {observation && (
                <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px] text-[var(--text-secondary)] min-w-0">
                  <span className="truncate font-medium text-[var(--text-primary)] max-w-full">
                    {observation.station_name || observation.location_label}
                  </span>
                  <div className="flex flex-wrap items-center gap-2 min-w-0">
                    <span className="ltr-num flex items-center gap-1 tabular-nums">
                      <Clock className="h-3 w-3" aria-hidden="true" />
                      <span>{formatRelativeMinutes(observation.observed_at, preferences.language)}</span>
                    </span>
                    <DataLineagePopover
                      metricLabel={standardLabel}
                      value={aqi}
                      unit="AQI"
                      kindLabel={tEnums(kindKey)}
                      providerLabel={observation.provider_label}
                      locationOrStation={observation.station_name || observation.location_label}
                      observedAt={observation.observed_at}
                      fetchedAt={observation.fetched_at}
                      averagingWindow={
                        block.averaging_window_basis ||
                        (isEpa ? "1h current (US EPA 2024)" : "24h trailing mean (CPCB NAQI)")
                      }
                      methodLabel={block.methodology}
                    />
                  </div>
                </div>
              )}
            </>
          ) : (
            <div className="rounded-[8px] border border-[var(--border)] bg-[var(--bg-subtle)] p-3 text-xs text-[var(--text-secondary)]">
              <div className="font-semibold text-[var(--text-primary)]">{tRadial("notComputed")}</div>
              <p className="mt-1 leading-relaxed">
                {block?.reason || tRadial("insufficientCoverage")}
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
