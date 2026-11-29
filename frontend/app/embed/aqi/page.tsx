"use client";

import React, { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Check, Copy, Radio } from "lucide-react";
import { Badge, Button, Card } from "@/components/ui/primitives";
import { apiFetch } from "@/lib/api";
import type { EnvironmentalObservation } from "@/lib/types";

function EmbedWidgetInner() {
  const params = useSearchParams();
  const cityParam = params.get("city") || "New Delhi";
  const compact = params.get("compact") === "1";
  const [obs, setObs] = useState<EnvironmentalObservation | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    apiFetch<{ current: EnvironmentalObservation | null }>(
      `/api/air-quality/current?label=${encodeURIComponent(cityParam)}`
    )
      .then((res) => setObs(res.current))
      .catch(() => setObs(null));
  }, [cityParam]);

  const cpcb = obs?.indices?.cpcb_official?.eligible
    ? obs.indices.cpcb_official
    : obs?.indices?.cpcb_indicative;

  const snippet = `<iframe src="${typeof window !== "undefined" ? window.location.origin : "https://clearair.app"}/embed/aqi?city=${encodeURIComponent(cityParam)}&compact=1" width="360" height="200" style="border:0;border-radius:12px;" title="ClearAir AI Widget"></iframe>`;

  return (
    <div className={compact ? "p-3 bg-[var(--bg-page)]" : "mx-auto max-w-[680px] px-4 py-10 space-y-6"}>
      <Card elevation="raised" className="p-5 space-y-3">
        <div className="flex items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-1.5 font-semibold text-[var(--accent)]">
            <Radio className="h-3.5 w-3.5" aria-hidden="true" />
            <span>ClearAir AI</span>
          </div>
          <Badge variant="outline">{obs?.provider_label || "Open-Meteo CAMS"}</Badge>
        </div>
        <div className="flex items-end justify-between gap-4">
          <div>
            <div className="text-sm font-semibold text-[var(--text-primary)]">{obs?.location_label || cityParam}</div>
            <div className="ltr-num mt-1 text-xs text-[var(--text-secondary)]">
              PM2.5 {obs?.pollutants?.pm25?.value ?? "--"} µg/m³ (1h)
            </div>
          </div>
          <div className="text-end">
            <div className="ltr-num font-mono text-3xl font-semibold text-[var(--text-primary)]">
              {cpcb?.aqi ?? "--"}
            </div>
            <div className="text-[11px] font-medium text-[var(--text-secondary)]">
              {cpcb?.category || "Loading"}
            </div>
          </div>
        </div>
        <div className="border-t border-[var(--border)] pt-2 text-[10px] text-[var(--text-secondary)] flex justify-between gap-2">
          <span>Model estimate (CPCB scale)</span>
          <a href={`/air/${encodeURIComponent(cityParam.toLowerCase().replace(/\s+/g, "-"))}`} target="_blank" rel="noreferrer" className="text-[var(--accent)] underline">
            Full forecast
          </a>
        </div>
      </Card>

      {!compact && (
        <Card elevation="base" className="p-5 space-y-3 text-xs">
          <div className="flex items-center justify-between gap-2">
            <h1 className="text-sm font-semibold">Embeddable AQI Widget Code</h1>
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                navigator.clipboard?.writeText(snippet);
                setCopied(true);
                window.setTimeout(() => setCopied(false), 2000);
              }}
            >
              {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              <span>{copied ? "Copied" : "Copy iframe"}</span>
            </Button>
          </div>
          <pre className="overflow-x-auto rounded-[8px] border border-[var(--border)] bg-[var(--bg-subtle)] p-3 font-mono text-[11px] text-[var(--text-primary)]">
            {snippet}
          </pre>
        </Card>
      )}
    </div>
  );
}

export default function EmbedAqiPage() {
  return (
    <Suspense fallback={<div className="p-4 text-xs text-[var(--text-secondary)]">Loading widget...</div>}>
      <EmbedWidgetInner />
    </Suspense>
  );
}
