"use client";

import React, { useCallback, useEffect, useState } from "react";
import { CheckSquare, Home, Printer, ShieldAlert } from "lucide-react";
import { useTranslations } from "next-intl";
import { useApp } from "@/components/providers";
import { RoomVolume3D } from "@/components/three/RoomVolume3D";
import { VerifiedMediaFigure } from "@/components/environmental/VerifiedMediaFigure";
import { Badge, Button, Card, Input, ProgressBar, Select } from "@/components/ui/primitives";
import { apiFetch } from "@/lib/api";
import { formatRawEnumLabel } from "@/lib/labels";

interface IndoorEvaluation {
  room_name: string;
  room_label: string;
  sizing: {
    area_sqft: number;
    ceiling_height_ft: number;
    room_volume_cuft: number;
    recommended_cadr_cfm: number;
    epa_8ft_baseline_cfm: number;
  };
  purifier_status: string;
  purifier_status_key?: string;
  indoor_reading_status: { source_kind: string; label: string; pm25_ugm3: number | null; co2_ppm: number | null };
  ventilation_guidance: string;
  recommendations: Array<{
    item_key: string;
    title: string;
    tier: string;
    priority: string;
    why: string;
    action: string;
    evidence_source: string;
  }>;
  safety_note: string;
}

interface ChecklistRow {
  id: string;
  room_name: string;
  item_key: string;
  title: string;
  budget_tier: string;
  completed: boolean;
}

const ROOM_KEYS = ["bedroom", "living_room", "kitchen", "childrens_room", "study_room"] as const;
const DEFAULT_AREAS: Record<string, number> = {
  bedroom: 180,
  living_room: 280,
  kitchen: 120,
  childrens_room: 160,
  study_room: 140,
};

export default function IndoorAirCoachPage() {
  const { user, envBundle, preferences } = useApp();
  const tInd = useTranslations("indoor");
  const tCommon = useTranslations("common");
  const tServer = useTranslations("serverKeys");
  const tEnums = useTranslations("enums");
  const outdoorPm25 = envBundle?.current?.pollutants?.pm25?.value ?? null;

  const [roomName, setRoomName] = useState<string>("bedroom");
  const [areaSqft, setAreaSqft] = useState(180);
  const [ceilingFt, setCeilingFt] = useState(9);
  const [hasSensor, setHasSensor] = useState(false);
  const [hasHepa, setHasHepa] = useState(false);
  const [cadrCfm, setCadrCfm] = useState("");
  const [ventilation, setVentilation] = useState("natural_windows");
  const [cookingFuel, setCookingFuel] = useState("lpg_gas");
  const [hasExhaust, setHasExhaust] = useState(false);
  const [smokePresent, setSmokePresent] = useState(false);
  const [budgetTier, setBudgetTier] = useState("affordable");
  const [measuredPm25, setMeasuredPm25] = useState("");
  const [measuredCo2, setMeasuredCo2] = useState("");

  const [loading, setLoading] = useState(false);
  const [evaluation, setEvaluation] = useState<IndoorEvaluation | null>(null);
  const [checklist, setChecklist] = useState<ChecklistRow[]>([]);

  const loadIndoorProfile = useCallback(async () => {
    if (!user) return;
    try {
      const res = await apiFetch<{ checklist: ChecklistRow[] }>("/api/indoor/profile");
      setChecklist(res.checklist || []);
    } catch {
      // ignore
    }
  }, [user]);

  useEffect(() => {
    if (!user) return;
    let active = true;
    apiFetch<{ checklist: ChecklistRow[] }>("/api/indoor/profile")
      .then((res) => {
        if (active) setChecklist(res.checklist || []);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [user]);

  const handleAssess = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await apiFetch<IndoorEvaluation>("/api/indoor/assessment", {
        method: "POST",
        body: JSON.stringify({
          room_name: roomName,
          area_sqft: Number(areaSqft),
          ceiling_height_ft: Number(ceilingFt),
          has_indoor_sensor: hasSensor,
          has_hepa_purifier: hasHepa,
          purifier_cadr_cfm: cadrCfm ? Number(cadrCfm) : null,
          ventilation_type: ventilation,
          cooking_fuel: cookingFuel,
          has_kitchen_exhaust: hasExhaust,
          smoke_or_incense_present: smokePresent,
          budget_tier: budgetTier,
          measured_pm25_ugm3: measuredPm25 ? Number(measuredPm25) : null,
          measured_co2_ppm: measuredCo2 ? Number(measuredCo2) : null,
          outdoor_pm25_ugm3: outdoorPm25,
          demo_mode: preferences.demo_mode_enabled,
        }),
      });
      setEvaluation(res);
      await loadIndoorProfile();
    } finally {
      setLoading(false);
    }
  };

  const toggleItem = async (item: ChecklistRow) => {
    await apiFetch("/api/indoor/checklist", {
      method: "POST",
      body: JSON.stringify({
        room_name: item.room_name,
        item_key: item.item_key,
        title: item.title,
        budget_tier: item.budget_tier,
        completed: !item.completed,
      }),
    });
    await loadIndoorProfile();
  };

  const previewTargetCadr = Math.round((areaSqft * ceilingFt * 4.875) / 60);
  const completedCount = checklist.filter((c) => c.completed).length;

  const localizedRoomName = ROOM_KEYS.includes(roomName as (typeof ROOM_KEYS)[number])
    ? tInd(roomName as (typeof ROOM_KEYS)[number])
    : roomName;

  const purifierStatusText = evaluation?.purifier_status_key
    ? evaluation.purifier_status_key === "adequate"
      ? tServer("indoor.statusAdequate")
      : evaluation.purifier_status_key === "undersized"
        ? tServer("indoor.statusUndersized")
        : evaluation.purifier_status_key === "unspecified"
          ? tServer("indoor.statusUnspecified")
          : tServer("indoor.statusNone")
    : evaluation?.purifier_status || "";

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="type-kicker text-[var(--accent)]">{tInd("title")}</div>
          <h1 className="mt-0.5 text-2xl font-semibold tracking-tight">{tInd("title")}</h1>
          <p className="text-sm text-[var(--text-secondary)]">{tInd("subtitle")}</p>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {ROOM_KEYS.map((key) => (
            <button
              key={key}
              type="button"
              onClick={() => {
                setRoomName(key);
                setAreaSqft(DEFAULT_AREAS[key] || 180);
              }}
              className={`rounded-[6px] border px-2.5 py-1 text-xs font-medium transition-colors ${
                roomName === key
                  ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]"
                  : "border-[var(--border)] bg-[var(--bg-surface)] text-[var(--text-secondary)]"
              }`}
            >
              {tInd(key)}
            </button>
          ))}
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-12 items-start min-w-0">
        <Card elevation="raised" className="min-w-0 p-5 lg:col-span-5">
          <form onSubmit={handleAssess} className="space-y-3.5 text-xs">
            <h2 className="text-sm font-semibold flex items-center gap-2">
              <Home className="h-4 w-4 text-[var(--accent)]" aria-hidden="true" />
              <span>{tInd("recommendationsTitle")}</span>
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="indoor-room" className="block font-medium mb-1">{tInd("roomLabel")}</label>
                <Select
                  id="indoor-room"
                  value={roomName}
                  onChange={(e) => {
                    const nextKey = e.target.value;
                    setRoomName(nextKey);
                    setAreaSqft(DEFAULT_AREAS[nextKey] || 180);
                  }}
                >
                  {ROOM_KEYS.map((key) => (
                    <option key={key} value={key}>
                      {tInd(key)}
                    </option>
                  ))}
                </Select>
              </div>
              <div>
                <label htmlFor="indoor-budget" className="block font-medium mb-1">{tInd("budgetTierLabel")}</label>
                <Select id="indoor-budget" value={budgetTier} onChange={(e) => setBudgetTier(e.target.value)}>
                  <option value="free">{tInd("optFree")}</option>
                  <option value="affordable">{tInd("optAffordable")}</option>
                  <option value="medium">{tInd("optMedium")}</option>
                  <option value="premium">{tInd("optPremium")}</option>
                </Select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="indoor-area" className="block font-medium mb-1">{tInd("roomAreaLabel")}</label>
                <Input
                  id="indoor-area"
                  type="number"
                  min={20}
                  max={5000}
                  value={areaSqft}
                  onChange={(e) => setAreaSqft(Number(e.target.value))}
                />
              </div>
              <div>
                <label htmlFor="indoor-ceiling" className="block font-medium mb-1">{tInd("ceilingHeightLabel")}</label>
                <Input
                  id="indoor-ceiling"
                  type="number"
                  min={6}
                  max={30}
                  step={0.5}
                  value={ceilingFt}
                  onChange={(e) => setCeilingFt(Number(e.target.value))}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="indoor-ventilation" className="block font-medium mb-1">{tInd("ventilationLabel")}</label>
                <Select id="indoor-ventilation" value={ventilation} onChange={(e) => setVentilation(e.target.value)}>
                  <option value="natural_windows">{tInd("ventWindows")}</option>
                  <option value="exhaust_fan">{tInd("ventExhaust")}</option>
                  <option value="mechanical_hvac">{tInd("ventHvac")}</option>
                  <option value="sealed_ac">{tInd("ventAc")}</option>
                </Select>
              </div>
              <div>
                <label htmlFor="indoor-fuel" className="block font-medium mb-1">{tInd("cookingFuelLabel")}</label>
                <Select id="indoor-fuel" value={cookingFuel} onChange={(e) => setCookingFuel(e.target.value)}>
                  <option value="lpg_gas">{tInd("fuelLpg")}</option>
                  <option value="piped_gas">{tInd("fuelPng")}</option>
                  <option value="electric_induction">{tInd("fuelInduction")}</option>
                  <option value="solid_biomass">{tInd("fuelBiomass")}</option>
                  <option value="none">{tInd("fuelNone")}</option>
                </Select>
              </div>
            </div>

            <div className="space-y-2 pt-1">
              <label className="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={hasExhaust} onChange={(e) => setHasExhaust(e.target.checked)} className="accent-[var(--accent)]" />
                <span>{tInd("hasExhaustLabel")}</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={smokePresent} onChange={(e) => setSmokePresent(e.target.checked)} className="accent-[var(--accent)]" />
                <span>{tInd("smokeLabel")}</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={hasHepa} onChange={(e) => setHasHepa(e.target.checked)} className="accent-[var(--accent)]" />
                <span>{tInd("hasHepaLabel")}</span>
              </label>
              {hasHepa && (
                <Input
                  type="number"
                  placeholder={tInd("cadrCfmLabel")}
                  value={cadrCfm}
                  onChange={(e) => setCadrCfm(e.target.value)}
                />
              )}
              <label className="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={hasSensor} onChange={(e) => setHasSensor(e.target.checked)} className="accent-[var(--accent)]" />
                <span>{tInd("hasSensorLabel")}</span>
              </label>
              {hasSensor && (
                <div className="grid grid-cols-2 gap-2">
                  <Input
                    type="number"
                    placeholder={tInd("pm25InputLabel")}
                    value={measuredPm25}
                    onChange={(e) => setMeasuredPm25(e.target.value)}
                  />
                  <Input
                    type="number"
                    placeholder={tInd("co2InputLabel")}
                    value={measuredCo2}
                    onChange={(e) => setMeasuredCo2(e.target.value)}
                  />
                </div>
              )}
            </div>

            <Button type="submit" loading={loading} className="w-full">
              {tInd("evaluateBtn")}
            </Button>
          </form>
        </Card>

        <div className="min-w-0 lg:col-span-7 space-y-5">
          <RoomVolume3D
            roomName={localizedRoomName}
            roomKey={roomName}
            areaSqft={areaSqft}
            ceilingHeightFt={ceilingFt}
            hasPurifier={hasHepa}
            purifierCadrCfm={cadrCfm ? Number(cadrCfm) : previewTargetCadr}
            ventilationType={ventilation}
            hasExhaust={hasExhaust}
            smokePresent={smokePresent}
          />

          {evaluation ? (
            <>
              <Card elevation="raised" className="p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-base font-semibold">{localizedRoomName}</h2>
                  <div className="flex items-center gap-2">
                    <Badge variant={evaluation.indoor_reading_status.source_kind === "user_entered" ? "accent" : "neutral"}>
                      {evaluation.indoor_reading_status.source_kind === "user_entered"
                        ? tEnums("user_entered")
                        : tInd("sensorSourceTitle")}
                    </Badge>
                    <Button type="button" size="sm" variant="outline" onClick={() => window.print()} className="no-print">
                      <Printer className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{tInd("printReport")}</span>
                    </Button>
                  </div>
                </div>
                <div className="grid gap-3 sm:grid-cols-3 text-xs tabular-nums">
                  <div className="rounded-[8px] border border-[var(--border)] bg-[var(--bg-surface)] p-3">
                    <div className="text-[var(--text-secondary)]">{tInd("roomVolumeCard")}</div>
                    <div className="ltr-num mt-0.5 font-mono text-base font-semibold">
                      {evaluation.sizing.room_volume_cuft} cu ft
                    </div>
                  </div>
                  <div className="rounded-[8px] bg-[var(--accent-soft)]/50 border border-[var(--border)] p-3">
                    <div className="text-[var(--accent)]">{tInd("targetCadrCard")}</div>
                    <div className="ltr-num mt-0.5 font-mono text-base font-semibold text-[var(--accent)]">
                      {evaluation.sizing.recommended_cadr_cfm} CFM
                    </div>
                  </div>
                  <div className="rounded-[8px] border border-[var(--border)] bg-[var(--bg-surface)] p-3">
                    <div className="text-[var(--text-secondary)]">HEPA CADR</div>
                    <div className="mt-0.5 font-medium">{purifierStatusText}</div>
                  </div>
                </div>
                <p className="text-xs leading-relaxed text-[var(--text-secondary)]">{evaluation.ventilation_guidance}</p>
                <div className="flex items-start gap-2 rounded-[8px] border border-[var(--border)] bg-[var(--bg-subtle)] p-3 text-xs text-[var(--text-secondary)]">
                  <ShieldAlert className="h-4 w-4 shrink-0 text-[var(--warning)] mt-0.5" aria-hidden="true" />
                  <span>{tServer("indoor.safetyNotice")}</span>
                </div>
              </Card>

              <div className="space-y-2.5">
                {evaluation.recommendations.map((rec) => (
                  <Card key={rec.item_key} elevation="base" className="p-4 text-xs space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-[var(--text-primary)]">{rec.title}</span>
                      <Badge variant="accent">{formatRawEnumLabel(rec.tier)}</Badge>
                    </div>
                    <p className="text-[var(--text-secondary)]">{rec.why}</p>
                    <p className="text-[var(--text-primary)]">{rec.action}</p>
                    <div className="text-[11px] text-[var(--text-secondary)]">{rec.evidence_source}</div>
                  </Card>
                ))}
              </div>
            </>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 items-center">
              <Card elevation="base" className="p-5 text-xs space-y-2">
                <h2 className="text-sm font-semibold">{tInd("targetCadrCard")}</h2>
                <p className="ltr-num text-[var(--text-secondary)] leading-relaxed">
                  {areaSqft} sq ft × {ceilingFt} ft = {areaSqft * ceilingFt} cu ft →{" "}
                  <strong className="font-mono text-[var(--text-primary)]">{previewTargetCadr} CFM</strong>
                </p>
              </Card>
              <VerifiedMediaFigure slug="indoor-living" aspectClass="aspect-[16/10]" />
            </div>
          )}

          <Card elevation="base" className="p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-semibold flex items-center gap-2">
                <CheckSquare className="h-4 w-4 text-[var(--accent)]" aria-hidden="true" />
                <span>{tInd("checklistTitle", { done: completedCount, total: checklist.length })}</span>
              </h2>
            </div>
            {checklist.length > 0 && (
              <ProgressBar value={completedCount} max={Math.max(1, checklist.length)} label={tInd("recommendationsTitle")} />
            )}
            {checklist.length === 0 ? (
              <div className="rounded-[10px] border border-dashed border-[var(--border-strong)] p-5 text-center text-xs text-[var(--text-secondary)] space-y-1">
                <div className="font-medium text-[var(--text-primary)]">{tInd("emptyChecklistTitle")}</div>
                <p>{tInd("emptyChecklistDesc")}</p>
              </div>
            ) : (
              <ul className="space-y-2 text-xs">
                {checklist.map((item) => (
                  <li key={item.id} className="flex flex-wrap items-center justify-between gap-2.5 rounded-[8px] border border-[var(--border)] p-2.5">
                    <label className="flex min-w-0 flex-1 items-start gap-2.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={item.completed}
                        onChange={() => toggleItem(item)}
                        className="mt-0.5 h-4 w-4 shrink-0 accent-[var(--accent)]"
                      />
                      <span className={`min-w-0 break-words ${item.completed ? "line-through text-[var(--text-secondary)]" : "font-medium"}`}>
                        <span className="font-mono uppercase text-[10px] text-[var(--accent)] me-1.5">
                          [{formatRawEnumLabel(item.room_name)}]
                        </span>
                        {item.title}
                      </span>
                    </label>
                    <Badge variant={item.completed ? "good" : "neutral"} className="shrink-0">
                      {formatRawEnumLabel(item.budget_tier)}
                    </Badge>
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
