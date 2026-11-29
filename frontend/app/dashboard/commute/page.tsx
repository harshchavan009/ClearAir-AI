"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { AlertTriangle, CheckCircle2, Info, TrainFront } from "lucide-react";
import { useTranslations } from "next-intl";
import { useApp } from "@/components/providers";
import { VerifiedMediaFigure } from "@/components/environmental/VerifiedMediaFigure";
import { Badge, Button, Card, Input, Select } from "@/components/ui/primitives";
import { apiFetch } from "@/lib/api";
import { formatRawEnumLabel } from "@/lib/labels";

interface CommuteOption {
  mode_key: string;
  label: string;
  distance_km: number;
  estimated_minutes: number;
  time_estimate_basis: string;
  estimated_kg_co2e: number;
  avoided_vs_baseline_kg_co2e: number;
  emission_factor_kg_per_pkm: number;
  emission_factor_source: string;
  exposure_suitability: string;
  exposure_note: string;
  practical_availability: string;
}

interface CommuteComparison {
  distance_km: number;
  baseline_mode: string;
  baseline_kg_co2e: number;
  separation_notice: string;
  uncertainty_note: string;
  india_reference_context?: string;
  options: CommuteOption[];
  saved_record_id?: string | null;
}

interface CommuteHistoryItem {
  id: string;
  origin_label: string;
  destination_label: string;
  distance_km: number;
  selected_mode: string;
  avoided_kg_co2e: number;
  recorded_at: string;
}

export default function SmartCommutePage() {
  const { user, activeLocation, preferences } = useApp();
  const tCom = useTranslations("commute");
  const tCommon = useTranslations("common");
  const tLand = useTranslations("landing");
  const tExp = useTranslations("exposure");

  const [origin, setOrigin] = useState("Home");
  const [destination, setDestination] = useState("Workplace");
  const [distanceKm, setDistanceKm] = useState(10);
  const [baselineMode, setBaselineMode] = useState("private_car");
  const [loading, setLoading] = useState(false);
  const [comparison, setComparison] = useState<CommuteComparison | null>(null);
  const [history, setHistory] = useState<CommuteHistoryItem[]>([]);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadHistory = useCallback(async () => {
    if (!user) return;
    try {
      const res = await apiFetch<{ records: CommuteHistoryItem[] }>("/api/commute/history");
      setHistory(res.records || []);
    } catch {
      // ignore
    }
  }, [user]);

  useEffect(() => {
    if (!user) return;
    let active = true;
    apiFetch<{ records: CommuteHistoryItem[] }>("/api/commute/history")
      .then((res) => {
        if (active) setHistory(res.records || []);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [user]);

  const runComparison = async (selectedMode?: string) => {
    setLoading(true);
    setSavedNotice(null);
    setErrorMsg(null);
    try {
      const res = await apiFetch<CommuteComparison>("/api/commute/compare", {
        method: "POST",
        body: JSON.stringify({
          origin_label: origin,
          destination_label: destination,
          distance_km: Number(distanceKm),
          baseline_mode: baselineMode,
          selected_mode: selectedMode || null,
          latitude: activeLocation.latitude,
          longitude: activeLocation.longitude,
          save_record: Boolean(selectedMode),
          demo_mode: preferences.demo_mode_enabled,
        }),
      });
      setComparison(res);
      if (selectedMode && res.saved_record_id) {
        setSavedNotice(tCommon("saved"));
        await loadHistory();
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Could not complete commute comparison or save record.");
    } finally {
      setLoading(false);
    }
  };

  const runComparisonRef = React.useRef(false);
  useEffect(() => {
    if (runComparisonRef.current) return;
    runComparisonRef.current = true;
    runComparison();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeLocation.latitude, activeLocation.longitude]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">{tCom("title")}</h1>
        <p className="text-sm text-[var(--text-secondary)]">
          {tCom("subtitle", { city: activeLocation.city })}
        </p>
      </div>

      <Card elevation="raised" className="p-5">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            runComparison();
          }}
          className="grid gap-3 sm:grid-cols-5 items-end text-xs"
        >
          <div>
            <label htmlFor="commute-origin" className="block font-medium mb-1">{tCom("originLabel")}</label>
            <Input id="commute-origin" value={origin} onChange={(e) => setOrigin(e.target.value)} required />
          </div>
          <div>
            <label htmlFor="commute-destination" className="block font-medium mb-1">{tCom("destinationLabel")}</label>
            <Input id="commute-destination" value={destination} onChange={(e) => setDestination(e.target.value)} required />
          </div>
          <div>
            <label htmlFor="commute-distance" className="block font-medium mb-1">{tCom("distanceLabel")}</label>
            <Input
              id="commute-distance"
              type="number"
              min={0.5}
              max={500}
              step={0.5}
              value={distanceKm}
              onChange={(e) => setDistanceKm(Number(e.target.value))}
            />
          </div>
          <div>
            <label htmlFor="commute-baseline" className="block font-medium mb-1">{tCom("baselineLabel")}</label>
            <Select id="commute-baseline" value={baselineMode} onChange={(e) => setBaselineMode(e.target.value)}>
              <option value="private_car">{tLand("modeCar")}</option>
              <option value="ev_car">{tCom("modeEv")}</option>
              <option value="bus_local">{tLand("modeBus")}</option>
            </Select>
          </div>
          <Button type="submit" loading={loading}>
            <TrainFront className="h-4 w-4" aria-hidden="true" />
            <span>{tCom("compareBtn")}</span>
          </Button>
        </form>
      </Card>

      {savedNotice && (
        <div className="rounded-[8px] border border-[var(--accent)] bg-[var(--accent-soft)]/50 p-3 text-xs text-[var(--accent)]">
          {savedNotice}
        </div>
      )}

      {errorMsg && (
        <div
          role="alert"
          className="rounded-[8px] border border-[var(--danger)]/40 bg-[var(--danger)]/10 p-3 text-xs text-[var(--danger)] flex flex-wrap items-center justify-between gap-2"
        >
          <span className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{errorMsg}</span>
          </span>
          <Button size="sm" variant="outline" onClick={() => runComparison()}>
            {tCom("compareBtn")}
          </Button>
        </div>
      )}

      {comparison ? (
        <div className="space-y-5">
          <div className="rounded-[10px] border border-[var(--border)] bg-[var(--bg-surface)] p-3.5 text-xs text-[var(--text-secondary)] space-y-1.5">
            <div className="flex items-start gap-2">
              <Info className="h-4 w-4 shrink-0 text-[var(--accent)] mt-0.5" aria-hidden="true" />
              <span>{tCom("methodFactualNote")}</span>
            </div>
            {comparison.uncertainty_note && (
              <p className="ps-6 text-[11px] leading-relaxed">{comparison.uncertainty_note}</p>
            )}
            {comparison.india_reference_context && (
              <p className="ps-6 text-[11px] leading-relaxed text-[var(--text-primary)]">{comparison.india_reference_context}</p>
            )}
          </div>

          <Card elevation="base" className="p-5 space-y-4">
            <h2 className="text-sm font-semibold">{tCom("chartHeading", { km: String(comparison.distance_km) })}</h2>
            <div className="h-[240px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={comparison.options}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                  <XAxis
                    dataKey="label"
                    tick={{ fontSize: 10, fill: "var(--text-secondary)" }}
                    interval={0}
                    tickFormatter={(v: string) =>
                      String(v)
                        .split("(")[0]
                        .replace("Average ", "")
                        .replace("Urban Metro / Underground Rail", "Metro")
                        .replace("Light Rail / Suburban Rail", "Light Rail")
                        .replace("Battery Electric Car", "Electric Car")
                        .trim()
                    }
                  />
                  <YAxis tick={{ fontSize: 11, fill: "var(--text-secondary)" }} />
                  <Legend wrapperStyle={{ fontSize: "12px" }} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "var(--bg-overlay)",
                      borderColor: "var(--border-strong)",
                      borderRadius: "10px",
                      fontSize: "12px",
                    }}
                  />
                  <Bar dataKey="estimated_kg_co2e" name="Trip Emissions (kg CO₂e)" fill="var(--chart-pm25)" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="avoided_vs_baseline_kg_co2e" name="Avoided vs Baseline (kg CO₂e)" fill="var(--chart-pm10)" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
            <div className="overflow-x-auto rounded-[8px] border border-[var(--border)] text-xs">
              <table className="w-full text-start">
                <thead className="bg-[var(--bg-subtle)] text-[var(--text-secondary)]">
                  <tr>
                    <th className="p-2">{tLand("tableMode")}</th>
                    <th className="p-2">Trip kg CO₂e</th>
                    <th className="p-2">{tLand("tableAvoided")}</th>
                    <th className="p-2">Air Exposure</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border)]">
                  {comparison.options.map((o) => (
                    <tr key={o.mode_key}>
                      <td className="p-2 font-medium">{o.label}</td>
                      <td className="p-2 ltr-num font-mono">{o.estimated_kg_co2e} kg</td>
                      <td className="p-2 ltr-num font-mono">{o.avoided_vs_baseline_kg_co2e} kg</td>
                      <td className="p-2">{formatRawEnumLabel(o.exposure_suitability)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>

          <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
            {comparison.options.map((opt) => {
              const badAir = opt.exposure_suitability === "not_advised_due_to_air_quality";
              const unverifiedAir =
                opt.exposure_suitability === "environmental_data_unavailable" ||
                opt.exposure_suitability === "stale_environmental_data";
              const caution = opt.exposure_suitability === "caution_elevated_particulates" || unverifiedAir;
              return (
                <Card key={opt.mode_key} elevation="raised" className="p-4 flex flex-col justify-between gap-3 text-xs">
                  <div className="space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <h2 className="text-sm font-semibold">{opt.label}</h2>
                      <Badge variant={badAir ? "danger" : caution ? "warning" : "good"}>
                        {badAir ? (
                          <span className="inline-flex items-center gap-1">
                            <AlertTriangle className="h-3 w-3" aria-hidden="true" />
                            <span>{tExp("shiftIndoors")}</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1">
                            <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                            <span>{formatRawEnumLabel(opt.exposure_suitability)}</span>
                          </span>
                        )}
                      </Badge>
                    </div>
                    <div className="grid grid-cols-2 gap-2 rounded-[8px] border border-[var(--border)] bg-[var(--bg-subtle)] p-2.5 tabular-nums">
                      <div>
                        <div className="text-[11px] text-[var(--text-secondary)]">CO₂e</div>
                        <div className="ltr-num font-mono font-semibold">{opt.estimated_kg_co2e} kg</div>
                      </div>
                      <div>
                        <div className="text-[11px] text-[var(--text-secondary)]">{tLand("tableAvoided")}</div>
                        <div className="ltr-num font-mono font-semibold text-[var(--accent)]">
                          {opt.avoided_vs_baseline_kg_co2e} kg
                        </div>
                      </div>
                    </div>
                    <p className="text-[var(--text-secondary)]">{opt.exposure_note}</p>
                  </div>

                  <Button
                    size="sm"
                    variant={badAir ? "outline" : "primary"}
                    onClick={() => runComparison(opt.mode_key)}
                    disabled={loading}
                  >
                    {tCommon("save")} · {opt.label}
                  </Button>
                </Card>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="grid gap-5 lg:grid-cols-12 items-center">
          <Card elevation="base" className="lg:col-span-7 p-6 space-y-3 text-xs">
            <h2 className="text-sm font-semibold">{tLand("commuteTitle")}</h2>
            <p className="leading-relaxed text-[var(--text-secondary)]">
              {tCom("subtitle", { city: activeLocation.city })}
            </p>
            <div className="grid grid-cols-3 gap-2 pt-1 tabular-nums">
              <div className="rounded-[8px] border border-[var(--border)] bg-[var(--bg-subtle)]/60 p-2.5">
                <div className="text-[11px] text-[var(--text-secondary)]">{tLand("modeMetro")}</div>
                <div className="ltr-num font-mono font-semibold text-[var(--accent)]">0.007 kg/pkm</div>
              </div>
              <div className="rounded-[8px] border border-[var(--border)] bg-[var(--bg-subtle)]/60 p-2.5">
                <div className="text-[11px] text-[var(--text-secondary)]">{tLand("modeBus")}</div>
                <div className="ltr-num font-mono font-semibold">0.102 kg/pkm</div>
              </div>
              <div className="rounded-[8px] border border-[var(--border)] bg-[var(--bg-subtle)]/60 p-2.5">
                <div className="text-[11px] text-[var(--text-secondary)]">{tLand("modeCar")}</div>
                <div className="ltr-num font-mono font-semibold">0.166 kg/pkm</div>
              </div>
            </div>
          </Card>
          <div className="lg:col-span-5">
            <VerifiedMediaFigure slug="metro-transit" aspectClass="aspect-[16/9]" />
          </div>
        </div>
      )}

      <Card elevation="base" className="p-5 space-y-3">
        <h2 className="text-sm font-semibold">{tCom("title")} ({history.length})</h2>
        {history.length === 0 ? (
          <p className="text-xs text-[var(--text-secondary)]">{tCommon("notAvailable")}</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-start text-xs tabular-nums">
              <thead className="bg-[var(--bg-subtle)] text-[var(--text-secondary)]">
                <tr>
                  <th className="p-2.5">{tLand("tableMode")}</th>
                  <th className="p-2.5">km</th>
                  <th className="p-2.5">{tLand("tableAvoided")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border)]">
                {history.map((h) => (
                  <tr key={h.id}>
                    <td className="p-2.5 font-medium">{h.origin_label} → {h.destination_label} ({h.selected_mode})</td>
                    <td className="ltr-num p-2.5 font-mono">{h.distance_km} km</td>
                    <td className="ltr-num p-2.5 font-mono text-[var(--accent)]">{h.avoided_kg_co2e} kg CO₂e</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
