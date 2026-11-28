"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Activity, CheckCircle2, RefreshCw, XCircle } from "lucide-react";
import { useTranslations } from "next-intl";
import { PublicHeader } from "@/components/layout/PublicHeader";
import { PublicFooter } from "@/components/layout/PublicFooter";
import { Badge, Button, Card } from "@/components/ui/primitives";
import { apiFetch } from "@/lib/api";
import { useApp } from "@/components/providers";
import { formatLocalTime } from "@/lib/utils";

interface ProbeItem {
  id: string;
  label: string;
  ok: boolean;
  latency_ms: number | null;
  status_code?: number;
  detail?: string;
}

interface ProviderStatusResp {
  checked_at: string;
  probes: ProbeItem[];
}

export default function ProviderStatusPage() {
  const tStatus = useTranslations("statusPage");
  const tCommon = useTranslations("common");
  const { preferences, localDigits } = useApp();
  const [data, setData] = useState<ProviderStatusResp | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  const loadStatus = useCallback(async () => {
    setLoading(true);
    setError(false);
    try {
      const res = await apiFetch<ProviderStatusResp>("/api/air-quality/provider-status");
      setData(res);
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    Promise.resolve().then(() => {
      loadStatus();
    });
  }, [loadStatus]);

  return (
    <div className="flex min-h-screen flex-col">
      <PublicHeader />
      <main className="mx-auto w-full max-w-[960px] flex-1 px-4 py-12 sm:px-6 space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <div className="type-kicker text-[var(--accent)]">{tStatus("title")}</div>
            <h1 className="mt-2 text-3xl font-semibold tracking-tight">{tStatus("title")}</h1>
            <p className="mt-2 max-w-2xl text-sm text-[var(--text-secondary)]">
              {tStatus("subtitle")}
            </p>
          </div>
          <Button onClick={loadStatus} loading={loading} variant="outline" size="sm">
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{tCommon("refresh")}</span>
          </Button>
        </div>

        {data?.checked_at && (
          <div className="flex items-center gap-2 text-xs text-[var(--text-secondary)]">
            <Activity className="h-3.5 w-3.5 text-[var(--accent)]" />
            <span className="ltr-num">
              {formatLocalTime(data.checked_at, preferences.language, localDigits)}
            </span>
          </div>
        )}

        {error ? (
          <Card elevation="raised" className="p-6 flex items-center justify-between gap-4">
            <span className="text-sm text-[var(--alert)]">{tCommon("offlineNotice")}</span>
            <Button size="sm" onClick={loadStatus}>{tCommon("retry")}</Button>
          </Card>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2">
            {(data?.probes || []).map((probe) => (
              <Card key={probe.id} elevation="raised" className="p-5 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-[var(--text-primary)]">{probe.label}</span>
                  <Badge variant={probe.ok ? "good" : "warning"}>
                    {probe.ok ? (
                      <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                    ) : (
                      <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    <span>{probe.status_code ?? (probe.ok ? "OK" : tCommon("notAvailable"))}</span>
                  </Badge>
                </div>
                <div className="ltr-num font-mono text-xs text-[var(--text-secondary)]">
                  {probe.latency_ms !== null ? `${probe.latency_ms} ms` : tCommon("notAvailable")}
                </div>
                {probe.detail && (
                  <p className="text-xs text-[var(--text-secondary)] break-words">{probe.detail}</p>
                )}
              </Card>
            ))}
          </div>
        )}
      </main>
      <PublicFooter />
    </div>
  );
}
