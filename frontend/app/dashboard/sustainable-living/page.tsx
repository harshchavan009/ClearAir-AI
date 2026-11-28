"use client";

import React, { useState } from "react";
import { CheckCircle2, Flame, Leaf, Recycle, ShieldCheck } from "lucide-react";
import { useTranslations } from "next-intl";
import { useApp } from "@/components/providers";
import { VerifiedMediaFigure } from "@/components/environmental/VerifiedMediaFigure";
import { Badge, Button, Card } from "@/components/ui/primitives";
import { apiFetch } from "@/lib/api";

export default function SustainableLivingPage() {
  const { envBundle, preferences } = useApp();
  const tSust = useTranslations("sustainable");
  const tCommon = useTranslations("common");
  const tExp = useTranslations("exposure");
  const tLand = useTranslations("landing");

  const SUSTAINABLE_ACTIONS = [
    {
      key: "clean_cooking_shift",
      rank: "01",
      title: tLand("routine2Check2"),
      why: tLand("routine2Guidance"),
      tier: "standard",
      icon: Flame,
    },
    {
      key: "zero_waste_burning",
      rank: "02",
      title: tLand("routine1Check2"),
      why: tLand("routine1Guidance"),
      tier: "free",
      icon: Recycle,
    },
    {
      key: "batch_errands",
      rank: "03",
      title: tLand("routine3Check1"),
      why: tLand("routine3Guidance"),
      tier: "free",
      icon: Leaf,
    },
  ];

  const pm25 = envBundle?.current?.pollutants?.pm25?.value ?? null;
  const highPollution = pm25 !== null && pm25 > 60;
  const [loggedKeys, setLoggedKeys] = useState<string[]>([]);
  const [savingKey, setSavingKey] = useState<string | null>(null);

  const handleLog = async (item: (typeof SUSTAINABLE_ACTIONS)[number]) => {
    setSavingKey(item.key);
    try {
      await apiFetch("/api/impact/calculate", {
        method: "POST",
        body: JSON.stringify({
          concept_domain: "exposure_management",
          action_type: item.key,
          description: item.title,
          is_demo: preferences.demo_mode_enabled,
        }),
      });
      setLoggedKeys((prev) => [...prev, item.key]);
    } finally {
      setSavingKey(null);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <div className="type-kicker text-[var(--accent)]">{tSust("title")}</div>
        <h1 className="mt-0.5 text-2xl font-semibold tracking-tight">{tSust("title")}</h1>
        <p className="text-sm text-[var(--text-secondary)]">{tSust("subtitle")}</p>
      </div>

      <div className="grid gap-5 lg:grid-cols-12 items-start">
        <div className="lg:col-span-8 space-y-4">
          <Card elevation="raised" className="border-[var(--accent)]/40 bg-[var(--accent-soft)]/35 p-4 flex items-start gap-3 text-xs">
            <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-[var(--accent)]" aria-hidden="true" />
            <div className="space-y-1">
              <div className="font-semibold text-[var(--accent)]">{tExp("currentCond")}</div>
              <p className="ltr-num leading-relaxed text-[var(--text-primary)]">
                PM2.5 {pm25 ?? tCommon("notAvailable")} µg/m³ · {highPollution ? tExp("shiftIndoors") : tExp("walkGood")}
              </p>
            </div>
          </Card>

          <div className="space-y-3">
            {SUSTAINABLE_ACTIONS.map((item) => {
              const Icon = item.icon;
              const logged = loggedKeys.includes(item.key);
              return (
                <Card key={item.key} elevation={logged ? "subtle" : "raised"} className="p-5 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex items-start gap-4 min-w-0">
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[10px] border border-[var(--border)] bg-[var(--accent-soft)] text-[var(--accent)]">
                      <Icon className="h-5 w-5" aria-hidden="true" />
                    </div>
                    <div className="space-y-1.5 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="ltr-num font-mono text-[11px] font-semibold text-[var(--accent)]">#{item.rank}</span>
                        <Badge variant="accent">{item.tier}</Badge>
                      </div>
                      <h2 className="text-base font-semibold text-[var(--text-primary)]">{item.title}</h2>
                      <p className="text-xs leading-relaxed text-[var(--text-secondary)]">{item.why}</p>
                    </div>
                  </div>

                  <div className="shrink-0">
                    <Button
                      size="sm"
                      variant={logged ? "secondary" : "primary"}
                      loading={savingKey === item.key}
                      disabled={logged}
                      onClick={() => handleLog(item)}
                    >
                      {logged ? (
                        <>
                          <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>{tCommon("saved")}</span>
                        </>
                      ) : (
                        <span>{tCommon("save")}</span>
                      )}
                    </Button>
                  </div>
                </Card>
              );
            })}
          </div>
        </div>

        <div className="lg:col-span-4 space-y-4">
          <VerifiedMediaFigure slug="rooftop-solar" aspectClass="aspect-[4/3]" />
          <VerifiedMediaFigure slug="tree-lined-street" aspectClass="aspect-[16/10]" />
        </div>
      </div>
    </div>
  );
}
