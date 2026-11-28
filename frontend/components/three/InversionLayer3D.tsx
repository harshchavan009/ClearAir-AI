"use client";

import React, { useState } from "react";
import dynamic from "next/dynamic";
import { Sun, Sunrise, Sunset } from "lucide-react";
import { useTranslations } from "next-intl";
import { WebGLSceneWrapper } from "@/components/three/WebGLSceneWrapper";

const InversionLayerCanvas = dynamic(
  () => import("@/components/three/InversionLayerCanvas"),
  {
    ssr: false,
    loading: () => <div className="h-full w-full animate-pulse bg-[var(--bg-subtle)]" />,
  }
);

export function InversionLayer3D() {
  const tScenes = useTranslations("scenes");
  const [hourOfDay, setHourOfDay] = useState(7);

  const phaseLabel =
    hourOfDay < 10
      ? tScenes("inversionMorning")
      : hourOfDay <= 17
        ? tScenes("inversionAfternoon")
        : tScenes("inversionNight");

  const solarHeight =
    hourOfDay >= 6 && hourOfDay <= 20
      ? 28 + Math.max(0, Math.sin(((hourOfDay - 6) / 14) * Math.PI)) * 56
      : 26;

  return (
    <div className="space-y-3">
      <WebGLSceneWrapper
        title={tScenes("inversionTitle")}
        caption={`${String(hourOfDay).padStart(2, "0")}:00`}
        textEquivalent={`${String(hourOfDay).padStart(2, "0")}:00 · ${phaseLabel}`}
        legendItems={[
          { color: "#B7791F", label: tScenes("warmCap") },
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
              {String(hourOfDay).padStart(2, "0")}:00
            </text>
          </svg>
        }
        renderScene={({ paused, isDark }) => (
          <InversionLayerCanvas hourOfDay={hourOfDay} isDark={isDark} paused={paused} />
        )}
      />

      <div className="rounded-[12px] border border-[var(--border)] bg-[var(--bg-surface)] p-3.5 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <label htmlFor="inversion-hour-slider" className="font-semibold text-[var(--text-primary)]">
            {tScenes("scrubHour")}: <span className="ltr-num font-mono">{String(hourOfDay).padStart(2, "0")}:00</span>
          </label>
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setHourOfDay(6)}
              className={`inline-flex items-center gap-1 rounded-[6px] border px-2 py-1 text-[11px] font-medium ${
                hourOfDay === 6
                  ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]"
                  : "border-[var(--border)] text-[var(--text-secondary)]"
              }`}
            >
              <Sunrise className="h-3 w-3" aria-hidden="true" />
              <span>{tScenes("trapPreset")}</span>
            </button>
            <button
              type="button"
              onClick={() => setHourOfDay(14)}
              className={`inline-flex items-center gap-1 rounded-[6px] border px-2 py-1 text-[11px] font-medium ${
                hourOfDay === 14
                  ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]"
                  : "border-[var(--border)] text-[var(--text-secondary)]"
              }`}
            >
              <Sun className="h-3 w-3" aria-hidden="true" />
              <span>{tScenes("mixingPreset")}</span>
            </button>
            <button
              type="button"
              onClick={() => setHourOfDay(22)}
              className={`inline-flex items-center gap-1 rounded-[6px] border px-2 py-1 text-[11px] font-medium ${
                hourOfDay === 22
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
          value={hourOfDay}
          onChange={(e) => setHourOfDay(Number(e.target.value))}
          className="w-full accent-[var(--accent)]"
        />
        <p className="text-xs text-[var(--text-secondary)]">{phaseLabel}</p>
      </div>
    </div>
  );
}
