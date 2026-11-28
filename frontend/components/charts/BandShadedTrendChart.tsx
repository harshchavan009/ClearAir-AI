"use client";

import React, { useMemo, useState } from "react";
import {
  Area,
  CartesianGrid,
  ComposedChart,
  Line,
  ReferenceArea,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Sparkles, Table as TableIcon, TrendingUp } from "lucide-react";
import { useTranslations } from "next-intl";
import { Badge, SkeletonBlock } from "@/components/ui/primitives";
import { useApp } from "@/components/providers";
import { formatShortHour } from "@/lib/utils";
import type { SeriesPoint } from "@/lib/types";

interface ChartRow {
  idx: number;
  timeLabel: string;
  pm25: number | null;
  pm10: number | null;
  no2: number | null;
  wind: number | null;
  cpcb: number | null;
}

function CustomTooltip({
  active,
  payload,
  windLabel,
  naText,
}: {
  active?: boolean;
  payload?: Array<{ payload: ChartRow }>;
  windLabel: string;
  naText: string;
}) {
  if (!active || !payload || payload.length === 0) return null;
  const row = payload[0].payload;
  return (
    <div className="rounded-[10px] border border-[var(--border-strong)] bg-[var(--bg-overlay)] p-3 text-xs shadow-[var(--shadow-overlay)]">
      <div className="ltr-num font-mono font-semibold text-[var(--text-primary)]">{row.timeLabel}</div>
      <div className="mt-1.5 space-y-1 tabular-nums">
        <div className="flex justify-between gap-4">
          <span className="text-[var(--text-secondary)]">PM2.5</span>
          <span className="ltr-num font-mono font-semibold text-[var(--text-primary)]">{row.pm25 ?? naText} µg/m³</span>
        </div>
        <div className="flex justify-between gap-4">
          <span className="text-[var(--text-secondary)]">PM10</span>
          <span className="ltr-num font-mono font-semibold text-[var(--text-primary)]">{row.pm10 ?? naText} µg/m³</span>
        </div>
        <div className="flex justify-between gap-4">
          <span className="text-[var(--text-secondary)]">NO₂</span>
          <span className="ltr-num font-mono font-semibold text-[var(--text-primary)]">{row.no2 ?? naText} µg/m³</span>
        </div>
        <div className="flex justify-between gap-4 border-t border-[var(--border)] pt-1">
          <span className="text-[var(--text-secondary)]">{windLabel}</span>
          <span className="ltr-num font-mono text-[var(--text-primary)]">
            {row.wind ?? naText} km/h | CPCB {row.cpcb ?? naText}
          </span>
        </div>
      </div>
    </div>
  );
}

export function BandShadedTrendChart({
  data,
  loading,
  title,
  emptyMessage,
}: {
  data: SeriesPoint[];
  loading: boolean;
  title: string;
  emptyMessage: string;
}) {
  const { preferences, localDigits } = useApp();
  const tCharts = useTranslations("charts");
  const tCommon = useTranslations("common");
  const tBands = useTranslations("aqiBands");
  const [showTable, setShowTable] = useState(false);

  const validPoints = useMemo(
    () => (data || []).filter((p) => p.pm25_ugm3 !== null || p.pm10_ugm3 !== null),
    [data]
  );

  const sliced: ChartRow[] = useMemo(
    () =>
      validPoints.slice(-24).map((p, idx) => ({
        idx,
        timeLabel: formatShortHour(p.timestamp, preferences.language, localDigits),
        pm25: p.pm25_ugm3,
        pm10: p.pm10_ugm3,
        no2: p.no2_ugm3,
        wind: p.wind_speed_kmh,
        cpcb: p.cpcb_indicative_aqi,
      })),
    [validPoints, preferences.language, localDigits]
  );

  const insights = useMemo(() => {
    const withPm = sliced.filter((r) => typeof r.pm25 === "number") as Array<ChartRow & { pm25: number }>;
    if (withPm.length === 0) return null;
    const peak = withPm.reduce((a, b) => (b.pm25 > a.pm25 ? b : a));
    const best = withPm.reduce((a, b) => (b.pm25 < a.pm25 ? b : a));
    const yMax = Math.max(80, Math.ceil(Math.max(...withPm.map((r) => Math.max(r.pm25, r.pm10 ?? 0))) * 1.15));
    return { peak, best, yMax };
  }, [sliced]);

  if (loading) {
    return <SkeletonBlock className="h-[290px] w-full" />;
  }

  if (sliced.length === 0) {
    return (
      <div className="flex h-[260px] items-center justify-center rounded-[10px] border border-dashed border-[var(--border-strong)] bg-[var(--bg-subtle)] p-6 text-center text-sm text-[var(--text-secondary)]">
        {emptyMessage}
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="text-sm font-semibold text-[var(--text-primary)]">{title}</h3>
          {insights && (
            <div className="flex flex-wrap items-center gap-1.5">
              <Badge variant="accent">
                <Sparkles className="h-3 w-3" aria-hidden="true" />
                <span className="ltr-num">{tCharts("lowestLabel")}: {insights.best.timeLabel} ({insights.best.pm25} µg/m³)</span>
              </Badge>
              <Badge variant="warning">
                <span className="ltr-num">{tCharts("peakLabel")}: {insights.peak.timeLabel} ({insights.peak.pm25} µg/m³)</span>
              </Badge>
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={() => setShowTable((s) => !s)}
          className="inline-flex items-center gap-1.5 rounded-[6px] border border-[var(--border)] bg-[var(--bg-surface)] px-2.5 py-1 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
        >
          {showTable ? <TrendingUp className="h-3.5 w-3.5" aria-hidden="true" /> : <TableIcon className="h-3.5 w-3.5" aria-hidden="true" />}
          <span>{showTable ? tCharts("viewChart") : tCharts("viewTable")}</span>
        </button>
      </div>

      {showTable ? (
        <div className="max-h-[260px] overflow-auto rounded-[10px] border border-[var(--border)]">
          <table className="w-full text-start text-xs tabular-nums">
            <thead className="sticky top-0 bg-[var(--bg-subtle)] text-[var(--text-secondary)]">
              <tr>
                <th className="p-2.5">{tCharts("timeCol")}</th>
                <th className="p-2.5">PM2.5 (µg/m³)</th>
                <th className="p-2.5">PM10 (µg/m³)</th>
                <th className="p-2.5">NO₂ (µg/m³)</th>
                <th className="p-2.5">km/h</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border)] bg-[var(--bg-surface)]">
              {sliced.map((row) => (
                <tr key={row.idx}>
                  <td className="ltr-num p-2.5 font-mono">{row.timeLabel}</td>
                  <td className="ltr-num p-2.5 font-mono font-semibold">{row.pm25 ?? tCommon("notAvailable")}</td>
                  <td className="ltr-num p-2.5 font-mono">{row.pm10 ?? tCommon("notAvailable")}</td>
                  <td className="ltr-num p-2.5 font-mono">{row.no2 ?? tCommon("notAvailable")}</td>
                  <td className="ltr-num p-2.5 font-mono">{row.wind ?? tCommon("notAvailable")}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="space-y-2">
          <div className="h-[260px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={sliced} margin={{ top: 18, right: 14, left: -12, bottom: 0 }}>
                <defs>
                  <linearGradient id="pm25BandGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="var(--chart-pm25)" stopOpacity={0.22} />
                    <stop offset="100%" stopColor="var(--chart-pm25)" stopOpacity={0.02} />
                  </linearGradient>
                </defs>

                <ReferenceArea y1={0} y2={30} fill="var(--aqi-good)" fillOpacity={0.055} ifOverflow="extendDomain" />
                <ReferenceArea y1={30} y2={60} fill="var(--aqi-moderate)" fillOpacity={0.06} ifOverflow="extendDomain" />
                {insights && insights.yMax > 60 && (
                  <ReferenceArea y1={60} y2={insights.yMax} fill="var(--aqi-very-poor)" fillOpacity={0.055} ifOverflow="extendDomain" />
                )}

                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                <XAxis
                  dataKey="timeLabel"
                  tick={{ fontSize: 11, fill: "var(--text-secondary)" }}
                  tickLine={false}
                  axisLine={{ stroke: "var(--border)" }}
                  minTickGap={22}
                />
                <YAxis
                  domain={[0, insights?.yMax || "auto"]}
                  tick={{ fontSize: 11, fill: "var(--text-secondary)" }}
                  tickLine={false}
                  axisLine={false}
                />
                <Tooltip
                  cursor={{ stroke: "var(--border-strong)", strokeDasharray: "4 4" }}
                  content={<CustomTooltip windLabel={tCharts("windScale")} naText={tCommon("notAvailable")} />}
                />

                <ReferenceLine
                  y={15}
                  stroke="var(--chart-no2)"
                  strokeDasharray="4 4"
                  label={{ value: `${tCharts("whoBenchmark")} (15)`, position: "insideBottomRight", fill: "var(--text-secondary)", fontSize: 10 }}
                />

                {insights && (
                  <ReferenceLine
                    x={insights.best.timeLabel}
                    stroke="var(--chart-pm25)"
                    strokeDasharray="2 3"
                    label={{ value: tCharts("lowestLabel"), position: "top", fill: "var(--chart-pm25)", fontSize: 10 }}
                  />
                )}

                <Area
                  type="monotone"
                  dataKey="pm25"
                  name="PM2.5"
                  stroke="var(--chart-pm25)"
                  strokeWidth={2.2}
                  fill="url(#pm25BandGrad)"
                  dot={false}
                  activeDot={{ r: 4.5, strokeWidth: 2, fill: "var(--bg-surface)", stroke: "var(--chart-pm25)" }}
                />
                <Line
                  type="monotone"
                  dataKey="pm10"
                  name="PM10"
                  stroke="var(--chart-pm10)"
                  strokeWidth={1.7}
                  strokeDasharray="4 2"
                  dot={false}
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
          <div className="flex flex-wrap items-center gap-4 text-[11px] text-[var(--text-secondary)]">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-[2px]" style={{ backgroundColor: "var(--chart-pm25)" }} />
              <span>PM2.5</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-0.5 w-3.5" style={{ backgroundColor: "var(--chart-pm10)" }} />
              <span>PM10</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-[2px]" style={{ backgroundColor: "var(--aqi-good)", opacity: 0.35 }} />
              <span className="ltr-num">0–30 {tBands("good")} · 30–60 {tBands("moderate")} · 60+ {tBands("poor")} (µg/m³)</span>
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
