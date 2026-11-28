"use client";

import React from "react";
import { BandShadedTrendChart } from "@/components/charts/BandShadedTrendChart";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { EnvironmentalObservation, SeriesPoint } from "@/lib/types";

export function HourlyPollutantTrendChart(props: {
  data: SeriesPoint[];
  loading: boolean;
  title: string;
  emptyMessage: string;
}) {
  return <BandShadedTrendChart {...props} />;
}

export function PollutantComparisonChart({
  observation,
}: {
  observation: EnvironmentalObservation | null | undefined;
}) {
  if (!observation) return null;

  const rows = [
    { name: "PM2.5", measured: observation.pollutants.pm25?.value ?? 0, who: 15 },
    { name: "PM10", measured: observation.pollutants.pm10?.value ?? 0, who: 45 },
    { name: "NO2", measured: observation.pollutants.no2?.value ?? 0, who: 25 },
    { name: "O3", measured: observation.pollutants.o3?.value ?? 0, who: 100 },
    { name: "SO2", measured: observation.pollutants.so2?.value ?? 0, who: 40 },
  ];

  return (
    <div className="h-[240px] w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={rows} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--border-neutral)" vertical={false} />
          <XAxis dataKey="name" tick={{ fontSize: 11, fill: "var(--text-secondary)" }} />
          <YAxis tick={{ fontSize: 11, fill: "var(--text-secondary)" }} />
          <Tooltip
            contentStyle={{
              backgroundColor: "var(--surface-overlay)",
              borderColor: "var(--border-strong)",
              borderRadius: "10px",
              fontSize: "12px",
              color: "var(--text-primary)",
            }}
          />
          <Legend wrapperStyle={{ fontSize: "12px" }} />
          <Bar dataKey="measured" name="Current (µg/m³)" fill="var(--chart-pm25)" radius={[4, 4, 0, 0]} />
          <Bar dataKey="who" name="WHO 2021 Guideline (µg/m³)" fill="var(--chart-no2)" radius={[4, 4, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
