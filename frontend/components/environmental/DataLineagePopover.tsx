"use client";

import React, { useState } from "react";
import { Database, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { formatLocalTime } from "@/lib/utils";
import { useApp } from "@/components/providers";

export interface DataLineageProps {
  metricLabel: string;
  value: string | number | null | undefined;
  unit?: string;
  kindLabel: string;
  providerLabel: string;
  locationOrStation: string;
  observedAt?: string | null;
  fetchedAt?: string | null;
  averagingWindow: string;
  methodLabel: string;
}

export function DataLineagePopover({
  metricLabel,
  value,
  unit = "",
  kindLabel,
  providerLabel,
  locationOrStation,
  observedAt,
  fetchedAt,
  averagingWindow,
  methodLabel,
}: DataLineageProps) {
  const [open, setOpen] = useState(false);
  const { preferences, localDigits } = useApp();
  const tCommon = useTranslations("common");
  const tAq = useTranslations("airQuality");

  return (
    <div className="relative inline-block">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="inline-flex items-center gap-1 rounded-[5px] border border-[var(--border)] bg-[var(--bg-subtle)] px-2 py-0.5 text-[11px] font-medium text-[var(--text-secondary)] hover:border-[var(--accent)] hover:text-[var(--text-primary)]"
        aria-expanded={open}
        aria-label={`${tAq("dataLineageTitle")}: ${metricLabel}`}
      >
        <Database className="h-3 w-3 text-[var(--accent)]" aria-hidden="true" />
        <span>{tAq("dataLineageShort")}</span>
      </button>

      {open && (
        <div
          role="dialog"
          aria-label={tAq("dataLineageTitle")}
          className="absolute end-0 top-7 z-40 w-80 rounded-[12px] border border-[var(--border-strong)] bg-[var(--bg-overlay)] p-3.5 text-xs shadow-[var(--shadow-overlay)] space-y-2 text-start"
        >
          <div className="flex items-center justify-between border-b border-[var(--border)] pb-2">
            <span className="font-semibold text-[var(--text-primary)]">
              {tAq("dataLineageTitle")}: {metricLabel}
            </span>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="rounded p-0.5 text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              aria-label={tCommon("close")}
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
          <dl className="grid grid-cols-[112px_1fr] gap-x-2 gap-y-1.5 text-[11px]">
            <dt className="text-[var(--text-secondary)]">{tAq("lineageValue")}</dt>
            <dd className="ltr-num font-mono font-semibold text-[var(--text-primary)]">
              {value ?? tCommon("notAvailable")} {unit}
            </dd>

            <dt className="text-[var(--text-secondary)]">{tAq("lineageKind")}</dt>
            <dd className="text-[var(--text-primary)]">{kindLabel}</dd>

            <dt className="text-[var(--text-secondary)]">{tAq("lineageProvider")}</dt>
            <dd className="text-[var(--text-primary)] break-words">{providerLabel}</dd>

            <dt className="text-[var(--text-secondary)]">{tAq("lineageStation")}</dt>
            <dd className="text-[var(--text-primary)] break-words">{locationOrStation}</dd>

            <dt className="text-[var(--text-secondary)]">{tAq("lineageObserved")}</dt>
            <dd className="ltr-num font-mono text-[var(--text-primary)]">
              {observedAt ? formatLocalTime(observedAt, preferences.language, localDigits) : tCommon("notAvailable")}
            </dd>

            <dt className="text-[var(--text-secondary)]">{tAq("lineageFetched")}</dt>
            <dd className="ltr-num font-mono text-[var(--text-primary)]">
              {fetchedAt ? formatLocalTime(fetchedAt, preferences.language, localDigits) : tCommon("notAvailable")}
            </dd>

            <dt className="text-[var(--text-secondary)]">{tAq("lineageWindow")}</dt>
            <dd className="text-[var(--text-primary)]">{averagingWindow}</dd>

            <dt className="text-[var(--text-secondary)]">{tAq("lineageMethod")}</dt>
            <dd className="text-[var(--text-primary)]">{methodLabel}</dd>
          </dl>
        </div>
      )}
    </div>
  );
}
