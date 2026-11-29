"use client";

import React, { useEffect, useState } from "react";
import { Bell, Check, CheckCheck } from "lucide-react";
import { useTranslations } from "next-intl";
import { useApp } from "@/components/providers";
import { Badge, Button, Card, EmptyStatePanel, Input } from "@/components/ui/primitives";
import { apiFetch } from "@/lib/api";
import { formatLocalTime, formatRelativeMinutes } from "@/lib/utils";

export default function AlertsPage() {
  const { user, notifications, markNotificationRead, markAllNotificationsRead, refreshNotifications, preferences, localDigits } =
    useApp();
  const tAlerts = useTranslations("alerts");
  const tCommon = useTranslations("common");
  const tEnums = useTranslations("enums");

  const [highAqi, setHighAqi] = useState(201);
  const [pm25Thresh, setPm25Thresh] = useState(90);
  const [cooldown, setCooldown] = useState(180);
  const [forecastSpike, setForecastSpike] = useState(true);
  const [dailySummary, setDailySummary] = useState(true);
  const [plannerRem, setPlannerRem] = useState(true);
  const [filterRem, setFilterRem] = useState(true);
  const [emailDigest, setEmailDigest] = useState(false);
  const [pushEnabled, setPushEnabled] = useState(false);
  const [pushPerm, setPushPerm] = useState<string>("default");
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  useEffect(() => {
    if (typeof window !== "undefined" && "Notification" in window) {
      Promise.resolve().then(() => setPushPerm(window.Notification.permission));
    }
    if (!user) return;
    apiFetch<{
      high_aqi_threshold: number;
      pm25_threshold_ugm3: number;
      forecast_spike_alerts: boolean;
      daily_summary_enabled: boolean;
      planner_reminders_enabled: boolean;
      filter_maintenance_reminders: boolean;
      cooldown_minutes: number;
      email_digest_enabled?: boolean;
      push_enabled?: boolean;
    }>("/api/notifications/preferences")
      .then((p) => {
        setHighAqi(p.high_aqi_threshold);
        setPm25Thresh(p.pm25_threshold_ugm3);
        setForecastSpike(p.forecast_spike_alerts);
        setDailySummary(p.daily_summary_enabled);
        setPlannerRem(p.planner_reminders_enabled);
        setFilterRem(p.filter_maintenance_reminders);
        setCooldown(p.cooldown_minutes);
        setEmailDigest(Boolean(p.email_digest_enabled));
        setPushEnabled(Boolean(p.push_enabled));
      })
      .catch(() => {});
    refreshNotifications();
  }, [user, refreshNotifications]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSavedMsg(null);
    try {
      await apiFetch("/api/notifications/preferences", {
        method: "PUT",
        body: JSON.stringify({
          high_aqi_threshold: Number(highAqi),
          pm25_threshold_ugm3: Number(pm25Thresh),
          forecast_spike_alerts: forecastSpike,
          daily_summary_enabled: dailySummary,
          planner_reminders_enabled: plannerRem,
          filter_maintenance_reminders: filterRem,
          cooldown_minutes: Number(cooldown),
          email_digest_enabled: emailDigest,
          push_enabled: pushEnabled,
        }),
      });
      setSavedMsg(tCommon("saved"));
    } finally {
      setSaving(false);
    }
  };

  const requestBrowserPush = async () => {
    if (typeof window === "undefined" || !("Notification" in window)) return;
    const perm = await window.Notification.requestPermission();
    setPushPerm(perm);
    if (perm === "granted") {
      setPushEnabled(true);
    }
  };

  const formatAlertMessage = (msg: string) => {
    return msg
      .replace(/ug\/m3/g, "µg/m³")
      .replace(/(\d{4}-\d{2}-\d{2})[T\s](\d{2}:\d{2})(?::\d{2})?\s*UTC/g, (_, d, t) =>
        formatLocalTime(`${d}T${t}:00Z`, preferences.language, localDigits)
      );
  };

  const groupedAlerts = React.useMemo(() => {
    const groups: Array<{
      dateLabel: string;
      entries: Array<{ item: (typeof notifications)[number]; count: number }>;
    }> = [];
    const byDate = new Map<string, Map<string, { item: (typeof notifications)[number]; count: number }>>();
    for (const n of notifications) {
      const dt = n.observed_at ? new Date(n.observed_at) : new Date(n.created_at);
      const dayKey = dt.toLocaleDateString(preferences.language, { month: "short", day: "numeric", year: "numeric" });
      if (!byDate.has(dayKey)) byDate.set(dayKey, new Map());
      const bucket = byDate.get(dayKey)!;
      const dedupKey = `${n.title}::${n.location_label}`;
      if (bucket.has(dedupKey)) {
        bucket.get(dedupKey)!.count += 1;
      } else {
        bucket.set(dedupKey, { item: n, count: 1 });
      }
    }
    for (const [dateLabel, bucket] of byDate.entries()) {
      groups.push({ dateLabel, entries: Array.from(bucket.values()) });
    }
    return groups;
  }, [notifications, preferences.language]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">{tAlerts("title")}</h1>
        <p className="text-sm text-[var(--text-secondary)]">{tAlerts("subtitle")}</p>
      </div>

      <div className="grid gap-6 lg:grid-cols-12 items-start">
        <Card elevation="raised" className="p-5 lg:col-span-5">
          <form onSubmit={handleSave} className="space-y-4 text-xs">
            <h2 className="text-sm font-semibold">{tAlerts("thresholdsHeading")}</h2>
            <div>
              <label htmlFor="alerts-high-aqi" className="block font-medium mb-1">{tAlerts("aqiThresholdLabel")}</label>
              <Input id="alerts-high-aqi" type="number" min={50} max={500} value={highAqi} onChange={(e) => setHighAqi(Number(e.target.value))} />
            </div>
            <div>
              <label htmlFor="alerts-pm25-thresh" className="block font-medium mb-1">{tAlerts("pm25ThresholdLabel")}</label>
              <Input id="alerts-pm25-thresh" type="number" min={5} max={500} value={pm25Thresh} onChange={(e) => setPm25Thresh(Number(e.target.value))} />
            </div>
            <div>
              <label htmlFor="alerts-cooldown" className="block font-medium mb-1">{tAlerts("cooldownLabel")}</label>
              <Input id="alerts-cooldown" type="number" min={30} max={1440} value={cooldown} onChange={(e) => setCooldown(Number(e.target.value))} />
            </div>
            <div className="space-y-2 pt-1">
              <label className="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={forecastSpike} onChange={(e) => setForecastSpike(e.target.checked)} className="accent-[var(--accent)]" />
                <span>{tAlerts("spikeToggle")}</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={dailySummary} onChange={(e) => setDailySummary(e.target.checked)} className="accent-[var(--accent)]" />
                <span>{tAlerts("summaryToggle")}</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={plannerRem} onChange={(e) => setPlannerRem(e.target.checked)} className="accent-[var(--accent)]" />
                <span>{tAlerts("routineToggle")}</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={filterRem} onChange={(e) => setFilterRem(e.target.checked)} className="accent-[var(--accent)]" />
                <span>{tAlerts("filterToggle")}</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={emailDigest} onChange={(e) => setEmailDigest(e.target.checked)} className="accent-[var(--accent)]" />
                <span>{tAlerts("emailToggle")}</span>
              </label>
              <div className="flex items-center justify-between rounded-[8px] border border-[var(--border)] bg-[var(--bg-subtle)]/60 p-2.5">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" checked={pushEnabled} onChange={(e) => setPushEnabled(e.target.checked)} className="accent-[var(--accent)]" />
                  <span>{tAlerts("browserPush")} ({pushPerm})</span>
                </label>
                {pushPerm !== "granted" && (
                  <Button type="button" size="sm" variant="outline" onClick={requestBrowserPush}>
                    {tAlerts("enablePush")}
                  </Button>
                )}
              </div>
            </div>
            {savedMsg && (
              <div className="rounded-[8px] border border-[var(--accent)] bg-[var(--accent-soft)]/50 p-2.5 text-[var(--accent)]">
                {savedMsg}
              </div>
            )}
            <Button type="submit" loading={saving} className="w-full">
              {tCommon("save")}
            </Button>
          </form>
        </Card>

        <Card elevation="raised" className="p-5 lg:col-span-7 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold flex items-center gap-2">
              <Bell className="h-4 w-4 text-[var(--accent)]" aria-hidden="true" />
              <span>{tAlerts("recentAlertsTitle")} ({notifications.length})</span>
            </h2>
            {notifications.some((n) => !n.is_read) && (
              <Button size="sm" variant="outline" onClick={markAllNotificationsRead}>
                <CheckCheck className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{tAlerts("markAllRead")}</span>
              </Button>
            )}
          </div>
          {notifications.length === 0 ? (
            <EmptyStatePanel
              icon={Bell}
              title={tAlerts("recentAlertsTitle")}
              description={tAlerts("subtitle")}
            />
          ) : (
            <div className="space-y-4">
              {groupedAlerts.map((grp) => (
                <div key={grp.dateLabel} className="space-y-2.5">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
                    {grp.dateLabel}
                  </div>
                  <ul className="space-y-2.5 text-xs">
                    {grp.entries.map(({ item: n, count }) => {
                      const isDemo = n.data_kind === "demo_fixture";
                      return (
                        <li
                          key={n.id}
                          className={`rounded-[10px] border border-s-4 p-4 space-y-1.5 ${
                            n.is_read
                              ? "border-[var(--border)] border-s-[var(--border-strong)] bg-[var(--bg-surface)]"
                              : "border-[var(--accent)] border-s-[var(--alert)] bg-[var(--accent-soft)]/40"
                          }`}
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="font-semibold text-[var(--text-primary)]">{n.title}</span>
                            <div className="flex items-center gap-2">
                              {count > 1 && <Badge variant="neutral">{count}× repeats</Badge>}
                              <Badge variant={isDemo ? "warning" : "accent"}>
                                {isDemo ? tEnums("demo_fixture") : tEnums("modeled_forecast")}
                              </Badge>
                              {!n.is_read && (
                                <Button size="sm" variant="outline" onClick={() => markNotificationRead(n.id)} className="h-7 px-2 text-[11px]">
                                  <Check className="h-3 w-3" aria-hidden="true" />
                                </Button>
                              )}
                            </div>
                          </div>
                          <p className="text-[var(--text-secondary)] leading-relaxed">{formatAlertMessage(n.message)}</p>
                          <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px] text-[var(--text-secondary)]">
                            <span>{n.source_label}</span>
                            <span className="ltr-num font-mono tabular-nums">
                              {formatLocalTime(n.observed_at, preferences.language, localDigits)} (
                              {formatRelativeMinutes(n.observed_at, preferences.language)})
                            </span>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
