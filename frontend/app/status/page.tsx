"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Activity, CheckCircle2, KeyRound, RefreshCw, XCircle } from "lucide-react";
import { useTranslations } from "next-intl";
import { PublicHeader } from "@/components/layout/PublicHeader";
import { PublicFooter } from "@/components/layout/PublicFooter";
import { Badge, Button, Card } from "@/components/ui/primitives";
import { apiFetch } from "@/lib/api";
import { useApp } from "@/components/providers";
import { formatLocalTime } from "@/lib/utils";

interface ProviderProbeItem {
  id: string;
  name: string;
  configured: boolean;
  reachable: boolean;
  status: string;
  latency_ms: number | null;
  checked_at?: string | null;
  last_success_at?: string | null;
  last_error?: string | null;
  env_var?: string | null;
  unlocks?: string | null;
  note?: string | null;
}

interface ProviderStatusResp {
  checked_at: string;
  providers?: ProviderProbeItem[];
  probes?: ProviderProbeItem[];
}

export default function ProviderStatusPage() {
  const tStatus = useTranslations("statusPage");
  const tCommon = useTranslations("common");
  const { preferences, localDigits } = useApp();
  const [data, setData] = useState<ProviderStatusResp | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  const loadStatus = useCallback(async (force = false) => {
    setLoading(true);
    setError(false);
    try {
      const res = await apiFetch<ProviderStatusResp>(
        `/api/air-quality/provider-status${force ? "?force=true" : ""}`
      );
      setData(res);
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    Promise.resolve().then(() => {
      loadStatus(false);
    });
  }, [loadStatus]);

  const items = data?.providers || data?.probes || [];

  return (
    <div className="flex min-h-screen flex-col">
      <PublicHeader />
      <main className="mx-auto w-full max-w-[1040px] flex-1 px-4 py-12 sm:px-6 space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[var(--border)] pb-5">
          <div>
            <h1 className="text-3xl font-semibold tracking-tight">{tStatus("title")}</h1>
            <p className="mt-2 max-w-2xl text-sm text-[var(--text-secondary)]">
              {tStatus("subtitle")}
            </p>
          </div>
          <Button onClick={() => loadStatus(true)} loading={loading} variant="outline" size="sm">
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{tCommon("refresh")}</span>
          </Button>
        </div>

        {data?.checked_at && (
          <div className="flex items-center gap-2 text-xs text-[var(--text-secondary)]">
            <Activity className="h-3.5 w-3.5 text-[var(--accent)]" aria-hidden="true" />
            <span>{tStatus("lastChecked")}:</span>
            <span className="ltr-num font-mono">
              {formatLocalTime(data.checked_at, preferences.language, localDigits)}
            </span>
          </div>
        )}

        {loading && !data ? (
          <div className="grid gap-4 sm:grid-cols-2">
            {[1, 2, 3, 4].map((n) => (
              <Card key={n} elevation="raised" className="p-5 space-y-3 animate-pulse">
                <div className="h-4 w-48 rounded bg-[var(--bg-subtle)]" />
                <div className="h-3 w-28 rounded bg-[var(--bg-subtle)]" />
                <div className="h-8 w-full rounded bg-[var(--bg-subtle)]" />
              </Card>
            ))}
          </div>
        ) : error ? (
          <Card elevation="raised" className="p-6 flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="text-sm font-semibold text-[var(--alert)]">{tCommon("offlineNotice")}</div>
              <p className="text-xs text-[var(--text-secondary)]">{tStatus("probeErrorNote")}</p>
            </div>
            <Button size="sm" onClick={() => loadStatus(true)}>{tCommon("retry")}</Button>
          </Card>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2">
            {items.map((probe) => {
              const badgeVariant = probe.reachable ? "good" : probe.configured ? "danger" : "warning";
              const statusLabel =
                probe.status === "operational"
                  ? tStatus("operational")
                  : probe.status === "key_missing"
                    ? tStatus("keyMissing")
                    : probe.status === "deterministic_fallback"
                      ? tStatus("fallbackActive")
                      : probe.status === "configured"
                        ? tStatus("configuredLabel")
                        : probe.status;
              return (
                <Card key={probe.id} elevation="raised" className="p-5 flex flex-col justify-between gap-3">
                  <div className="space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <h2 className="text-sm font-semibold text-[var(--text-primary)]">{probe.name}</h2>
                      <Badge variant={badgeVariant} className="shrink-0">
                        {probe.reachable ? (
                          <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                        ) : (
                          <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                        )}
                        <span>{statusLabel}</span>
                      </Badge>
                    </div>
                    {probe.unlocks && (
                      <p className="text-xs leading-relaxed text-[var(--text-secondary)]">{probe.unlocks}</p>
                    )}
                  </div>

                  <div className="space-y-1.5 border-t border-[var(--border)] pt-2.5 text-[11px] text-[var(--text-secondary)]">
                    <div className="flex items-center justify-between gap-2">
                      <span>{tStatus("latencyLabel")}</span>
                      <span className="ltr-num font-mono font-medium text-[var(--text-primary)]">
                        {probe.latency_ms !== null ? `${probe.latency_ms} ms` : tStatus("passiveProbe")}
                      </span>
                    </div>
                    {probe.last_success_at && (
                      <div className="flex items-center justify-between gap-2">
                        <span>{tStatus("lastFetch")}</span>
                        <span className="ltr-num font-mono">
                          {formatLocalTime(probe.last_success_at, preferences.language, localDigits)}
                        </span>
                      </div>
                    )}
                    {probe.env_var && !probe.configured && (
                      <div className="flex items-center gap-1.5 rounded-[6px] bg-[var(--bg-subtle)] px-2 py-1 text-[var(--text-primary)]">
                        <KeyRound className="h-3 w-3 shrink-0 text-[var(--accent)]" aria-hidden="true" />
                        <span className="ltr-num font-mono">{probe.env_var}</span>
                      </div>
                    )}
                    {probe.last_error && probe.configured && (
                      <div className="text-[var(--alert)] break-words">{probe.last_error}</div>
                    )}
                  </div>
                </Card>
              );
            })}
          </div>
        )}
      </main>
      <PublicFooter />
    </div>
  );
}
