"use client";

import React, { useEffect, useState } from "react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Download } from "lucide-react";
import { useTranslations } from "next-intl";
import { ImpactMode3D } from "@/components/three/ImpactMode3D";
import { Badge, Button, Card } from "@/components/ui/primitives";
import { apiFetch, getStoredToken } from "@/lib/api";
import { formatRawEnumLabel } from "@/lib/labels";

interface ImpactSummary {
  environmental_impact: {
    total_co2e_avoided_kg: number;
    weekly_co2e_avoided_kg: number;
    monthly_co2e_avoided_kg: number;
    total_sustainable_trips: number;
  };
  exposure_management: {
    total_completed_actions: number;
    weekly_completed_actions: number;
  };
  concept_boundaries: {
    environmental_impact: string;
    exposure_management: string;
    ambient_air_quality: string;
  };
  daily_series: Array<{ date: string; co2e_avoided_kg: number; exposure_actions: number }>;
  records: Array<{
    id: string;
    concept_domain: string;
    action_type: string;
    description: string;
    selected_alternative?: string | null;
    co2e_avoided_kg: number;
    calculation_method: string;
    emission_factor_source: string | null;
    is_demo: boolean;
    recorded_at: string;
  }>;
}

export default function ImpactTrackerPage() {
  const tImp = useTranslations("impact");
  const tLand = useTranslations("landing");
  const tCommon = useTranslations("common");
  const tEnums = useTranslations("enums");
  const [summary, setSummary] = useState<ImpactSummary | null>(null);
  const [downloading, setDownloading] = useState(false);

  useEffect(() => {
    let active = true;
    apiFetch<ImpactSummary>("/api/impact/summary")
      .then((res) => {
        if (active) setSummary(res);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const handleExportCsv = async () => {
    setDownloading(true);
    try {
      const token = getStoredToken();
      const resp = await fetch("/api/impact/export", {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
        credentials: "include",
      });
      const blob = await resp.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "clearair-impact-report.csv";
      a.click();
      URL.revokeObjectURL(url);
    } finally {
      setDownloading(false);
    }
  };

  const handleExportAllRecords = async () => {
    setDownloading(true);
    try {
      const token = getStoredToken();
      const resp = await fetch("/api/export/records", {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
        credentials: "include",
      });
      const blob = await resp.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "clearair-all-records.csv";
      a.click();
      URL.revokeObjectURL(url);
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">{tImp("title")}</h1>
          <p className="text-sm text-[var(--text-secondary)]">{tImp("subtitle")}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={handleExportCsv} loading={downloading}>
            <Download className="h-4 w-4" aria-hidden="true" />
            <span>{tImp("exportImpact")}</span>
          </Button>
          <Button variant="primary" onClick={handleExportAllRecords} loading={downloading}>
            <Download className="h-4 w-4" aria-hidden="true" />
            <span>{tImp("exportAll")}</span>
          </Button>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-3 text-xs">
        <Card elevation="subtle" className="p-4 space-y-1">
          <div className="font-semibold text-[var(--text-primary)]">{tLand("ledger1Title")}</div>
          <p className="text-[var(--text-secondary)]">{tLand("ledger1Desc")}</p>
        </Card>
        <Card elevation="base" className="p-4 space-y-1">
          <div className="font-semibold text-[var(--accent)]">{tLand("ledger2Title")}</div>
          <p className="text-[var(--text-secondary)]">{tLand("ledger2Desc")}</p>
        </Card>
        <Card elevation="raised" className="p-4 space-y-1">
          <div className="font-semibold text-[var(--accent)]">{tLand("ledger3Title")}</div>
          <p className="text-[var(--text-secondary)]">{tLand("ledger3Desc")}</p>
        </Card>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4 text-xs tabular-nums">
        <Card elevation="raised" className="p-4">
          <div className="text-[var(--text-secondary)]">7D CO₂e</div>
          <div className="ltr-num mt-1 text-2xl font-semibold font-mono text-[var(--accent)]">
            {summary?.environmental_impact?.weekly_co2e_avoided_kg ?? 0} kg
          </div>
        </Card>
        <Card elevation="base" className="p-4">
          <div className="text-[var(--text-secondary)]">30D CO₂e</div>
          <div className="ltr-num mt-1 text-2xl font-semibold font-mono text-[var(--accent)]">
            {summary?.environmental_impact?.monthly_co2e_avoided_kg ?? 0} kg
          </div>
        </Card>
        <Card elevation="base" className="p-4">
          <div className="text-[var(--text-secondary)]">{tImp("sustainableTripsLabel")}</div>
          <div className="ltr-num mt-1 text-2xl font-semibold font-mono">
            {summary?.environmental_impact?.total_sustainable_trips ?? 0}
          </div>
        </Card>
        <Card elevation="base" className="p-4">
          <div className="text-[var(--text-secondary)]">{tImp("actionsCompletedLabel")}</div>
          <div className="ltr-num mt-1 text-2xl font-semibold font-mono text-[var(--accent)]">
            {summary?.exposure_management?.total_completed_actions ?? 0}
          </div>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-12 items-start">
        <Card elevation="raised" className="p-5 lg:col-span-6 space-y-3">
          <h2 className="text-sm font-semibold">{tImp("trendHeading")}</h2>
          {summary?.daily_series && summary.daily_series.length > 0 ? (
            <div className="h-[245px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={summary.daily_series}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                  <XAxis dataKey="date" tick={{ fontSize: 11, fill: "var(--text-secondary)" }} />
                  <YAxis tick={{ fontSize: 11, fill: "var(--text-secondary)" }} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "var(--bg-overlay)",
                      borderColor: "var(--border-strong)",
                      borderRadius: "10px",
                      fontSize: "12px",
                    }}
                  />
                  <Bar dataKey="co2e_avoided_kg" name="CO₂e kg" fill="var(--chart-pm25)" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="exposure_actions" name={tEnums("completed")} fill="var(--chart-pm10)" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="rounded-[10px] border border-dashed border-[var(--border-strong)] p-6 text-center text-xs text-[var(--text-secondary)] space-y-2">
              <div className="font-medium text-[var(--text-primary)]">{tImp("emptyTrendTitle")}</div>
              <p>{tImp("emptyTrendDesc")}</p>
            </div>
          )}
        </Card>

        <div className="lg:col-span-6">
          <ImpactMode3D records={summary?.records || []} />
        </div>
      </div>

      <Card elevation="base" className="p-5 space-y-3">
        <h2 className="text-sm font-semibold">
          {tImp("recordsHeading")} ({summary?.records?.length || 0})
        </h2>
        {(!summary?.records || summary.records.length === 0) ? (
          <div className="rounded-[10px] border border-dashed border-[var(--border-strong)] p-5 text-xs text-[var(--text-secondary)] space-y-1">
            <div className="font-medium text-[var(--text-primary)]">{tImp("emptyRecordsTitle")}</div>
            <p>{tImp("emptyRecordsDesc")}</p>
          </div>
        ) : (
          <div className="space-y-2 text-xs">
            {summary.records.map((r) => (
              <div key={r.id} className="rounded-[8px] border border-[var(--border)] bg-[var(--bg-subtle)]/40 p-3 space-y-1">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-semibold text-[var(--text-primary)]">{r.description}</span>
                  <div className="flex items-center gap-2">
                    <Badge variant={r.concept_domain === "environmental_impact" ? "accent" : "neutral"}>
                      {formatRawEnumLabel(r.concept_domain)}
                    </Badge>
                    {r.is_demo && <Badge variant="warning">{tEnums("demo_fixture")}</Badge>}
                  </div>
                </div>
                <div className="text-[var(--text-secondary)]">
                  {r.calculation_method} {r.emission_factor_source ? `· ${r.emission_factor_source}` : ""}
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
