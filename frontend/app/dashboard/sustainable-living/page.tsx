"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  Bookmark,
  CheckCircle2,
  Clock,
  Flame,
  History,
  Info,
  Leaf,
  Recycle,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  TrainFront,
  XCircle,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { useApp } from "@/components/providers";
import { VerifiedMediaFigure } from "@/components/environmental/VerifiedMediaFigure";
import { Badge, Button, Card, EmptyStatePanel, SkeletonBlock } from "@/components/ui/primitives";
import { apiFetch } from "@/lib/api";
import { formatLocalTime } from "@/lib/utils";

type SafetyStateKey =
  | "verified_elevated_pollution"
  | "within_threshold"
  | "measurement_unavailable"
  | "stale_measurement"
  | "insufficient_coverage"
  | "external_provider_unavailable";

type SustainableCategory = "all" | "transportation" | "household" | "waste" | "everyday_lifestyle";

interface AssessmentBlock {
  state: SafetyStateKey;
  outdoor_suitable: boolean;
  risk_tier: string;
  pm25_ugm3: number | null;
  aqi_value: number | null;
  aqi_category: string | null;
  aqi_standard: string;
  pollutant_count: number;
  headline: string;
  message: string;
  action_guidance: string;
}

interface SustainableItem {
  key: string;
  category: Exclude<SustainableCategory, "all">;
  recommended_action: string;
  explanation: string;
  environmental_relevance: string;
  expected_benefit: string;
  suitable_timing: string;
  estimated_cost: string;
  difficulty: string;
  alternative: string;
  source_or_assumptions: string;
}

interface SustainableSavedState {
  id: string;
  action_key: string;
  category: string;
  title: string;
  saved: boolean;
  status: "pending" | "completed" | "dismissed";
  source_or_assumptions: string;
  location_label: string | null;
  completed_at: string | null;
  updated_at: string | null;
}

interface SustainableApiResponse {
  assessment: AssessmentBlock;
  location_label: string;
  aqi_standard: string;
  cleanest_window: string;
  recommendations: SustainableItem[];
  methodology: {
    air_quality_gate: string;
    emissions_reference: string;
    personalization_inputs: string[];
  };
  saved_states: Record<string, SustainableSavedState>;
  history: SustainableSavedState[];
  is_authenticated: boolean;
}

const CATEGORY_OPTIONS: Array<{ key: SustainableCategory; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { key: "all", label: "All Categories", icon: Leaf },
  { key: "transportation", label: "Transportation", icon: TrainFront },
  { key: "household", label: "Household", icon: Flame },
  { key: "waste", label: "Waste", icon: Recycle },
  { key: "everyday_lifestyle", label: "Everyday Lifestyle", icon: Clock },
];

export default function SustainableLivingPage() {
  const { user, activeLocation, preferences, envBundle, envLoading, refreshEnvironment, localDigits, showToast } =
    useApp();
  const tSust = useTranslations("sustainable");
  const tCommon = useTranslations("common");
  const tEnums = useTranslations("enums");

  const [category, setCategory] = useState<SustainableCategory>("all");
  const [data, setData] = useState<SustainableApiResponse | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<{ message: string; retryItem?: SustainableItem; retryPayload?: Partial<SustainableSavedState> } | null>(null);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [lastActionSuccess, setLastActionSuccess] = useState<string | null>(null);

  const loadRecommendations = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const res = await apiFetch<SustainableApiResponse>("/api/recommendations/sustainable", {
        method: "POST",
        body: JSON.stringify({
          latitude: activeLocation.latitude,
          longitude: activeLocation.longitude,
          location_label: activeLocation.name,
          category: "all",
          demo_mode: preferences.demo_mode_enabled,
        }),
      });
      setData(res);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : "Unable to load sustainable recommendations right now.");
    } finally {
      setLoading(false);
    }
  }, [activeLocation.latitude, activeLocation.longitude, activeLocation.name, preferences.demo_mode_enabled]);

  useEffect(() => {
    let active = true;
    const fetchInitial = async () => {
      try {
        const res = await apiFetch<SustainableApiResponse>("/api/recommendations/sustainable", {
          method: "POST",
          body: JSON.stringify({
            latitude: activeLocation.latitude,
            longitude: activeLocation.longitude,
            location_label: activeLocation.name,
            category: "all",
            demo_mode: preferences.demo_mode_enabled,
          }),
        });
        if (active) {
          setData(res);
          setLoadError(null);
        }
      } catch (err) {
        if (active) {
          setLoadError(err instanceof Error ? err.message : "Unable to load sustainable recommendations right now.");
        }
      } finally {
        if (active) setLoading(false);
      }
    };
    void fetchInitial();
    return () => {
      active = false;
    };
  }, [activeLocation.latitude, activeLocation.longitude, activeLocation.name, preferences.demo_mode_enabled, user?.id]);

  // Synchronize live client envBundle safety gate strictly so missing/stale client state is never ignored.
  const effectiveAssessment: AssessmentBlock = useMemo(() => {
    const clientAvailable = envBundle?.available;
    const cur = envBundle?.current;
    const clientPm25 = cur?.pollutants?.pm25?.value ?? null;
    const clientPm10 = cur?.pollutants?.pm10?.value ?? null;
    const isStale = Boolean(cur?.freshness?.is_stale);

    if (envBundle && !clientAvailable) {
      return {
        state: "external_provider_unavailable",
        outdoor_suitable: false,
        risk_tier: "unavailable",
        pm25_ugm3: null,
        aqi_value: null,
        aqi_category: null,
        aqi_standard: preferences.aqi_standard,
        pollutant_count: 0,
        headline: "External air-quality providers unavailable",
        message: "Current air-quality information is unavailable. We cannot reliably assess outdoor conditions at this time.",
        action_guidance: "Retry telemetry fetch before making active outdoor travel decisions.",
      };
    }
    if (isStale) {
      return {
        state: "stale_measurement",
        outdoor_suitable: false,
        risk_tier: "unavailable",
        pm25_ugm3: clientPm25,
        aqi_value: data?.assessment.aqi_value ?? null,
        aqi_category: data?.assessment.aqi_category ?? null,
        aqi_standard: preferences.aqi_standard,
        pollutant_count: data?.assessment.pollutant_count ?? 0,
        headline: "Air-quality reading may be outdated",
        message: "The latest air-quality reading may be outdated. Refresh the information before making outdoor activity decisions.",
        action_guidance: "Use indoor and enclosed actions until refreshed data arrives.",
      };
    }
    if (envBundle && clientAvailable && cur && clientPm25 === null && clientPm10 === null && !data?.assessment?.aqi_value) {
      return {
        state: "measurement_unavailable",
        outdoor_suitable: false,
        risk_tier: "unavailable",
        pm25_ugm3: null,
        aqi_value: null,
        aqi_category: null,
        aqi_standard: preferences.aqi_standard,
        pollutant_count: 0,
        headline: "Air-quality measurement unavailable",
        message: "Current air-quality information is unavailable. We cannot reliably assess outdoor conditions at this time.",
        action_guidance: "Do not assume safe outdoor conditions without valid particulate measurements.",
      };
    }
    if (data?.assessment) return data.assessment;
    return {
      state: "measurement_unavailable",
      outdoor_suitable: false,
      risk_tier: "unavailable",
      pm25_ugm3: clientPm25,
      aqi_value: null,
      aqi_category: null,
      aqi_standard: preferences.aqi_standard,
      pollutant_count: 0,
      headline: "Air-quality assessment pending",
      message: "Current air-quality information is unavailable. We cannot reliably assess outdoor conditions at this time.",
      action_guidance: "Wait for telemetry or retry live fetch cleanly.",
    };
  }, [envBundle, data, preferences.aqi_standard]);

  const mutateAction = async (
    item: SustainableItem,
    patch: { saved?: boolean; status?: "pending" | "completed" | "dismissed" }
  ) => {
    setBusyKey(item.key);
    setActionError(null);
    setLastActionSuccess(null);
    try {
      const res = await apiFetch<{ state: SustainableSavedState; history: SustainableSavedState[] }>(
        "/api/recommendations/sustainable/action",
        {
          method: "POST",
          body: JSON.stringify({
            action_key: item.key,
            category: item.category,
            title: item.recommended_action,
            saved: patch.saved,
            status: patch.status,
            source_or_assumptions: item.source_or_assumptions,
            location_label: activeLocation.name,
            is_demo: preferences.demo_mode_enabled,
          }),
        }
      );
      // Update React state strictly AFTER backend HTTP 200 confirms persistence.
      setData((prev) =>
        prev
          ? {
              ...prev,
              saved_states: { ...prev.saved_states, [item.key]: res.state },
              history: res.history,
            }
          : prev
      );
      const statusLabel =
        patch.status === "completed"
          ? "Action completed and persisted"
          : patch.status === "dismissed"
            ? "Action dismissed"
            : patch.saved === false
              ? "Removed from saved list"
              : "Action saved";
      setLastActionSuccess(`${statusLabel}: ${item.recommended_action}`);
      showToast({ message: statusLabel });
    } catch (err) {
      const msg = !user
        ? "Sign in to save, complete, or persist sustainable lifestyle actions across sessions."
        : err instanceof Error
          ? err.message
          : "Could not save action update. Please retry.";
      setActionError({
        message: msg,
        retryItem: user ? item : undefined,
        retryPayload: user ? patch : undefined,
      });
    } finally {
      setBusyKey(null);
    }
  };

  const allItems = useMemo(() => data?.recommendations || [], [data?.recommendations]);
  const savedStates = useMemo(() => data?.saved_states || {}, [data?.saved_states]);
  const visibleItems = useMemo(
    () => (category === "all" ? allItems : allItems.filter((it) => it.category === category)),
    [allItems, category]
  );

  const progressStats = useMemo(() => {
    const vals = Object.values(savedStates);
    const completed = vals.filter((s) => s.status === "completed").length;
    const savedCount = vals.filter((s) => s.saved).length;
    const dismissed = vals.filter((s) => s.status === "dismissed").length;
    return {
      total: allItems.length,
      completed,
      savedCount,
      dismissed,
      pct: allItems.length > 0 ? Math.min(100, Math.round((completed / allItems.length) * 100)) : 0,
    };
  }, [allItems.length, savedStates]);

  const gateBadgeVariant =
    effectiveAssessment.state === "within_threshold"
      ? "good"
      : effectiveAssessment.state === "verified_elevated_pollution"
        ? "danger"
        : "warning";

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="type-kicker text-[var(--accent)]">{tSust("title")}</div>
          <h1 className="mt-0.5 text-2xl font-semibold tracking-tight">{tSust("title")}</h1>
          <p className="text-sm text-[var(--text-secondary)]">
            {tSust("subtitle")} · {activeLocation.name}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            size="sm"
            variant="outline"
            loading={envLoading || loading}
            onClick={async () => {
              await refreshEnvironment(true);
              await loadRecommendations();
            }}
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{tCommon("refreshData")}</span>
          </Button>
          <Link href="/dashboard/impact">
            <Button size="sm" variant="secondary">
              Impact Ledger
            </Button>
          </Link>
        </div>
      </div>

      {/* Explicit 6-State Air-Quality Safety Gate */}
      <Card
        elevation="raised"
        className={`p-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border ${
          effectiveAssessment.state === "within_threshold"
            ? "border-[var(--aqi-good)]/40 bg-[var(--aqi-good-bg)]/40"
            : effectiveAssessment.state === "verified_elevated_pollution"
              ? "border-[var(--alert)]/40 bg-[var(--aqi-very-poor-bg)]/50"
              : "border-[var(--warning)]/40 bg-[var(--aqi-moderate-bg)]/50"
        }`}
      >
        <div className="flex items-start gap-3">
          {effectiveAssessment.state === "within_threshold" ? (
            <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-[var(--aqi-good)]" aria-hidden="true" />
          ) : effectiveAssessment.state === "verified_elevated_pollution" ? (
            <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-[var(--alert)]" aria-hidden="true" />
          ) : (
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-[var(--warning)]" aria-hidden="true" />
          )}
          <div className="space-y-1 text-xs">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-semibold text-sm text-[var(--text-primary)]">{effectiveAssessment.headline}</span>
              <Badge variant={gateBadgeVariant}>{effectiveAssessment.state.replace(/_/g, " ")}</Badge>
              <span className="ltr-num font-mono text-[var(--text-secondary)]">
                PM2.5: {effectiveAssessment.pm25_ugm3 != null ? `${effectiveAssessment.pm25_ugm3} µg/m³` : tCommon("notAvailable")}
                {effectiveAssessment.aqi_value != null ? ` · AQI ${effectiveAssessment.aqi_value}` : ""}
              </span>
            </div>
            <p className="text-[var(--text-primary)] leading-relaxed">{effectiveAssessment.message}</p>
            <p className="text-[var(--text-secondary)]">{effectiveAssessment.action_guidance}</p>
          </div>
        </div>
      </Card>

      {loadError && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-[10px] border border-[var(--alert)]/40 bg-[var(--aqi-very-poor-bg)] px-4 py-3 text-xs text-[var(--text-primary)]"
        >
          <span>{loadError}</span>
          <Button size="sm" variant="outline" onClick={loadRecommendations}>
            {tCommon("retry")}
          </Button>
        </div>
      )}

      {actionError && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-[10px] border border-[var(--alert)]/40 bg-[var(--aqi-very-poor-bg)] px-4 py-3 text-xs text-[var(--text-primary)]"
        >
          <span>{actionError.message}</span>
          <div className="flex items-center gap-2">
            {actionError.retryItem && actionError.retryPayload && (
              <Button
                size="sm"
                variant="outline"
                onClick={() =>
                  mutateAction(actionError.retryItem!, {
                    saved: actionError.retryPayload?.saved,
                    status: actionError.retryPayload?.status,
                  })
                }
              >
                {tCommon("retry")}
              </Button>
            )}
            {!user && (
              <Link href="/login">
                <Button size="sm" variant="primary">
                  {tCommon("signIn")}
                </Button>
              </Link>
            )}
          </div>
        </div>
      )}

      {lastActionSuccess && (
        <div
          role="status"
          className="rounded-[10px] border border-[var(--accent)]/40 bg-[var(--accent-soft)]/50 px-4 py-2.5 text-xs font-medium text-[var(--text-primary)]"
        >
          {lastActionSuccess}
        </div>
      )}

      {/* Personal Progress & Filters */}
      <div className="grid gap-4 lg:grid-cols-12 items-center">
        <div className="lg:col-span-8 flex flex-wrap gap-2" role="tablist" aria-label="Sustainable action categories">
          {CATEGORY_OPTIONS.map((opt) => {
            const Icon = opt.icon;
            const active = category === opt.key;
            return (
              <button
                key={opt.key}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setCategory(opt.key)}
                className={`inline-flex items-center gap-1.5 rounded-[8px] border px-3 py-1.5 text-xs font-medium transition-colors ${
                  active
                    ? "border-[var(--accent)] bg-[var(--accent)] text-[var(--on-accent)]"
                    : "border-[var(--border)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                }`}
              >
                <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{opt.label}</span>
              </button>
            );
          })}
        </div>

        <Card elevation="base" className="lg:col-span-4 p-3.5 text-xs space-y-1.5">
          <div className="flex items-center justify-between font-medium">
            <span>Personal Progress</span>
            <span className="ltr-num font-mono text-[var(--accent)]">
              {progressStats.completed}/{progressStats.total} completed · {progressStats.savedCount} saved
            </span>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-[4px] bg-[var(--bg-subtle)]">
            <div
              className="h-full bg-[var(--accent)] transition-all duration-300"
              style={{ width: `${progressStats.pct}%` }}
            />
          </div>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-12 items-start">
        {/* Recommendations List */}
        <div className="lg:col-span-8 space-y-4">
          {loading ? (
            <div className="space-y-3">
              <SkeletonBlock className="h-36 w-full" />
              <SkeletonBlock className="h-36 w-full" />
              <SkeletonBlock className="h-36 w-full" />
            </div>
          ) : visibleItems.length === 0 ? (
            <EmptyStatePanel
              title="No matching lifestyle recommendations"
              description="Switch back to All Categories or refresh environmental telemetry."
            />
          ) : (
            visibleItems.map((item) => {
              const st = savedStates[item.key];
              const isCompleted = st?.status === "completed";
              const isDismissed = st?.status === "dismissed";
              const isSaved = Boolean(st?.saved);
              const isBusy = busyKey === item.key;

              return (
                <Card
                  key={item.key}
                  elevation={isCompleted || isDismissed ? "subtle" : "raised"}
                  className={`p-5 space-y-3.5 ${isDismissed ? "opacity-70" : ""}`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="space-y-1 min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Badge variant="accent">{item.category.replace("_", " ")}</Badge>
                        <Badge variant="neutral">{item.difficulty}</Badge>
                        {isCompleted && <Badge variant="good">{tEnums("completed")}</Badge>}
                        {isDismissed && <Badge variant="warning">{tEnums("dismissed")}</Badge>}
                        {isSaved && !isCompleted && <Badge variant="neutral">{tCommon("saved")}</Badge>}
                      </div>
                      <h2 className="text-base font-semibold text-[var(--text-primary)]">{item.recommended_action}</h2>
                    </div>
                  </div>

                  <p className="text-xs leading-relaxed text-[var(--text-secondary)]">{item.explanation}</p>

                  <div className="grid gap-2.5 sm:grid-cols-2 rounded-[10px] border border-[var(--border)] bg-[var(--bg-subtle)]/55 p-3 text-xs">
                    <div>
                      <span className="font-semibold text-[var(--text-primary)]">Environmental relevance: </span>
                      <span className="text-[var(--text-secondary)]">{item.environmental_relevance}</span>
                    </div>
                    <div>
                      <span className="font-semibold text-[var(--text-primary)]">Expected benefit: </span>
                      <span className="text-[var(--text-secondary)]">{item.expected_benefit}</span>
                    </div>
                    <div>
                      <span className="font-semibold text-[var(--text-primary)]">Suitable timing: </span>
                      <span className="text-[var(--text-secondary)]">{item.suitable_timing}</span>
                    </div>
                    <div>
                      <span className="font-semibold text-[var(--text-primary)]">Estimated cost: </span>
                      <span className="text-[var(--text-secondary)]">{item.estimated_cost}</span>
                    </div>
                    <div className="sm:col-span-2">
                      <span className="font-semibold text-[var(--text-primary)]">Practical alternative: </span>
                      <span className="text-[var(--text-secondary)]">{item.alternative}</span>
                    </div>
                    <div className="sm:col-span-2 text-[11px] text-[var(--text-secondary)] flex items-start gap-1.5">
                      <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--accent)]" aria-hidden="true" />
                      <span>
                        <strong>Source & assumptions:</strong> {item.source_or_assumptions}
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <Button
                      size="sm"
                      variant={isSaved ? "secondary" : "outline"}
                      loading={isBusy}
                      disabled={isBusy}
                      onClick={() => mutateAction(item, { saved: !isSaved })}
                    >
                      <Bookmark className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{isSaved ? tCommon("saved") : tCommon("save")}</span>
                    </Button>

                    <Button
                      size="sm"
                      variant={isCompleted ? "secondary" : "primary"}
                      loading={isBusy}
                      disabled={isBusy}
                      onClick={() => mutateAction(item, { status: isCompleted ? "pending" : "completed", saved: true })}
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{isCompleted ? tCommon("undo") : "Mark Complete"}</span>
                    </Button>

                    <Button
                      size="sm"
                      variant="ghost"
                      loading={isBusy}
                      disabled={isBusy}
                      onClick={() => mutateAction(item, { status: isDismissed ? "pending" : "dismissed" })}
                    >
                      <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{isDismissed ? "Restore" : "Dismiss"}</span>
                    </Button>
                  </div>
                </Card>
              );
            })
          )}
        </div>

        {/* Right Sidebar: Context, History, Sources & Verified Media */}
        <div className="lg:col-span-4 space-y-4">
          <Card elevation="raised" className="p-4 space-y-2.5 text-xs">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold flex items-center gap-1.5">
                <History className="h-4 w-4 text-[var(--accent)]" aria-hidden="true" />
                <span>Saved & Completion History</span>
              </h2>
              <Badge variant="neutral">{data?.history?.length ?? 0}</Badge>
            </div>
            {!user ? (
              <p className="text-[var(--text-secondary)]">
                Guest session preview is active.{" "}
                <Link href="/login" className="text-[var(--accent)] underline">
                  Sign in
                </Link>{" "}
                to save and restore your completed actions across refreshes.
              </p>
            ) : !data?.history || data.history.length === 0 ? (
              <p className="text-[var(--text-secondary)]">
                Save or complete any sustainable lifestyle action on the left to build your persistent ledger.
              </p>
            ) : (
              <ul className="divide-y divide-[var(--border)]">
                {data.history.slice(0, 8).map((h) => (
                  <li key={h.id} className="py-2 space-y-0.5">
                    <div className="font-medium text-[var(--text-primary)] line-clamp-2">{h.title}</div>
                    <div className="flex items-center justify-between text-[11px] text-[var(--text-secondary)]">
                      <span>{h.status}</span>
                      <span className="ltr-num">{formatLocalTime(h.completed_at || h.updated_at, preferences.language, localDigits)}</span>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          {data?.methodology && (
            <Card elevation="base" className="p-4 space-y-2 text-xs">
              <h2 className="text-sm font-semibold">Methodology & Personalization</h2>
              <p className="text-[var(--text-secondary)] leading-relaxed">{data.methodology.air_quality_gate}</p>
              <p className="text-[var(--text-secondary)] leading-relaxed">{data.methodology.emissions_reference}</p>
              <div className="text-[11px] font-mono text-[var(--text-muted)]">
                Inputs: {data.methodology.personalization_inputs.join(" · ")}
              </div>
            </Card>
          )}

          <VerifiedMediaFigure slug="rooftop-solar" aspectClass="aspect-[4/3]" />
          <VerifiedMediaFigure slug="tree-lined-street" aspectClass="aspect-[16/10]" />
        </div>
      </div>
    </div>
  );
}
