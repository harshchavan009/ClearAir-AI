"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Bookmark,
  CalendarClock,
  CalendarPlus,
  Check,
  Download,
  Info,
  Pin,
  RefreshCw,
  Share2,
  Undo2,
  X,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { useApp } from "@/components/providers";
import { Badge, Button, Card, EmptyStatePanel, SkeletonBlock } from "@/components/ui/primitives";
import { apiFetch } from "@/lib/api";
import { downloadIcsEvent } from "@/lib/ics";
import { formatLocalTime } from "@/lib/utils";

interface ActionItem {
  id: string;
  action_key?: string;
  cost_key?: string;
  time_block: string;
  action_title: string;
  why_it_matters: string;
  suggested_time: string;
  expected_benefit: string;
  alternative_action: string;
  estimated_cost: string;
  difficulty: string;
  evidence_source: string;
  status: "pending" | "completed" | "dismissed";
  completed_at: string | null;
}

interface DailyPlan {
  id: string;
  location_label: string;
  plan_date: string;
  aqi_standard: string;
  aqi_value: number | null;
  aqi_category: string | null;
  data_kind: string;
  source_label: string;
  pm25_ugm3?: number | null;
  observed_at: string;
  created_at?: string | null;
  summary: string;
  summary_key?: string;
  summary_i18n?: { key: string; params: Record<string, string | number> };
  actions: ActionItem[];
}

interface SavedRec {
  id: string;
  title: string;
  category: string;
  evidence_source: string;
  saved_at: string;
}

const KNOWN_ACTION_KEYS = new Set([
  "morning_high",
  "morning_low",
  "afternoon_high",
  "afternoon_low",
  "evening_high",
  "evening_low",
  "night_hepa",
  "night_no_hepa",
]);

const KNOWN_COST_KEYS = new Set([
  "free_or_n95",
  "hepa_electricity",
  "routine_hepa_power",
  "standard_transit",
  "free_or_transit",
  "low_weatherstrip",
  "free",
]);

export default function DailyPlannerPage() {
  const { user, authLoaded, activeLocation, preferences, localDigits, envBundle, pinnedWindows, togglePinnedWindow, showToast } =
    useApp();
  const tPlan = useTranslations("planner");
  const tCommon = useTranslations("common");
  const tEnums = useTranslations("enums");
  const tServer = useTranslations("serverKeys");

  const [latest, setLatest] = useState<DailyPlan | null>(null);
  const [history, setHistory] = useState<DailyPlan[]>([]);
  const [savedList, setSavedList] = useState<SavedRec[]>([]);
  const [initialLoading, setInitialLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [actionBusyId, setActionBusyId] = useState<string | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const cleanestWindow = useMemo(() => {
    const pts = (envBundle?.forecast || []).filter((f) => typeof f.pm25_ugm3 === "number").slice(0, 24);
    if (pts.length === 0) return null;
    const best = pts.reduce((a, b) => ((b.pm25_ugm3 ?? 9999) < (a.pm25_ugm3 ?? 9999) ? b : a));
    const endIso = new Date(new Date(best.timestamp).getTime() + 60 * 60 * 1000).toISOString();
    const pm = best.pm25_ugm3 ?? 0;
    const bandNote =
      pm > 120
        ? "Very Poor (keep exertion indoors)"
        : pm > 90
          ? "Still Poor (keep trips brief)"
          : pm > 60
            ? "Moderately Polluted (limit vigorous effort)"
            : pm > 30
              ? "Satisfactory (monitor comfort)"
              : "Good";
    return {
      id: `${activeLocation.city}-${best.timestamp}`,
      title: tPlan("bestWindowChip", { pm25: String(best.pm25_ugm3 ?? "--") }),
      locationLabel: activeLocation.name,
      startIso: best.timestamp,
      endIso,
      projectedAqi: best.cpcb_indicative_aqi ?? null,
      note: `${activeLocation.city} · ${best.pm25_ugm3} µg/m³ PM2.5 · ${bandNote}`,
    };
  }, [envBundle, activeLocation, tPlan]);

  const resolvePlanSummary = useCallback(
    (plan: DailyPlan | null): string => {
      if (!plan) return "";
      const key = plan.summary_i18n?.key || plan.summary_key || "";
      const risk = key.split(".").pop() || "";
      if (["severe_or_very_poor", "poor_or_moderate_elevated", "moderate", "low", "unavailable"].includes(risk)) {
        const params = plan.summary_i18n?.params || {
          source: plan.source_label || "Open-Meteo",
          aqiCategory: plan.aqi_category || "Moderate",
          pm25: plan.pm25_ugm3 !== null && plan.pm25_ugm3 !== undefined ? String(plan.pm25_ugm3) : "--",
        };
        return tServer(`planSummary.${risk}` as Parameters<typeof tServer>[0], {
          source: String(params.source ?? "Open-Meteo"),
          aqiCategory: String(params.aqiCategory ?? plan.aqi_category ?? ""),
          pm25: String(params.pm25 ?? (plan.pm25_ugm3 !== null && plan.pm25_ugm3 !== undefined ? plan.pm25_ugm3 : "--")),
        });
      }
      return plan.summary;
    },
    [tServer]
  );

  const downloadShareCardPng = () => {
    const canvas = document.createElement("canvas");
    canvas.width = 960;
    canvas.height = 500;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.fillStyle = "#F6F4EF";
    ctx.fillRect(0, 0, 960, 500);
    ctx.fillStyle = "#1F5F8B";
    ctx.fillRect(0, 0, 960, 88);

    ctx.fillStyle = "#FFFFFF";
    ctx.font = "600 26px sans-serif";
    ctx.fillText(tPlan("cardHeader"), 40, 54);

    ctx.fillStyle = "#1B1F23";
    ctx.font = "600 34px sans-serif";
    ctx.fillText(activeLocation.name, 40, 152);

    ctx.fillStyle = "#1F5F8B";
    ctx.font = "700 44px sans-serif";
    const aqiLine = latest ? `${latest.aqi_value ?? tCommon("notAvailable")} (${latest.aqi_category || ""})` : "ClearAir AI";
    ctx.fillText(aqiLine, 40, 224);

    ctx.fillStyle = "#5E6670";
    ctx.font = "400 20px sans-serif";
    const summaryLine = resolvePlanSummary(latest) || cleanestWindow?.note || "";
    ctx.fillText(summaryLine.slice(0, 74), 40, 286);

    ctx.fillStyle = "#5E6670";
    ctx.font = "400 16px monospace";
    ctx.fillText(
      tPlan("cardFooter", {
        date: new Date().toLocaleDateString(preferences.language),
        source: latest?.source_label || "Open-Meteo CAMS",
      }),
      40,
      446
    );

    const url = canvas.toDataURL("image/png");
    const a = document.createElement("a");
    a.href = url;
    a.download = `clearair-summary-${activeLocation.city.toLowerCase().replace(/\s+/g, "-")}.png`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setFeedback(tCommon("saved"));
  };

  const loadData = useCallback(async () => {
    if (!user) return null;
    try {
      const [dailyRes, savedRes] = await Promise.all([
        apiFetch<{ latest: DailyPlan | null; history: DailyPlan[] }>("/api/recommendations/daily"),
        apiFetch<{ saved: SavedRec[] }>("/api/recommendations/saved"),
      ]);
      setLatest(dailyRes.latest);
      setHistory(dailyRes.history || []);
      setSavedList(savedRes.saved || []);
      return dailyRes.latest;
    } catch {
      return null;
    }
  }, [user]);

  const handleGenerate = useCallback(async () => {
    setGenerating(true);
    setFeedback(null);
    try {
      const res = await apiFetch<{ plan: DailyPlan }>("/api/recommendations/generate", {
        method: "POST",
        body: JSON.stringify({
          latitude: activeLocation.latitude,
          longitude: activeLocation.longitude,
          location_label: activeLocation.name,
          demo_mode: preferences.demo_mode_enabled,
        }),
      });
      setLatest(res.plan);
      await loadData();
      setFeedback(tCommon("saved"));
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : tCommon("offlineNotice"));
    } finally {
      setGenerating(false);
    }
  }, [activeLocation, preferences.demo_mode_enabled, loadData, tCommon]);

  useEffect(() => {
    if (!authLoaded) return;
    let active = true;
    const generateGuestPlan = async () => {
      try {
        const genRes = await apiFetch<{ plan: DailyPlan }>("/api/recommendations/generate", {
          method: "POST",
          body: JSON.stringify({
            latitude: activeLocation.latitude,
            longitude: activeLocation.longitude,
            location_label: activeLocation.name,
            demo_mode: preferences.demo_mode_enabled,
          }),
        });
        if (active) setLatest(genRes.plan);
      } catch {
        // offline fallback handled gracefully
      } finally {
        if (active) setInitialLoading(false);
      }
    };

    if (!user) {
      generateGuestPlan();
      return () => {
        active = false;
      };
    }

    Promise.all([
      apiFetch<{ latest: DailyPlan | null; history: DailyPlan[] }>("/api/recommendations/daily"),
      apiFetch<{ saved: SavedRec[] }>("/api/recommendations/saved"),
    ])
      .then(async ([dailyRes, savedRes]) => {
        if (!active) return;
        setHistory(dailyRes.history || []);
        setSavedList(savedRes.saved || []);
        const wantGen = typeof window !== "undefined" && window.location.search.includes("generate=1");
        const stalePlan =
          !dailyRes.latest ||
          dailyRes.latest.location_label !== activeLocation.name ||
          (Date.now() - new Date(dailyRes.latest.created_at || dailyRes.latest.observed_at).getTime()) > 90 * 60 * 1000;
        if ((stalePlan || wantGen) && active) {
          setLatest(dailyRes.latest);
          setInitialLoading(false);
          try {
            const genRes = await apiFetch<{ plan: DailyPlan }>("/api/recommendations/generate", {
              method: "POST",
              body: JSON.stringify({
                latitude: activeLocation.latitude,
                longitude: activeLocation.longitude,
                location_label: activeLocation.name,
                demo_mode: preferences.demo_mode_enabled,
              }),
            });
            if (active) setLatest(genRes.plan);
          } catch {
            // keep empty/latest cleanly
          }
        } else {
          setLatest(dailyRes.latest);
          setInitialLoading(false);
        }
      })
      .catch(generateGuestPlan);
    return () => {
      active = false;
    };
  }, [authLoaded, user, activeLocation.latitude, activeLocation.longitude, activeLocation.name, preferences.demo_mode_enabled]);

  const handleActionStatus = async (actionId: string, status: "pending" | "completed" | "dismissed") => {
    setActionBusyId(actionId);
    setActionError(null);
    try {
      await apiFetch("/api/recommendations/complete", {
        method: "POST",
        body: JSON.stringify({ action_id: actionId, status }),
      });
      await loadData();
      if (status === "completed") {
        showToast({
          message: tEnums("completed"),
          actionLabel: tCommon("undo"),
          onAction: () => {
            handleActionStatus(actionId, "pending");
          },
        });
      }
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Could not persist action status. Retry when connected.");
    } finally {
      setActionBusyId(null);
    }
  };

  const handleSave = async (action: ActionItem) => {
    setActionBusyId(action.id);
    setActionError(null);
    try {
      await apiFetch("/api/recommendations/save", {
        method: "POST",
        body: JSON.stringify({
          action_id: action.id,
          title: action.action_title,
          category: action.time_block,
          evidence_source: action.evidence_source,
        }),
      });
      await loadData();
      setFeedback(tCommon("saved"));
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Could not save recommendation. Retry shortly.");
    } finally {
      setActionBusyId(null);
    }
  };

  const kindKey =
    latest?.data_kind === "demo_fixture"
      ? "demo_fixture"
      : latest?.data_kind === "station_measurement"
        ? "station_measurement"
        : "modeled_forecast";

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">{tPlan("title")}</h1>
          <p className="text-sm text-[var(--text-secondary)]">
            {tPlan("subtitle", { location: activeLocation.name })}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={downloadShareCardPng}>
            <Share2 className="h-4 w-4" aria-hidden="true" />
            <span>{tPlan("sharePng")}</span>
          </Button>
          {cleanestWindow && (
            <Button
              variant="outline"
              onClick={() =>
                downloadIcsEvent({
                  id: cleanestWindow.id,
                  title: cleanestWindow.title,
                  locationLabel: cleanestWindow.locationLabel,
                  startIso: cleanestWindow.startIso,
                  endIso: cleanestWindow.endIso,
                  description: cleanestWindow.note,
                })
              }
            >
              <CalendarPlus className="h-4 w-4" aria-hidden="true" />
              <span>{tPlan("exportIcs")}</span>
            </Button>
          )}
          <Button onClick={handleGenerate} loading={generating}>
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            <span>{tPlan("generatePlan")}</span>
          </Button>
        </div>
      </div>

      {cleanestWindow && (
        <Card elevation="base" className="p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="space-y-0.5">
            <div className="font-semibold text-[var(--accent)] flex items-center gap-1.5">
              <Pin className="h-3.5 w-3.5" aria-hidden="true" />
              <span>
                {tPlan("bestWindowHeader", {
                  time: formatLocalTime(cleanestWindow.startIso, preferences.language, localDigits),
                })}
              </span>
            </div>
            <p className="text-[var(--text-secondary)]">{cleanestWindow.title}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              size="sm"
              variant={pinnedWindows.some((w) => w.id === cleanestWindow.id) ? "primary" : "outline"}
              onClick={() => togglePinnedWindow(cleanestWindow)}
            >
              <Pin className="h-3.5 w-3.5" aria-hidden="true" />
              <span>
                {pinnedWindows.some((w) => w.id === cleanestWindow.id) ? tPlan("pinned") : tPlan("pinWindow")}
              </span>
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() =>
                downloadIcsEvent({
                  id: cleanestWindow.id,
                  title: cleanestWindow.title,
                  locationLabel: cleanestWindow.locationLabel,
                  startIso: cleanestWindow.startIso,
                  endIso: cleanestWindow.endIso,
                  description: cleanestWindow.note,
                })
              }
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{tPlan("downloadIcs")}</span>
            </Button>
          </div>
        </Card>
      )}

      {feedback && (
        <div className="rounded-[8px] border border-[var(--accent)] bg-[var(--accent-soft)]/50 p-3 text-xs text-[var(--accent)]">
          {feedback}
        </div>
      )}

      {actionError && (
        <div
          role="alert"
          className="rounded-[8px] border border-[var(--danger)]/40 bg-[var(--danger)]/10 p-3 text-xs text-[var(--danger)] flex flex-wrap items-center justify-between gap-2"
        >
          <span>{actionError}</span>
          <Button size="sm" variant="outline" onClick={() => setActionError(null)}>
            {tPlan("dismissBtn")}
          </Button>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-12 items-start min-w-0">
        <div className="min-w-0 lg:col-span-8 space-y-4">
          {initialLoading ? (
            <div className="space-y-3">
              <SkeletonBlock className="h-24 w-full" />
              <SkeletonBlock className="h-44 w-full" />
            </div>
          ) : latest ? (
            <>
              <Card elevation="raised" className="p-5 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant={latest.data_kind === "demo_fixture" ? "warning" : "accent"}>
                      {tEnums(kindKey)}
                    </Badge>
                    <span className="text-xs font-medium text-[var(--text-primary)]">{latest.source_label}</span>
                    <span className="ltr-num font-mono text-xs text-[var(--text-secondary)]">
                      {latest.aqi_category} ({latest.aqi_value ?? tCommon("notAvailable")})
                    </span>
                  </div>
                  <div className="ltr-num font-mono text-[11px] text-[var(--text-secondary)] text-end">
                    <div>Reading: {formatLocalTime(latest.observed_at, preferences.language, localDigits)}</div>
                    {latest.created_at && (
                      <div>Generated: {formatLocalTime(latest.created_at, preferences.language, localDigits)}</div>
                    )}
                  </div>
                </div>
                <p className="text-sm leading-relaxed text-[var(--text-primary)]">{resolvePlanSummary(latest)}</p>
              </Card>

              <div className="relative space-y-4 ps-6 before:absolute before:start-2.5 before:top-3 before:bottom-3 before:w-px before:bg-[var(--border-strong)]">
                {latest.actions.map((act) => {
                  const hasActionKey = Boolean(act.action_key && KNOWN_ACTION_KEYS.has(act.action_key));
                  const titleText = hasActionKey
                    ? tServer(`planActions.${act.action_key}.title` as Parameters<typeof tServer>[0])
                    : act.action_title;
                  const whyText = hasActionKey
                    ? tServer(`planActions.${act.action_key}.why` as Parameters<typeof tServer>[0])
                    : act.why_it_matters;
                  const benefitText = hasActionKey
                    ? tServer(`planActions.${act.action_key}.benefit` as Parameters<typeof tServer>[0])
                    : act.expected_benefit;
                  const altText = hasActionKey
                    ? tServer(`planActions.${act.action_key}.alt` as Parameters<typeof tServer>[0])
                    : act.alternative_action;
                  const costText =
                    act.cost_key && KNOWN_COST_KEYS.has(act.cost_key)
                      ? tServer(`costs.${act.cost_key}` as Parameters<typeof tServer>[0])
                      : act.estimated_cost;
                  const blockKey =
                    act.time_block === "afternoon" || act.time_block === "evening" || act.time_block === "night"
                      ? act.time_block
                      : "morning";

                  return (
                    <div key={act.id} className="relative">
                      <span
                        aria-hidden="true"
                        className={`absolute -start-[19px] top-6 h-3 w-3 rounded-[3px] border-2 ${
                          act.status === "completed"
                            ? "border-[var(--accent)] bg-[var(--accent)]"
                            : "border-[var(--accent)] bg-[var(--bg-surface)]"
                        }`}
                      />
                      <Card elevation={act.status === "completed" ? "subtle" : "raised"} className="p-5 space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span className="rounded-[6px] bg-[var(--accent-soft)] px-2.5 py-0.5 font-mono text-xs font-semibold text-[var(--accent)]">
                              {tEnums(blockKey)}
                            </span>
                            <span className="ltr-num font-mono text-xs text-[var(--text-secondary)]">
                              {act.suggested_time}
                            </span>
                          </div>
                          <Badge variant={act.status === "completed" ? "good" : act.status === "dismissed" ? "outline" : "neutral"}>
                            {tEnums(act.status)}
                          </Badge>
                        </div>

                        <h2 className="text-base font-semibold text-[var(--text-primary)]">{titleText}</h2>
                        <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
                          <strong className="text-[var(--text-primary)]">{tPlan("whyMatters")}:</strong> {whyText}
                        </p>

                        <div className="grid gap-2 sm:grid-cols-3 text-xs text-[var(--text-secondary)]">
                          <div className="rounded-[6px] border border-[var(--border)] bg-[var(--bg-surface)] px-2.5 py-1.5">
                            <span className="block text-[10px] uppercase">{tPlan("costTier")}</span>
                            <strong className="text-[var(--text-primary)]">{costText}</strong>
                          </div>
                          <div className="rounded-[6px] border border-[var(--border)] bg-[var(--bg-surface)] px-2.5 py-1.5">
                            <span className="block text-[10px] uppercase">{tPlan("effort")}</span>
                            <strong className="capitalize text-[var(--text-primary)]">{act.difficulty}</strong>
                          </div>
                          <div className="rounded-[6px] border border-[var(--border)] bg-[var(--bg-surface)] px-2.5 py-1.5">
                            <span className="block text-[10px] uppercase">{tPlan("expectedBenefit")}</span>
                            <strong className="text-[var(--text-primary)]">{benefitText}</strong>
                          </div>
                        </div>

                        {expandedId === act.id && (
                          <div className="rounded-[8px] border border-[var(--border)] bg-[var(--bg-subtle)] p-3 text-xs space-y-1">
                            <div>
                              <strong>{tPlan("alternativeLabel")}:</strong> {altText}
                            </div>
                            <div>
                              <strong>{tPlan("evidenceLabel")}:</strong> {act.evidence_source}
                            </div>
                          </div>
                        )}

                        <div className="flex flex-wrap items-center gap-2 border-t border-[var(--border)] pt-3">
                          {act.status !== "completed" ? (
                            <Button
                              size="sm"
                              onClick={() => handleActionStatus(act.id, "completed")}
                              loading={actionBusyId === act.id}
                              disabled={Boolean(actionBusyId)}
                            >
                              <Check className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>{tPlan("completeBtn")}</span>
                            </Button>
                          ) : (
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => handleActionStatus(act.id, "pending")}
                              loading={actionBusyId === act.id}
                              disabled={Boolean(actionBusyId)}
                            >
                              <Undo2 className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>{tPlan("undoBtn")}</span>
                            </Button>
                          )}
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => handleSave(act)}
                            disabled={Boolean(actionBusyId)}
                          >
                            <Bookmark className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>{tPlan("saveBtn")}</span>
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => setExpandedId(expandedId === act.id ? null : act.id)}
                          >
                            <Info className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>{expandedId === act.id ? tCommon("hideSummary") : tPlan("explainBtn")}</span>
                          </Button>
                          {act.status !== "dismissed" && (
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => handleActionStatus(act.id, "dismissed")}
                              disabled={Boolean(actionBusyId)}
                            >
                              <X className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>{tPlan("dismissBtn")}</span>
                            </Button>
                          )}
                        </div>
                      </Card>
                    </div>
                  );
                })}
              </div>
            </>
          ) : (
            <EmptyStatePanel
              icon={CalendarClock}
              title={tPlan("title")}
              description={tPlan("emptyPlan")}
              action={
                <Button onClick={handleGenerate} loading={generating}>
                  {tPlan("generatePlan")}
                </Button>
              }
            />
          )}
        </div>

        <div className="min-w-0 lg:col-span-4 space-y-4">
          <Card elevation="base" className="p-5 space-y-3">
            <h2 className="text-sm font-semibold">{tPlan("savedRecs", { count: savedList.length })}</h2>
            {savedList.length === 0 ? (
              <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
                {tPlan("emptySaved")}
              </p>
            ) : (
              <ul className="space-y-2 text-xs">
                {savedList.map((s) => (
                  <li key={s.id} className="rounded-[8px] border border-[var(--border)] bg-[var(--bg-subtle)]/50 p-2.5">
                    <div className="font-medium text-[var(--text-primary)]">{s.title}</div>
                    <div className="mt-0.5 text-[11px] text-[var(--text-secondary)]">
                      {s.category} · {s.evidence_source}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card elevation="base" className="p-5 space-y-3">
            <h2 className="text-sm font-semibold">{tPlan("planHistory", { count: history.length })}</h2>
            {history.length === 0 ? (
              <p className="text-xs text-[var(--text-secondary)]">{tPlan("emptyPlan")}</p>
            ) : (
              <ul className="space-y-2 text-xs">
                {history.slice(0, 6).map((p) => (
                  <li key={p.id}>
                    <button
                      type="button"
                      onClick={() => setLatest(p)}
                      className={`w-full rounded-[8px] border p-2.5 text-start transition-colors ${
                        latest?.id === p.id
                          ? "border-[var(--accent)] bg-[var(--accent-soft)]/50"
                          : "border-[var(--border)] hover:bg-[var(--bg-subtle)]"
                      }`}
                    >
                      <div className="flex justify-between font-medium">
                        <span className="truncate">{p.location_label}</span>
                        <span className="ltr-num font-mono text-[11px]">{p.plan_date}</span>
                      </div>
                      <div className="mt-0.5 text-[11px] text-[var(--text-secondary)] truncate">
                        {resolvePlanSummary(p)}
                      </div>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}
