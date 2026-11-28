"use client";

import React, { useMemo } from "react";
import dynamic from "next/dynamic";
import { useTranslations } from "next-intl";
import { WebGLSceneWrapper } from "@/components/three/WebGLSceneWrapper";
import type { ModeColumnItem } from "@/components/three/ImpactModeCanvas";
import { formatRawEnumLabel } from "@/lib/labels";

const ImpactModeCanvas = dynamic(
  () => import("@/components/three/ImpactModeCanvas"),
  { ssr: false }
);

const MODE_COLORS = ["#1F5F8B", "#B7791F", "#526273", "#4E7A80"];

const EMPTY_GHOST_BARS: ModeColumnItem[] = [
  { label: "Metro / Rail", kg: 0, color: "#1F5F8B" },
  { label: "Cycling", kg: 0, color: "#4E7A80" },
  { label: "Walking", kg: 0, color: "#526273" },
  { label: "Work from home", kg: 0, color: "#B7791F" },
];

export function ImpactMode3D({
  records,
}: {
  records: Array<{
    concept_domain: string;
    selected_alternative?: string | null;
    co2e_avoided_kg: number;
  }>;
}) {
  const tScenes = useTranslations("scenes");
  const { items, isEmpty } = useMemo(() => {
    const grouped = new Map<string, number>();
    for (const r of records) {
      if (r.concept_domain !== "environmental_impact" || r.co2e_avoided_kg <= 0) continue;
      const key = formatRawEnumLabel(r.selected_alternative || "transit");
      grouped.set(key, (grouped.get(key) || 0) + r.co2e_avoided_kg);
    }
    if (grouped.size === 0) {
      return { items: EMPTY_GHOST_BARS, isEmpty: true };
    }
    const list: ModeColumnItem[] = Array.from(grouped.entries())
      .slice(0, 4)
      .map(([label, kg], idx) => ({
        label,
        kg: Number(kg.toFixed(2)),
        color: MODE_COLORS[idx % MODE_COLORS.length],
      }));
    return { items: list, isEmpty: false };
  }, [records]);

  return (
    <div className="space-y-2.5">
      <WebGLSceneWrapper
        title={tScenes("impactTitle")}
        caption="DEFRA/DESNZ 2024 kg CO₂e"
        textEquivalent={
          isEmpty
            ? "0.00 kg CO2e avoided logged so far across modes."
            : items.map((it) => `${it.label}: ${it.kg} kg CO2e`).join(" | ")
        }
        legendItems={items.map((it) => ({ color: it.color, label: `${it.label} (${it.kg} kg)` }))}
        heightClass="h-[230px]"
        fallbackSvg={
          <svg viewBox="0 0 320 120" className="h-full w-full" role="img" aria-label="Mode avoidance columns">
            {items.map((it, idx) => {
              const h = isEmpty ? 12 : Math.min(80, Math.max(12, it.kg * 7));
              return (
                <g key={it.label}>
                  <rect
                    x={34 + idx * 70}
                    y={96 - h}
                    width="38"
                    height={h}
                    rx="4"
                    fill={isEmpty ? "transparent" : it.color}
                    stroke={isEmpty ? "var(--border-strong)" : undefined}
                    strokeDasharray={isEmpty ? "4 3" : undefined}
                  />
                  <text x={53 + idx * 70} y="112" textAnchor="middle" fontSize="9" fill="var(--text-secondary)">
                    {it.kg} kg
                  </text>
                </g>
              );
            })}
          </svg>
        }
        renderScene={({ paused, isDark }) => (
          <ImpactModeCanvas items={items} isDark={isDark} paused={paused} />
        )}
      />
    </div>
  );
}
