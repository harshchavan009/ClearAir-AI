"use client";

import React, { useMemo, useState } from "react";
import dynamic from "next/dynamic";
import { useTranslations } from "next-intl";
import { useApp } from "@/components/providers";
import { WebGLSceneWrapper } from "@/components/three/WebGLSceneWrapper";
import { formatShortHour } from "@/lib/utils";
import type { ForecastRibbonBar } from "@/components/three/ForecastRibbonCanvas";
import type { SeriesPoint } from "@/lib/types";

const ForecastRibbonCanvas = dynamic(
  () => import("@/components/three/ForecastRibbonCanvas"),
  {
    ssr: false,
    loading: () => <div className="h-full w-full animate-pulse bg-[var(--bg-subtle)]" />,
  }
);

export function ForecastRibbon3D({ forecast }: { forecast: SeriesPoint[] }) {
  const { preferences, localDigits } = useApp();
  const tDash = useTranslations("dashboard");
  const [selectedIndex, setSelectedIndex] = useState(0);

  const bars: ForecastRibbonBar[] = useMemo(
    () =>
      (forecast || [])
        .filter((p) => p.pm25_ugm3 !== null)
        .slice(0, 24)
        .map((p) => ({
          label: formatShortHour(p.timestamp, preferences.language, localDigits),
          pm25: p.pm25_ugm3 ?? 0,
          pm10: p.pm10_ugm3 ?? p.pm25_ugm3 ?? 0,
          wind: p.wind_speed_kmh,
        })),
    [forecast, preferences.language, localDigits]
  );

  const safeIdx = Math.min(selectedIndex, Math.max(0, bars.length - 1));
  const activeBar = bars[safeIdx];

  if (bars.length === 0) return null;

  return (
    <div className="space-y-2.5">
      <WebGLSceneWrapper
        title={tDash("nextHoursForecast")}
        caption="PM2.5 & PM10 (µg/m³)"
        textEquivalent={`Max ${Math.max(...bars.map((b) => b.pm25))} µg/m³ PM2.5`}
        legendItems={[
          { color: "#1D784F", label: "PM2.5 <= 30" },
          { color: "#D89026", label: "30-60" },
          { color: "#C96A1B", label: "60-120" },
          { color: "#B94740", label: "> 120 ug/m3" },
        ]}
        heightClass="h-[250px]"
        fallbackSvg={
          <svg viewBox="0 0 360 110" className="h-full w-full" role="img" aria-label="24-hour forecast bars">
            {bars.map((b, i) => {
              const h = Math.min(82, Math.max(8, b.pm25 * 0.45));
              return (
                <rect
                  key={i}
                  x={12 + i * 14}
                  y={96 - h}
                  width="9"
                  height={h}
                  rx="2"
                  fill="var(--brand-teal)"
                />
              );
            })}
          </svg>
        }
        renderScene={({ paused, isDark }) => (
          <ForecastRibbonCanvas
            bars={bars}
            selectedIndex={safeIdx}
            onSelectIndex={setSelectedIndex}
            isDark={isDark}
            paused={paused}
          />
        )}
      />

      {activeBar && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-[8px] border border-[var(--border)] bg-[var(--bg-surface)] px-3.5 py-2 text-xs tabular-nums">
          <span className="ltr-num font-mono font-semibold text-[var(--text-primary)]">
            {activeBar.label}
          </span>
          <div className="flex flex-wrap items-center gap-4 text-[var(--text-secondary)]">
            <span className="ltr-num">
              {"PM2.5:"} <strong className="font-mono text-[var(--text-primary)]">{activeBar.pm25} {"µg/m³"}</strong>
            </span>
            <span className="ltr-num">
              {"PM10:"} <strong className="font-mono text-[var(--text-primary)]">{activeBar.pm10} {"µg/m³"}</strong>
            </span>
            <span className="ltr-num">
              <strong className="font-mono text-[var(--text-primary)]">{activeBar.wind ?? "--"} {"km/h"}</strong>
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
