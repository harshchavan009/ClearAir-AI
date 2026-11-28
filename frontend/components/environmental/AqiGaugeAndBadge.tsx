"use client";

import React from "react";
import { motion } from "framer-motion";
import { AlertTriangle, CheckCircle2, Info, ShieldAlert } from "lucide-react";
import { useTranslations } from "next-intl";
import { getAqiBandSurface } from "@/lib/labels";
import type { AqiBlock } from "@/lib/types";

function StatusIcon({ category }: { category: string | null }) {
  const cat = (category || "").toLowerCase();
  if (cat.includes("good") || cat.includes("satisfactory")) {
    return <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />;
  }
  if (cat.includes("moderate")) {
    return <Info className="h-3.5 w-3.5" aria-hidden="true" />;
  }
  if (cat.includes("very poor") || cat.includes("very unhealthy") || cat.includes("severe") || cat.includes("hazardous")) {
    return <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />;
  }
  return <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />;
}

export function AqiGaugeAndBadge({
  block,
  standardLabel,
  compact = false,
}: {
  block: AqiBlock | null | undefined;
  standardLabel: string;
  compact?: boolean;
}) {
  const tRadial = useTranslations("radial");
  if (!block || !block.eligible || block.aqi === null) {
    return (
      <div className="rounded-[12px] border border-[var(--border)] bg-[var(--bg-subtle)] p-4">
        <div className="text-xs font-medium uppercase tracking-wider text-[var(--text-secondary)]">
          {standardLabel}
        </div>
        <div className="mt-1 text-lg font-semibold text-[var(--text-primary)]">
          {tRadial("notComputed")}
        </div>
        <p className="mt-1 text-xs text-[var(--text-secondary)]">
          {block?.reason || tRadial("insufficientCoverage")}
        </p>
      </div>
    );
  }

  const pct = Math.min(100, Math.max(4, Math.round((block.aqi / 500) * 100)));
  const color = block.color_hex || "var(--accent)";
  const bandSurface = getAqiBandSurface(block.category);

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <div className="text-xs font-medium text-[var(--text-secondary)]">{standardLabel}</div>
          <div className="mt-1 flex flex-wrap items-baseline gap-2.5">
            <motion.span
              key={block.aqi}
              initial={{ opacity: 0.4, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35 }}
              className={compact ? "text-3xl font-semibold tabular-nums tracking-tight" : "text-5xl font-semibold tabular-nums tracking-tight"}
              style={{ color: "var(--text-primary)" }}
            >
              {block.aqi}
            </motion.span>
            <span
              className="inline-flex items-center gap-1.5 rounded-[6px] border px-2.5 py-1 text-xs font-semibold"
              style={{
                backgroundColor: bandSurface.bg,
                color: bandSurface.color,
                borderColor: bandSurface.color,
              }}
            >
              <StatusIcon category={block.category} />
              {block.category}
            </span>
          </div>
        </div>
        {block.dominant_pollutant && (
          <div className="text-end">
            <div className="text-[11px] uppercase tracking-wider text-[var(--text-secondary)]">
              {tRadial("leadPollutant", {
                pollutant: block.dominant_pollutant === "pm25" ? "PM2.5" : block.dominant_pollutant.toUpperCase(),
              })}
            </div>
          </div>
        )}
      </div>

      {/* Purposeful horizontal scale gauge settling to current AQI value */}
      <div className="space-y-1.5" aria-label={`${standardLabel}: ${block.aqi}, ${block.category}`}>
        <div className="h-2 w-full overflow-hidden rounded-[6px] bg-[var(--bg-surface-subtle)] border border-[var(--border-neutral)]">
          <motion.div
            initial={{ width: 0 }}
            animate={{ width: `${pct}%` }}
            transition={{ duration: 0.5, ease: "easeOut" }}
            className="h-full rounded-[4px]"
            style={{ backgroundColor: color }}
          />
        </div>
        <div className="flex justify-between text-[11px] text-[var(--text-secondary)] tabular-nums">
          <span>0</span>
          <span>100</span>
          <span>200</span>
          <span>300</span>
          <span>400</span>
          <span>500+</span>
        </div>
      </div>
    </div>
  );
}
