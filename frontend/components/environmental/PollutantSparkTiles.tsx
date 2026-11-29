"use client";

import React from "react";
import { Info } from "lucide-react";
import { useTranslations } from "next-intl";
import { Card } from "@/components/ui/primitives";
import { DataLineagePopover } from "@/components/environmental/DataLineagePopover";
import { formatProvenanceLabel } from "@/lib/labels";
import type { EnvironmentalObservation, SeriesPoint } from "@/lib/types";

interface PollutantMeta {
  key: keyof EnvironmentalObservation["pollutants"];
  historyKey: keyof SeriesPoint;
  label: string;
  unit: string;
  who24h: number | null;
  detail: string;
}

const POLLUTANT_DEFS: PollutantMeta[] = [
  {
    key: "pm25",
    historyKey: "pm25_ugm3",
    label: "PM2.5",
    unit: "µg/m³",
    who24h: 15,
    detail: "Fine inhalable particles <= 2.5 microns that reach deep alveoli.",
  },
  {
    key: "pm10",
    historyKey: "pm10_ugm3",
    label: "PM10",
    unit: "µg/m³",
    who24h: 45,
    detail: "Coarse dust and road particles <= 10 microns.",
  },
  {
    key: "no2",
    historyKey: "no2_ugm3",
    label: "NO₂",
    unit: "µg/m³",
    who24h: 25,
    detail: "Traffic and fossil-fuel combustion nitrogen dioxide.",
  },
  {
    key: "o3",
    historyKey: "o3_ugm3",
    label: "O₃",
    unit: "µg/m³",
    who24h: 100,
    detail: "Ground-level ozone formed by sunlight reacting with emissions.",
  },
  {
    key: "so2",
    historyKey: "so2_ugm3",
    label: "SO₂",
    unit: "µg/m³",
    who24h: 40,
    detail: "Sulfur dioxide primarily from industrial combustion.",
  },
  {
    key: "co",
    historyKey: "co_mgm3",
    label: "CO",
    unit: "mg/m³",
    who24h: 4,
    detail: "Carbon monoxide from incomplete vehicle or stove combustion.",
  },
];

function MiniSparkline({ values, color }: { values: number[]; color: string }) {
  if (values.length < 2) {
    return <div className="h-7 w-20 rounded-[4px] bg-[var(--surface-subtle)]" aria-hidden="true" />;
  }
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = Math.max(0.01, max - min);
  const pts = values
    .map((v, idx) => {
      const x = (idx / (values.length - 1)) * 78 + 1;
      const y = 25 - ((v - min) / span) * 20;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");

  return (
    <svg viewBox="0 0 80 28" className="h-7 w-20 shrink-0" aria-hidden="true">
      <polyline fill="none" stroke={color} strokeWidth="1.8" strokeLinejoin="round" strokeLinecap="round" points={pts} />
    </svg>
  );
}

export function PollutantSparkTiles({
  observation,
  history,
}: {
  observation: EnvironmentalObservation | null | undefined;
  history: SeriesPoint[];
}) {
  const tCommon = useTranslations("common");
  const tBands = useTranslations("aqiBands");
  if (!observation) return null;

  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-6">
      {POLLUTANT_DEFS.map((def) => {
        const val = observation.pollutants[def.key]?.value ?? null;
        const series = (history || [])
          .slice(-24)
          .map((pt) => pt[def.historyKey])
          .filter((v): v is number => typeof v === "number" && Number.isFinite(v));

        const exceedsWho = val !== null && def.who24h !== null && val > def.who24h;
        const sparkColor = exceedsWho ? "var(--alert)" : "var(--chart-pm25)";

        return (
          <Card key={def.key} elevation="base" className="min-w-0 overflow-hidden p-3.5 flex flex-col justify-between gap-2.5">
            <div className="flex items-start justify-between gap-2 min-w-0">
              <div className="min-w-0">
                <div className="flex items-center justify-between gap-1 text-xs font-semibold text-[var(--text-primary)]">
                  <div className="flex items-center gap-1">
                    <span>{def.label}</span>
                    <span title={def.detail} className="text-[var(--text-secondary)] cursor-help">
                      <Info className="h-3 w-3" aria-hidden="true" />
                    </span>
                  </div>
                  <DataLineagePopover
                    metricLabel={def.label}
                    value={val}
                    unit={def.unit}
                    kindLabel={formatProvenanceLabel(observation.data_kind, observation.is_demo)}
                    providerLabel={observation.provider_label}
                    locationOrStation={observation.station_name || observation.location_label}
                    observedAt={observation.observed_at}
                    fetchedAt={observation.fetched_at}
                    averagingWindow={observation.averaging_basis || "1h current"}
                    methodLabel={def.detail}
                  />
                </div>
                <div className="ltr-num mt-1 type-metric text-xl font-semibold tabular-nums text-[var(--text-primary)]">
                  {val !== null ? val : tCommon("notAvailable")}
                  <span className="ms-1 text-[11px] font-normal text-[var(--text-secondary)]">
                    {def.unit}
                  </span>
                </div>
              </div>
              <MiniSparkline values={series} color={sparkColor} />
            </div>

            <div className="flex items-center justify-between text-[11px] text-[var(--text-secondary)] border-t border-[var(--border)] pt-2">
              <span className="ltr-num">WHO: {def.who24h ?? tCommon("notAvailable")}</span>
              <span className={exceedsWho ? "font-semibold text-[var(--alert)]" : "font-medium text-[var(--accent)]"}>
                {val === null
                  ? tCommon("notAvailable")
                  : exceedsWho
                    ? `${(val / (def.who24h || 1)).toFixed(1)}x`
                    : tBands("good")}
              </span>
            </div>
          </Card>
        );
      })}
    </div>
  );
}
