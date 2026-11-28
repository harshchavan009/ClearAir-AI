"use client";

import React from "react";
import { Calculator, FlaskConical, ShieldCheck, Wind } from "lucide-react";
import { useTranslations } from "next-intl";
import { PublicHeader } from "@/components/layout/PublicHeader";
import { PublicFooter } from "@/components/layout/PublicFooter";
import { Card } from "@/components/ui/primitives";

export default function MethodologyPage() {
  const tMeth = useTranslations("methodology");

  return (
    <div className="flex min-h-screen flex-col">
      <PublicHeader />
      <main className="mx-auto w-full max-w-[1040px] flex-1 px-4 py-12 sm:px-6 space-y-8">
        <div>
          <div className="type-kicker text-[var(--accent)]">{tMeth("title")}</div>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight">{tMeth("title")}</h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[var(--text-secondary)]">
            {tMeth("subtitle")}
          </p>
        </div>

        <div className="grid gap-5 md:grid-cols-2">
          <Card elevation="raised" className="p-6 space-y-3">
            <div className="flex items-center gap-2 text-sm font-semibold">
              <Wind className="h-4 w-4 text-[var(--accent)]" aria-hidden="true" />
              <span>India CPCB National Air Quality Index (NAQI)</span>
            </div>
            <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
              Official CPCB NAQI sub-index scores use piecewise linear interpolation across 6 pollutant categories
              (0 to 50 Good, 51 to 100 Satisfactory, 101 to 200 Moderate, 201 to 300 Poor, 301 to 400 Very Poor,
              401 to 500 Severe).
            </p>
            <pre className="overflow-x-auto rounded-[8px] border border-[var(--border)] bg-[var(--bg-subtle)] p-3 font-mono text-[11px]">
{`I = ((I_Hi - I_Lo) / (BP_Hi - BP_Lo)) * (C - BP_Lo) + I_Lo`}
            </pre>
            <p className="text-[11px] text-[var(--text-secondary)]">
              Completeness rule: requires at least 3 valid pollutants including PM₂.₅ or PM₁₀; otherwise clearly
              labeled as Indicative rather than Official CPCB NAQI.
            </p>
          </Card>

          <Card elevation="raised" className="p-6 space-y-3">
            <div className="flex items-center gap-2 text-sm font-semibold">
              <FlaskConical className="h-4 w-4 text-[var(--accent)]" aria-hidden="true" />
              <span>US EPA NowCast AQI (2024 Revised PM₂.₅)</span>
            </div>
            <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
              Updated 2024 US EPA breakpoints tighten the Good to Moderate threshold at 9.0 µg/m³ PM₂.₅
              (previously 12.0 µg/m³), mapped strictly on the 0 to 500 scalar equation per truncated analyte values.
            </p>
            <pre className="overflow-x-auto rounded-[8px] border border-[var(--border)] bg-[var(--bg-subtle)] p-3 font-mono text-[11px]">
{`0-50   : 0.0 to 9.0 µg/m³ (Good)
51-100 : 9.1 to 35.4 µg/m³ (Moderate)
101-150: 35.5 to 55.4 µg/m³ (Sensitive Groups)`}
            </pre>
          </Card>

          <Card elevation="raised" className="p-6 space-y-3">
            <div className="flex items-center gap-2 text-sm font-semibold">
              <Calculator className="h-4 w-4 text-[var(--accent)]" aria-hidden="true" />
              <span>US EPA Portable HEPA CADR Sizing</span>
            </div>
            <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
              Standard US EPA Smoke CADR assumes an 8 ft (2.44 m) ceiling achieving 4.875 Air Changes per Hour
              (80% steady-state particle clearance). ClearAir AI rescales dynamically for ceiling height and doors.
            </p>
            <pre className="overflow-x-auto rounded-[8px] border border-[var(--border)] bg-[var(--bg-subtle)] p-3 font-mono text-[11px]">
{`CADR_CFM = (Room_Area_sqft * Ceiling_ft * 4.875) / 60`}
            </pre>
          </Card>

          <Card elevation="raised" className="p-6 space-y-3">
            <div className="flex items-center gap-2 text-sm font-semibold">
              <ShieldCheck className="h-4 w-4 text-[var(--accent)]" aria-hidden="true" />
              <span>UK DESNZ (2024) Transport Emissions & Accounting</span>
            </div>
            <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
              Personal CO₂e savings track strictly separated tailpipe deltas relative to solo petrol car baselines
              (0.165 kg CO₂e/km) vs metro rail (0.029 kg CO₂e/km) or bicycle/walk (0.0 kg CO₂e/km), never conflated
              with inhaled µg/m³ dose ledgers.
            </p>
          </Card>
        </div>
      </main>
      <PublicFooter />
    </div>
  );
}
