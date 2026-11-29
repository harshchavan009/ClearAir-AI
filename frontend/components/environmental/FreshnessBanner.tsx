"use client";

import React, { useEffect, useState } from "react";
import { AlertCircle, Clock, Database, RefreshCw, ShieldAlert } from "lucide-react";
import { useTranslations } from "next-intl";
import { useApp } from "@/components/providers";
import { Badge, Button } from "@/components/ui/primitives";
import { formatLocalTime, formatRelativeMinutes } from "@/lib/utils";
import type { EnvironmentalObservation } from "@/lib/types";

export function FreshnessBanner({
  observation,
  onRefresh,
  loading,
}: {
  observation: EnvironmentalObservation | null | undefined;
  onRefresh: () => void;
  loading: boolean;
}) {
  const { preferences, localDigits, setDemoMode } = useApp();
  const tCommon = useTranslations("common");
  const tEnums = useTranslations("enums");
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const nextRefreshLabel = (() => {
    const fetchedMs = observation?.fetched_at ? new Date(observation.fetched_at).getTime() : nowMs;
    const remSec = Math.max(0, Math.round((fetchedMs + 300000 - nowMs) / 1000));
    const mm = String(Math.floor(remSec / 60)).padStart(2, "0");
    const ss = String(remSec % 60).padStart(2, "0");
    return `${mm}:${ss}`;
  })();

  const isDemo = Boolean(preferences.demo_mode_enabled || observation?.is_demo);
  const isStale = Boolean(observation?.freshness?.is_stale);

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

  return (
    <div className="space-y-2">
      {isDemo && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-3 rounded-[10px] border border-[var(--warning)]/40 bg-[var(--aqi-moderate-bg)] px-4 py-2 text-xs text-[var(--text-primary)] shadow-[var(--shadow-base)]"
        >
          <div className="flex items-center gap-2 font-medium">
            <AlertCircle className="h-4 w-4 shrink-0 text-[var(--warning)]" aria-hidden="true" />
            <span>{tCommon("demoBanner")}</span>
          </div>
          <Button
            size="sm"
            variant="outline"
            onClick={() => setDemoMode(false)}
            className="h-8 text-xs font-semibold"
          >
            {tCommon("switchToLive")}
          </Button>
        </div>
      )}

      {isStale && observation && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-3 rounded-[10px] border border-[var(--warning)]/40 bg-[var(--aqi-moderate-bg)] px-4 py-2 text-xs text-[var(--text-primary)] shadow-[var(--shadow-base)]"
        >
          <div className="flex items-center gap-2 font-medium">
            <ShieldAlert className="h-4 w-4 shrink-0 text-[var(--warning)]" aria-hidden="true" />
            <span>The latest air-quality reading may be outdated. Refresh the information before making outdoor activity decisions.</span>
          </div>
          <Button size="sm" variant="outline" loading={loading} onClick={onRefresh} className="h-7 text-xs">
            {tCommon("refreshData")}
          </Button>
        </div>
      )}

      {observation && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-[10px] border border-[var(--border)] bg-[var(--bg-raised)] px-3.5 py-2 text-xs shadow-[var(--shadow-base)]">
          <div className="flex flex-wrap items-center gap-2 min-w-0">
            <Badge variant={observation.is_demo ? "warning" : "accent"}>
              <Database className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{tEnums(kindKey)}</span>
            </Badge>
            <span className="truncate font-medium text-[var(--text-primary)]">{observation.provider_label}</span>
            <span className="hidden sm:inline text-[var(--text-secondary)]">({observation.license_name})</span>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="ltr-num flex items-center gap-1.5 text-[var(--text-secondary)] tabular-nums">
              <Clock className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{formatRelativeMinutes(observation.observed_at, preferences.language)}</span>
              <span className="hidden sm:inline">
                ({formatLocalTime(observation.observed_at, preferences.language, localDigits)})
              </span>
              <span className="hidden md:inline text-[11px] text-[var(--text-secondary)]">
                · {tCommon("nextRefreshIn", { countdown: nextRefreshLabel })}
              </span>
            </div>

            {isStale && (
              <Badge variant="danger">
                <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{observation.freshness?.age_minutes ?? ""}m</span>
              </Badge>
            )}

            <button
              type="button"
              onClick={onRefresh}
              disabled={loading}
              aria-label={tCommon("refreshData")}
              className="inline-flex h-7 items-center gap-1.5 rounded-[6px] border border-[var(--border)] bg-[var(--bg-surface)] px-2.5 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] disabled:opacity-50"
            >
              <RefreshCw className={`h-3 w-3 ${loading ? "animate-spin" : ""}`} aria-hidden="true" />
              <span>{tCommon("refreshData")}</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
