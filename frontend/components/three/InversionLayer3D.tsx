"use client";

import React, { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { Radio, Sun, Sunrise, Sunset } from "lucide-react";
import { useTranslations } from "next-intl";
import { WebGLSceneWrapper } from "@/components/three/WebGLSceneWrapper";
import { Badge } from "@/components/ui/primitives";

const InversionLayerCanvas = dynamic(
  () => import("@/components/three/InversionLayerCanvas"),
  {
    ssr: false,
    loading: () => <div className="h-full w-full animate-pulse bg-[var(--bg-subtle)]" />,
  }
);

export interface LiveBoundaryTelemetry {
  boundary_layer_height_m: number | null;
  temperature_2m_c: number | null;
  temperature_850hpa_c: number | null;
  inversion_delta_c: number | null;
  inversion_risk: string;
  dust_ugm3: number | null;
  aerosol_optical_depth: number | null;
  uv_index: number | null;
}

export function InversionLayer3D({ liveBoundary }: { liveBoundary?: LiveBoundaryTelemetry | null }) {
  const tScenes = useTranslations("scenes");
  const hasLiveBlh = typeof liveBoundary?.boundary_layer_height_m === "number";
  const [useLiveTelemetry, setUseLiveTelemetry] = useState(true);
  const [hourOfDay, setHourOfDay] = useState(12);

  useEffect(() => {
    Promise.resolve().then(() => {
      setHourOfDay(new Date().getHours());
    });
  }, []);

  const isLiveActive = hasLiveBlh && useLiveTelemetry;
  const liveBlhMeters = liveBoundary?.boundary_layer_height_m ?? null;

  // Map real BLH (0-1800m) onto 3D cap ceiling (1.0 to 3.3 units) when live mode active
  const ceilingOverrideY =
    isLiveActive && liveBlhMeters !== null
      ? Math.min(3.35, Math.max(0.95, 0.95 + (liveBlhMeters / 1600) * 2.4))
      : null;

  // Only show a thermal inversion trap cap when actual telemetry indicates an inversion (delta >= -2 C or shallow BLH <= 280 m)
  // or when scrubbing an illustrative early-morning / late-night hour.
  const hasInversion = isLiveActive
    ? Boolean(
        (liveBoundary?.inversion_risk && liveBoundary.inversion_risk !== "low") ||
          (liveBlhMeters !== null && liveBlhMeters <= 280)
      )
    : hourOfDay < 9 || hourOfDay >= 20;

  const phaseLabel = isLiveActive
    ? `${tScenes("liveBoundaryActive", { meters: Math.round(liveBlhMeters || 0) })} · ${
        hasInversion ? "Thermal inversion trap detected" : "Convective dispersion active (no inversion trap)"
      }`
    : hourOfDay < 10
      ? `${tScenes("inversionMorning")} (Illustrative hour model)`
      : hourOfDay <= 17
        ? `${tScenes("inversionAfternoon")} (Illustrative hour model)`
        : `${tScenes("inversionNight")} (Illustrative hour model)`;

  const solarHeight = isLiveActive && liveBlhMeters !== null
    ? 22 + Math.min(72, (liveBlhMeters / 1500) * 72)
    : hourOfDay >= 6 && hourOfDay <= 20
      ? 28 + Math.max(0, Math.sin(((hourOfDay - 6) / 14) * Math.PI)) * 56
      : 26;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <Badge variant={isLiveActive ? "accent" : "outline"}>
          <Radio className="h-3 w-3" aria-hidden="true" />
          <span>{isLiveActive ? tScenes("liveBoundaryBadge") : tScenes("illustrativeModelBadge")}</span>
        </Badge>
        {liveBoundary && (
          <div className="ltr-num flex flex-wrap gap-3 font-mono text-[11px] text-[var(--text-secondary)]">
            {liveBoundary.boundary_layer_height_m !== null && (
              <span>BLH {Math.round(liveBoundary.boundary_layer_height_m)} m</span>
            )}
            {liveBoundary.temperature_2m_c !== null && (
              <span>T2m {liveBoundary.temperature_2m_c}°C</span>
            )}
            {liveBoundary.temperature_850hpa_c !== null && (
              <span>850 hPa {liveBoundary.temperature_850hpa_c}°C</span>
            )}
            {liveBoundary.aerosol_optical_depth !== null && (
              <span>AOD {liveBoundary.aerosol_optical_depth}</span>
            )}
          </div>
        )}
      </div>

      <WebGLSceneWrapper
        title={tScenes("inversionTitle")}
        caption={isLiveActive ? tScenes("liveBoundaryBadge") : `${String(hourOfDay).padStart(2, "0")}:00`}
        textEquivalent={phaseLabel}
        legendItems={[
          ...(hasInversion ? [{ color: "#B7791F", label: tScenes("warmCap") }] : []),
          { color: "#B94740", label: tScenes("trappedPm") },
          { color: "#1F5F8B", label: tScenes("dispersedAir") },
        ]}
        heightClass="h-[320px]"
        fallbackSvg={
          <svg viewBox="0 0 380 150" className="h-full w-full" role="img" aria-label={tScenes("inversionTitle")}>
            <rect x="20" y="122" width="340" height="8" rx="3" fill="var(--border-strong)" />
            {[55, 110, 170, 225, 290].map((bx, i) => (
              <rect
                key={bx}
                x={bx}
                y={92 - (i % 3) * 14}
                width="32"
                height={30 + (i % 3) * 14}
                rx="2"
                fill="var(--accent)"
                opacity="0.35"
              />
            ))}
            <line
              x1="20"
              x2="360"
              y1={122 - solarHeight}
              y2={122 - solarHeight}
              stroke="#B7791F"
              strokeWidth="3"
              strokeDasharray="6 4"
            />
            <text x="26" y={115 - solarHeight} fontSize="11" fill="var(--text-primary)">
              {isLiveActive && liveBlhMeters !== null ? `${Math.round(liveBlhMeters)} m BLH` : `${String(hourOfDay).padStart(2, "0")}:00`}
            </text>
          </svg>
        }
        renderScene={({ paused, isDark }) => (
          <InversionLayerCanvas
            hourOfDay={hourOfDay}
            ceilingOverrideY={ceilingOverrideY}
            hasInversion={hasInversion}
            isDark={isDark}
            paused={paused}
          />
        )}
      />

      <div className="rounded-[12px] border border-[var(--border)] bg-[var(--bg-surface)] p-3.5 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <label htmlFor="inversion-hour-slider" className="font-semibold text-[var(--text-primary)]">
            {isLiveActive ? tScenes("liveBoundaryBadge") : tScenes("scrubHour")}:{" "}
            <span className="ltr-num font-mono">
              {isLiveActive && liveBlhMeters !== null
                ? `${Math.round(liveBlhMeters)} m`
                : `${String(hourOfDay).padStart(2, "0")}:00`}
            </span>
          </label>
          <div className="flex flex-wrap gap-1.5">
            {hasLiveBlh && (
              <button
                type="button"
                onClick={() => setUseLiveTelemetry(true)}
                className={`inline-flex items-center gap-1 rounded-[6px] border px-2 py-1 text-[11px] font-medium ${
                  isLiveActive
                    ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]"
                    : "border-[var(--border)] text-[var(--text-secondary)]"
                }`}
              >
                <Radio className="h-3 w-3" aria-hidden="true" />
                <span>{tScenes("liveNowPreset")}</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setUseLiveTelemetry(false);
                setHourOfDay(6);
              }}
              className={`inline-flex items-center gap-1 rounded-[6px] border px-2 py-1 text-[11px] font-medium ${
                !isLiveActive && hourOfDay === 6
                  ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]"
                  : "border-[var(--border)] text-[var(--text-secondary)]"
              }`}
            >
              <Sunrise className="h-3 w-3" aria-hidden="true" />
              <span>{tScenes("trapPreset")}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setUseLiveTelemetry(false);
                setHourOfDay(14);
              }}
              className={`inline-flex items-center gap-1 rounded-[6px] border px-2 py-1 text-[11px] font-medium ${
                !isLiveActive && hourOfDay === 14
                  ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]"
                  : "border-[var(--border)] text-[var(--text-secondary)]"
              }`}
            >
              <Sun className="h-3 w-3" aria-hidden="true" />
              <span>{tScenes("mixingPreset")}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setUseLiveTelemetry(false);
                setHourOfDay(22);
              }}
              className={`inline-flex items-center gap-1 rounded-[6px] border px-2 py-1 text-[11px] font-medium ${
                !isLiveActive && hourOfDay === 22
                  ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]"
                  : "border-[var(--border)] text-[var(--text-secondary)]"
              }`}
            >
              <Sunset className="h-3 w-3" aria-hidden="true" />
              <span>{tScenes("coolPreset")}</span>
            </button>
          </div>
        </div>
        <input
          id="inversion-hour-slider"
          type="range"
          min={0}
          max={23}
          step={1}
          value={hourOfDay}
          onChange={(e) => {
            setUseLiveTelemetry(false);
            setHourOfDay(Number(e.target.value));
          }}
          className="w-full accent-[var(--accent)]"
        />
        <p className="text-xs text-[var(--text-secondary)]">{phaseLabel}</p>
      </div>
    </div>
  );
}
