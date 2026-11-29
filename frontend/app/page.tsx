"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  Clock,
  Cpu,
  Database,
  ExternalLink,
  Home,
  Layers,
  MessageSquareText,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  TrainFront,
  Wind,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { useApp } from "@/components/providers";
import { PublicHeader } from "@/components/layout/PublicHeader";
import { PublicFooter } from "@/components/layout/PublicFooter";
import { AtmosphereBackground } from "@/components/atmosphere/AtmosphereBackground";
import { LocationPicker } from "@/components/environmental/LocationPicker";
import { RadialAqiInstrument } from "@/components/environmental/RadialAqiInstrument";
import { PollutantSparkTiles } from "@/components/environmental/PollutantSparkTiles";
import { VerifiedMediaFigure } from "@/components/environmental/VerifiedMediaFigure";
import { BandShadedTrendChart } from "@/components/charts/BandShadedTrendChart";
import { InversionLayer3D } from "@/components/three/InversionLayer3D";
import { RoomVolume3D } from "@/components/three/RoomVolume3D";
import { Badge, Button, Card } from "@/components/ui/primitives";
import { apiFetch, setStoredToken } from "@/lib/api";
import { formatRelativeMinutes } from "@/lib/utils";

export default function HomePage() {
  const router = useRouter();
  const tLand = useTranslations("landing");
  const tCommon = useTranslations("common");
  const tEnums = useTranslations("enums");
  const tAq = useTranslations("airQuality");

  const {
    preferences,
    activeLocation,
    envBundle,
    envLoading,
    refreshEnvironment,
    refreshProfile,
  } = useApp();

  const [demoLoading, setDemoLoading] = useState(false);
  const [routineStep, setRoutineStep] = useState(0);
  const [cadrArea, setCadrArea] = useState(180);
  const [cadrHeight, setCadrHeight] = useState(9);
  const [assistantDemoIdx, setAssistantDemoIdx] = useState(0);
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  const ROUTINE_STEPS = [
    {
      key: "morning",
      num: 1,
      time: "06:30–09:00",
      title: tLand("routine1Title"),
      guidance: tLand("routine1Guidance"),
      checklist: [tLand("routine1Check1"), tLand("routine1Check2")],
    },
    {
      key: "midday",
      num: 2,
      time: "12:00–16:00",
      title: tLand("routine2Title"),
      guidance: tLand("routine2Guidance"),
      checklist: [tLand("routine2Check1"), tLand("routine2Check2")],
    },
    {
      key: "evening",
      num: 3,
      time: "17:30–20:30",
      title: tLand("routine3Title"),
      guidance: tLand("routine3Guidance"),
      checklist: [tLand("routine3Check1"), tLand("routine3Check2")],
    },
    {
      key: "night",
      num: 4,
      time: "21:30–06:00",
      title: tLand("routine4Title"),
      guidance: tLand("routine4Guidance"),
      checklist: [tLand("routine4Check1"), tLand("routine4Check2")],
    },
  ];

  const ASSISTANT_DEMOS = [
    {
      id: "walk",
      label: tLand("demo1Label"),
      prompt: tLand("demo1Prompt"),
      answer: tLand("demo1Answer"),
      citation: tLand("demo1Cite"),
    },
    {
      id: "ventilation",
      label: tLand("demo2Label"),
      prompt: tLand("demo2Prompt"),
      answer: tLand("demo2Answer"),
      citation: tLand("demo2Cite"),
    },
    {
      id: "safety",
      label: tLand("demo3Label"),
      prompt: tLand("demo3Prompt"),
      answer: tLand("demo3Answer"),
      citation: tLand("demo3Cite"),
    },
  ];

  const FAQ_ITEMS = [
    { q: tLand("faq1Q"), a: tLand("faq1A") },
    { q: tLand("faq2Q"), a: tLand("faq2A") },
    { q: tLand("faq3Q"), a: tLand("faq3A") },
    { q: tLand("faq4Q"), a: tLand("faq4A") },
  ];

  const cur = envBundle?.current;
  const activeIndex =
    preferences.aqi_standard === "cpcb_india"
      ? cur?.indices?.cpcb_official?.eligible
        ? cur.indices.cpcb_official
        : cur?.indices?.cpcb_indicative
      : cur?.indices?.us_epa;

  const cadrRecommended = Math.round((cadrArea * cadrHeight * 4.875) / 60);

  const enterDemoWorkspace = async (dest: string) => {
    setDemoLoading(true);
    try {
      const res = await apiFetch<{ access_token: string }>("/api/auth/demo-session", {
        method: "POST",
      });
      setStoredToken(res.access_token);
      await refreshProfile();
      router.push(dest);
    } catch {
      router.push("/login");
    } finally {
      setDemoLoading(false);
    }
  };

  const activeRoutine = ROUTINE_STEPS[routineStep];
  const activeDemo = ASSISTANT_DEMOS[assistantDemoIdx];

  const kindKey =
    cur?.is_demo || cur?.data_kind === "demo_fixture"
      ? "demo_fixture"
      : cur?.data_kind === "station_measurement"
        ? "station_measurement"
        : cur?.data_kind === "community_sensor"
          ? "community_sensor"
          : "modeled_forecast";

  const liveChipLabel = cur
    ? cur.is_demo
      ? tLand("demoChip")
      : tLand("liveChip", {
          provider: cur.provider_label,
          kind: tEnums(kindKey),
          relativeTime: formatRelativeMinutes(cur.observed_at, preferences.language),
        })
    : tLand("connectingFeed");

  return (
    <div className="flex min-h-screen flex-col">
      <PublicHeader overHero />

      <main className="flex-1">
        {/* 1. FULL-BLEED ATMOSPHERIC HERO + INSTRUMENT */}
        <section className="relative overflow-hidden border-b border-[var(--border)] pt-16">
          <AtmosphereBackground variant="hero" />

          <div className="relative z-10 mx-auto max-w-[1280px] px-4 py-14 sm:px-6 lg:py-20">
            <div className="grid gap-10 lg:grid-cols-12 lg:items-center">
              <div className="lg:col-span-6 space-y-6">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center rounded-[6px] border border-white/25 bg-white/12 px-2.5 py-0.5 text-xs font-medium text-[#F8F6F1] backdrop-blur-xs">
                    {tLand("kickerPrimary")}
                  </span>
                  <span className="inline-flex items-center rounded-[6px] border border-white/20 bg-black/25 px-2.5 py-0.5 text-xs font-medium text-[#F8F6F1]/90 backdrop-blur-xs">
                    {tLand("kickerStandard")}
                  </span>
                </div>

                <h1 className="type-display text-[#F8F6F1] drop-shadow-xs">
                  {tLand("heroTitle")}
                </h1>

                <p className="max-w-xl text-base leading-relaxed text-[#F8F6F1]/88">
                  {tLand("heroSubtitle")}
                </p>

                <div className="flex flex-wrap items-center gap-3">
                  <Link
                    href="/dashboard"
                    className="inline-flex h-11 items-center gap-2 rounded-[8px] bg-[var(--accent)] px-5 text-sm font-medium text-[var(--on-accent)] shadow-sm hover:bg-[var(--accent-hover)]"
                  >
                    <span>{tLand("ctaGuestWorkspace")}</span>
                    <ArrowRight className="rtl-flip h-4 w-4" aria-hidden="true" />
                  </Link>
                  <Link
                    href="/register"
                    className="inline-flex h-11 items-center gap-1.5 rounded-[8px] border border-white/25 bg-[var(--bg-raised)]/92 px-4 text-sm font-medium text-[var(--text-primary)] hover:bg-[var(--bg-raised)]"
                  >
                    <span>{tLand("ctaStartFree")}</span>
                  </Link>
                  <Link
                    href="/features"
                    className="inline-flex h-11 items-center gap-1.5 px-2.5 text-xs font-medium text-[#F8F6F1] underline underline-offset-4 hover:text-[#9FC8E8]"
                  >
                    <span>{tLand("ctaExploreModules")}</span>
                    <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                </div>

                <Card elevation="raised" className="p-4 bg-[var(--bg-raised)]/96 backdrop-blur-sm space-y-2.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-[var(--text-primary)]">
                      {tLand("activeCityLabel", { city: activeLocation.city })}
                    </span>
                    <span className="ltr-num font-mono text-[11px] text-[var(--text-secondary)]">
                      {activeLocation.latitude.toFixed(2)}N, {activeLocation.longitude.toFixed(2)}E
                    </span>
                  </div>
                  <LocationPicker />
                </Card>

                <p className="text-xs text-[#F8F6F1]/80">{tLand("sourcesLine")}</p>
              </div>

              <div className="lg:col-span-6">
                <Card elevation="raised" className="p-5 sm:p-6 bg-[var(--bg-raised)]/96 border-[var(--border)] backdrop-blur-md space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] pb-3">
                    <div className="inline-flex items-center gap-2 text-xs font-medium text-[var(--text-primary)]">
                      <span
                        className={`h-2 w-2 rounded-full ${
                          cur?.is_demo ? "bg-[var(--warning)]" : "bg-[var(--accent)]"
                        }`}
                      />
                      <span>{liveChipLabel}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => refreshEnvironment(true)}
                      disabled={envLoading}
                      className="inline-flex items-center gap-1 rounded-[6px] border border-[var(--border)] bg-[var(--bg-subtle)] px-2.5 py-1 text-[11px] font-medium text-[var(--text-primary)] hover:bg-[var(--accent-soft)]"
                      aria-label={tCommon("refresh")}
                    >
                      <RefreshCw className={`h-3 w-3 ${envLoading ? "animate-spin" : ""}`} aria-hidden="true" />
                      <span>{tCommon("refresh")}</span>
                    </button>
                  </div>

                  {cur ? (
                    <RadialAqiInstrument
                      block={activeIndex}
                      observation={cur}
                      standardLabel={
                        preferences.aqi_standard === "cpcb_india"
                          ? tAq("cpcbStd")
                          : tAq("epaStd")
                      }
                      whoMultiple={cur.who_2021_exceedances?.find((x) => x.pollutant === "PM2.5")?.multiple_of_guideline}
                    />
                  ) : (
                    <div className="rounded-[10px] border border-dashed border-[var(--border-strong)] p-6 text-sm text-[var(--text-secondary)] space-y-2">
                      <p>{envBundle?.unavailable_reason || tCommon("loading")}</p>
                      {!envLoading && (
                        <Button size="sm" onClick={() => refreshEnvironment(true)}>
                          {tCommon("retry")}
                        </Button>
                      )}
                    </div>
                  )}
                </Card>
              </div>
            </div>
          </div>
        </section>

        {/* 2. INTERACTIVE 3D TEMPERATURE INVERSION */}
        <section className="relative overflow-hidden mx-auto max-w-[1280px] px-4 py-14 sm:px-6">
          <AtmosphereBackground
            variant="section"
            bandOverride="poor"
            showCaption={false}
            className="opacity-20 rounded-[20px]"
          />
          <div className="relative z-10 grid gap-8 lg:grid-cols-12 lg:items-center">
            <div className="lg:col-span-5 space-y-4">
              <div className="type-kicker text-[var(--accent)]">{tLand("inversionKicker")}</div>
              <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">
                {tLand("inversionTitle")}
              </h2>
              <p className="text-sm leading-relaxed text-[var(--text-secondary)]">
                {tLand("inversionDesc")}
              </p>
              <div className="rounded-[10px] border border-[var(--border)] bg-[var(--bg-surface)] p-3.5 text-xs text-[var(--text-secondary)]">
                {tLand("inversionNote")}
              </div>
            </div>
            <div className="lg:col-span-7">
              <InversionLayer3D liveBoundary={cur?.atmospheric_boundary} />
            </div>
          </div>
        </section>

        {/* 3. TELEMETRY BENCH */}
        <section className="border-y border-[var(--border)] bg-[var(--bg-surface)]/75">
          <div className="mx-auto max-w-[1280px] px-4 py-14 sm:px-6 space-y-6">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <div className="type-kicker text-[var(--accent)]">{tLand("trajectoryKicker")}</div>
                <h2 className="mt-1 text-2xl font-semibold tracking-tight">
                  {tLand("trajectoryTitle")}
                </h2>
              </div>
              <Link
                href="/login"
                className="inline-flex h-9 items-center gap-1.5 rounded-[8px] border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3.5 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
              >
                <span>{tLand("trajectoryLink")}</span>
                <ArrowRight className="rtl-flip h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>

            <PollutantSparkTiles observation={cur} history={envBundle?.history || []} />

            <Card elevation="raised" className="p-5 sm:p-6">
              <BandShadedTrendChart
                data={envBundle?.history || []}
                loading={envLoading}
                title={tLand("trajectoryChartTitle", { city: activeLocation.city })}
                emptyMessage={tCommon("offlineNotice")}
              />
            </Card>
          </div>
        </section>

        {/* 4. 4-STEP DAILY ROUTINE STEPPER */}
        <section className="mx-auto max-w-[1280px] px-4 py-14 sm:px-6 space-y-6">
          <div className="max-w-2xl space-y-2">
            <div className="type-kicker text-[var(--accent)]">{tLand("routineKicker")}</div>
            <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">
              {tLand("routineTitle")}
            </h2>
          </div>

          <div className="grid gap-6 lg:grid-cols-12">
            <div className="lg:col-span-5 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-1">
              {ROUTINE_STEPS.map((st, idx) => (
                <button
                  key={st.key}
                  type="button"
                  onClick={() => setRoutineStep(idx)}
                  className={`rounded-[12px] border p-4 text-start transition-colors ${
                    routineStep === idx
                      ? "border-[var(--accent)] bg-[var(--accent-soft)]/50"
                      : "border-[var(--border)] bg-[var(--bg-surface)] hover:bg-[var(--bg-subtle)]"
                  }`}
                >
                  <div className="flex items-center justify-between text-[11px] font-mono text-[var(--text-secondary)]">
                    <span>{tLand("stepPrefix", { num: st.num })}</span>
                    <span className="ltr-num">{st.time}</span>
                  </div>
                  <div className="mt-1 text-sm font-semibold text-[var(--text-primary)]">{st.title}</div>
                </button>
              ))}
            </div>

            <Card elevation="raised" className="lg:col-span-7 p-6 flex flex-col justify-between gap-6">
              <div className="space-y-4">
                <div className="flex items-center gap-2 text-xs font-mono text-[var(--accent)]">
                  <Clock className="h-4 w-4" aria-hidden="true" />
                  <span>{tLand("windowLabel", { time: activeRoutine.time })}</span>
                </div>
                <h3 className="text-xl font-semibold text-[var(--text-primary)]">{activeRoutine.title}</h3>
                <p className="text-sm leading-relaxed text-[var(--text-secondary)]">{activeRoutine.guidance}</p>

                <ul className="space-y-2 pt-2">
                  {activeRoutine.checklist.map((item) => (
                    <li
                      key={item}
                      className="flex items-start gap-2.5 rounded-[8px] border border-[var(--border)] bg-[var(--bg-surface)] p-3 text-xs text-[var(--text-primary)]"
                    >
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent)]" aria-hidden="true" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border)] pt-4">
                <span className="text-xs text-[var(--text-secondary)]">{tLand("tailoredNote")}</span>
                <Button size="sm" onClick={() => enterDemoWorkspace("/dashboard/daily-plan")} loading={demoLoading}>
                  {tLand("openDailyPlanner")}
                </Button>
              </div>
            </Card>
          </div>
        </section>

        {/* 5. INDOOR FILTRATION */}
        <section className="border-y border-[var(--border)] bg-[var(--bg-surface)]/80">
          <div className="mx-auto max-w-[1280px] px-4 py-14 sm:px-6">
            <div className="grid gap-8 lg:grid-cols-12 lg:items-center">
              <div className="lg:col-span-5 space-y-4">
                <VerifiedMediaFigure
                  slug="indoor-living"
                  caption={tLand("indoorCaption")}
                  aspectClass="aspect-[4/3]"
                />
                <div className="space-y-1">
                  <h3 className="text-base font-semibold text-[var(--text-primary)]">
                    {tLand("indoorTitle")}
                  </h3>
                  <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
                    {tLand("indoorDesc")}
                  </p>
                </div>
              </div>

              <Card elevation="raised" className="lg:col-span-7 p-6 space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-sm font-semibold">
                    <Home className="h-4 w-4 text-[var(--accent)]" aria-hidden="true" />
                    <span>{tLand("cadrCalcTitle")}</span>
                  </div>
                  <Badge variant="accent">{tLand("targetAchBadge")}</Badge>
                </div>

                <div className="grid gap-4 sm:grid-cols-3">
                  <div>
                    <label htmlFor="landing-area" className="text-xs font-medium text-[var(--text-secondary)]">
                      {tLand("roomArea")}
                    </label>
                    <input
                      id="landing-area"
                      type="number"
                      min={40}
                      max={2000}
                      value={cadrArea}
                      onChange={(e) => setCadrArea(Math.max(40, Number(e.target.value) || 40))}
                      className="ltr-num mt-1.5 h-10 w-full rounded-[8px] border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 font-mono text-sm tabular-nums"
                    />
                  </div>
                  <div>
                    <label htmlFor="landing-height" className="text-xs font-medium text-[var(--text-secondary)]">
                      {tLand("ceilingHeight")}
                    </label>
                    <input
                      id="landing-height"
                      type="number"
                      min={6}
                      max={20}
                      value={cadrHeight}
                      onChange={(e) => setCadrHeight(Math.max(6, Number(e.target.value) || 8))}
                      className="ltr-num mt-1.5 h-10 w-full rounded-[8px] border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 font-mono text-sm tabular-nums"
                    />
                  </div>
                  <div className="rounded-[10px] border border-[var(--border)] bg-[var(--accent-soft)]/50 px-3.5 py-2">
                    <div className="text-[11px] font-medium text-[var(--text-secondary)]">
                      {tLand("minSmokeCadr")}
                    </div>
                    <div className="ltr-num mt-0.5 font-mono text-xl font-semibold text-[var(--accent)] tabular-nums">
                      {tLand("cadrUnits", { val: cadrRecommended })}
                    </div>
                  </div>
                </div>

                <RoomVolume3D
                  roomName="Bedroom"
                  areaSqft={cadrArea}
                  ceilingHeightFt={cadrHeight}
                  hasPurifier
                  purifierCadrCfm={cadrRecommended}
                />
              </Card>
            </div>
          </div>
        </section>

        {/* 6. GROUNDED ASSISTANT DEMO */}
        <section className="mx-auto max-w-[1280px] px-4 py-14 sm:px-6">
          <div className="grid gap-8 lg:grid-cols-12">
            <div className="lg:col-span-5 space-y-4">
              <div className="type-kicker text-[var(--accent)]">{tLand("assistantKicker")}</div>
              <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">
                {tLand("assistantTitle")}
              </h2>
              <p className="text-sm leading-relaxed text-[var(--text-secondary)]">
                {tLand("assistantDesc")}
              </p>
              <div className="space-y-2 pt-2">
                {ASSISTANT_DEMOS.map((item, idx) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setAssistantDemoIdx(idx)}
                    className={`flex w-full items-center justify-between rounded-[10px] border px-3.5 py-2.5 text-start text-xs font-medium transition-colors ${
                      assistantDemoIdx === idx
                        ? "border-[var(--accent)] bg-[var(--accent-soft)]/50 text-[var(--accent)]"
                        : "border-[var(--border)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
                    }`}
                  >
                    <span>{item.label}</span>
                    <MessageSquareText className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  </button>
                ))}
              </div>
            </div>

            <Card elevation="raised" className="lg:col-span-7 p-6 space-y-4">
              <div className="flex items-center justify-between border-b border-[var(--border)] pb-3 text-xs">
                <span className="font-mono font-semibold text-[var(--text-primary)]">
                  {tLand("transcriptPreview")}
                </span>
                <Badge variant="outline">{tLand("schemaCitedBadge")}</Badge>
              </div>
              <div className="rounded-[10px] border border-[var(--border)] bg-[var(--bg-subtle)] p-3.5 text-xs">
                <div className="font-semibold text-[var(--text-secondary)]">
                  {tLand("householdPromptLabel")}
                </div>
                <p className="mt-1 text-sm text-[var(--text-primary)]">{activeDemo.prompt}</p>
              </div>
              <div className="rounded-[10px] border border-[var(--border-strong)] bg-[var(--bg-surface)] p-4 text-xs space-y-3">
                <div className="flex items-center gap-1.5 font-semibold text-[var(--accent)]">
                  <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{tLand("headlineCta")}</span>
                </div>
                <p className="text-sm leading-relaxed text-[var(--text-primary)]">{activeDemo.answer}</p>
                <div className="rounded-[6px] bg-[var(--bg-subtle)] px-2.5 py-1.5 font-mono text-[11px] text-[var(--text-secondary)]">
                  {tLand("citationsPrefix")}: {activeDemo.citation}
                </div>
              </div>
            </Card>
          </div>
        </section>

        {/* 7. CLEAN MOBILITY */}
        <section className="border-y border-[var(--border)] bg-[var(--bg-surface)]/80">
          <div className="mx-auto max-w-[1280px] px-4 py-14 sm:px-6 space-y-6">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div className="max-w-xl">
                <div className="type-kicker text-[var(--accent)]">{tLand("commuteKicker")}</div>
                <h2 className="mt-1 text-2xl font-semibold tracking-tight">{tLand("commuteTitle")}</h2>
              </div>
              <Button size="sm" variant="outline" onClick={() => enterDemoWorkspace("/dashboard/commute")}>
                {tLand("runCustomTrip")}
              </Button>
            </div>

            <div className="grid gap-6 lg:grid-cols-12 items-start">
              <div className="lg:col-span-7 overflow-hidden rounded-[12px] border border-[var(--border-strong)] bg-[var(--bg-surface)]">
                <table className="w-full text-start text-xs tabular-nums">
                  <thead className="bg-[var(--bg-subtle)] text-[var(--text-secondary)]">
                    <tr>
                      <th className="p-3.5">{tLand("tableMode")}</th>
                      <th className="p-3.5">{tLand("tableCo2e")}</th>
                      <th className="p-3.5">{tLand("tableAvoided")}</th>
                      <th className="p-3.5">{tLand("tableCaveat")}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border)]">
                    <tr>
                      <td className="p-3.5 font-semibold">{tLand("modeCar")}</td>
                      <td className="ltr-num p-3.5 font-mono">1.66 kg</td>
                      <td className="p-3.5 font-mono">{tLand("baselineTag")}</td>
                      <td className="p-3.5 text-[var(--text-secondary)]">{tLand("caveatCar")}</td>
                    </tr>
                    <tr>
                      <td className="p-3.5 font-semibold text-[var(--accent)]">{tLand("modeMetro")}</td>
                      <td className="ltr-num p-3.5 font-mono">0.07 kg</td>
                      <td className="ltr-num p-3.5 font-mono font-semibold text-[var(--aqi-good)]">1.59 kg saved</td>
                      <td className="p-3.5 text-[var(--text-secondary)]">{tLand("caveatMetro")}</td>
                    </tr>
                    <tr>
                      <td className="p-3.5 font-semibold">{tLand("modeBus")}</td>
                      <td className="ltr-num p-3.5 font-mono">1.02 kg</td>
                      <td className="ltr-num p-3.5 font-mono text-[var(--aqi-good)]">0.64 kg saved</td>
                      <td className="p-3.5 text-[var(--text-secondary)]">{tLand("caveatBus")}</td>
                    </tr>
                    <tr>
                      <td className="p-3.5 font-semibold">{tLand("modeCycle")}</td>
                      <td className="ltr-num p-3.5 font-mono">0.00 kg</td>
                      <td className="ltr-num p-3.5 font-mono font-semibold text-[var(--aqi-good)]">1.66 kg saved</td>
                      <td className="p-3.5 text-[var(--warning)]">{tLand("caveatCycle")}</td>
                    </tr>
                  </tbody>
                </table>
              </div>

              <div className="lg:col-span-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-1">
                <VerifiedMediaFigure slug="metro-transit" aspectClass="aspect-[16/9]" />
                <VerifiedMediaFigure slug="tree-lined-street" aspectClass="aspect-[16/9]" />
              </div>
            </div>
          </div>
        </section>

        {/* 8. THREE LEDGERS */}
        <section className="mx-auto max-w-[1280px] px-4 py-14 sm:px-6">
          <div className="grid gap-8 lg:grid-cols-12 items-center">
            <div className="lg:col-span-5">
              <VerifiedMediaFigure slug="rooftop-solar" aspectClass="aspect-[4/3]" />
            </div>

            <div className="lg:col-span-7 space-y-4">
              <div className="type-kicker text-[var(--accent)]">{tLand("boundariesKicker")}</div>
              <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">
                {tLand("boundariesTitle")}
              </h2>
              <div className="grid gap-3">
                <Card elevation="raised" className="p-4 flex items-start gap-3">
                  <Wind className="mt-0.5 h-5 w-5 shrink-0 text-[var(--accent)]" aria-hidden="true" />
                  <div>
                    <h3 className="text-sm font-semibold">{tLand("ledger1Title")}</h3>
                    <p className="mt-0.5 text-xs text-[var(--text-secondary)]">{tLand("ledger1Desc")}</p>
                  </div>
                </Card>
                <Card elevation="raised" className="p-4 flex items-start gap-3">
                  <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-[var(--accent)]" aria-hidden="true" />
                  <div>
                    <h3 className="text-sm font-semibold">{tLand("ledger2Title")}</h3>
                    <p className="mt-0.5 text-xs text-[var(--text-secondary)]">{tLand("ledger2Desc")}</p>
                  </div>
                </Card>
                <Card elevation="raised" className="p-4 flex items-start gap-3">
                  <TrainFront className="mt-0.5 h-5 w-5 shrink-0 text-[var(--warning)]" aria-hidden="true" />
                  <div>
                    <h3 className="text-sm font-semibold">{tLand("ledger3Title")}</h3>
                    <p className="mt-0.5 text-xs text-[var(--text-secondary)]">{tLand("ledger3Desc")}</p>
                  </div>
                </Card>
              </div>
            </div>
          </div>
        </section>

        {/* 9. PIPELINE */}
        <section className="border-y border-[var(--border)] bg-[var(--bg-surface)]/80">
          <div className="mx-auto max-w-[1280px] px-4 py-12 sm:px-6 space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-xl font-semibold tracking-tight">{tLand("pipelineTitle")}</h2>
              <Link href="/how-it-works" className="text-xs font-medium text-[var(--accent)] hover:underline">
                {tLand("readMethodology")}
              </Link>
            </div>
            <div className="grid gap-3 md:grid-cols-4">
              {[
                { icon: Database, step: tLand("pipe1Title"), desc: tLand("pipe1Desc") },
                { icon: Layers, step: tLand("pipe2Title"), desc: tLand("pipe2Desc") },
                { icon: Cpu, step: tLand("pipe3Title"), desc: tLand("pipe3Desc") },
                { icon: ShieldCheck, step: tLand("pipe4Title"), desc: tLand("pipe4Desc") },
              ].map((s) => {
                const Icon = s.icon;
                return (
                  <Card key={s.step} elevation="base" className="p-4 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-xs font-semibold text-[var(--accent)]">{s.step}</span>
                      <Icon className="h-4 w-4 text-[var(--text-secondary)]" aria-hidden="true" />
                    </div>
                    <p className="text-xs leading-relaxed text-[var(--text-secondary)]">{s.desc}</p>
                  </Card>
                );
              })}
            </div>
          </div>
        </section>

        {/* 10. TRANSPARENCY */}
        <section className="mx-auto max-w-[1280px] px-4 py-14 sm:px-6">
          <div className="grid gap-8 lg:grid-cols-12 items-center">
            <div className="lg:col-span-7 space-y-4">
              <div className="type-kicker text-[var(--accent)]">{tLand("transparencyKicker")}</div>
              <h2 className="text-2xl font-semibold tracking-tight">{tLand("transparencyTitle")}</h2>
              <p className="text-sm leading-relaxed text-[var(--text-secondary)]">
                {tLand("transparencyBody")}
              </p>
              <div className="flex flex-wrap gap-2">
                <Link
                  href="/credits"
                  className="inline-flex h-9 items-center rounded-[8px] border border-[var(--border-strong)] bg-[var(--bg-surface)] px-4 text-xs font-medium hover:bg-[var(--bg-subtle)]"
                >
                  {tLand("creditsBtn")}
                </Link>
                <Link
                  href="/learn"
                  className="inline-flex h-9 items-center rounded-[8px] border border-[var(--border-strong)] bg-[var(--bg-surface)] px-4 text-xs font-medium hover:bg-[var(--bg-subtle)]"
                >
                  {tLand("learnBtn")}
                </Link>
              </div>
            </div>
            <div className="lg:col-span-5">
              <VerifiedMediaFigure slug="delhi-smog-skyline" aspectClass="aspect-[16/9]" />
            </div>
          </div>
        </section>

        {/* 11. FAQ & FINAL CTA */}
        <section className="border-t border-[var(--border)] bg-[var(--bg-surface)]/80">
          <div className="mx-auto max-w-[1000px] px-4 py-14 sm:px-6 space-y-10">
            <div className="space-y-4">
              <h2 className="text-2xl font-semibold tracking-tight">{tLand("faqTitle")}</h2>
              <div className="space-y-2.5">
                {FAQ_ITEMS.map((item, idx) => {
                  const open = openFaq === idx;
                  return (
                    <div
                      key={item.q}
                      className="overflow-hidden rounded-[12px] border border-[var(--border)] bg-[var(--bg-surface)]"
                    >
                      <button
                        type="button"
                        onClick={() => setOpenFaq(open ? null : idx)}
                        aria-expanded={open}
                        className="flex w-full items-center justify-between gap-4 p-4 text-start text-sm font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
                      >
                        <span>{item.q}</span>
                        <ChevronDown
                          className={`h-4 w-4 shrink-0 transition-transform ${open ? "rotate-180" : ""}`}
                          aria-hidden="true"
                        />
                      </button>
                      {open && (
                        <div className="border-t border-[var(--border)] px-4 py-3 text-sm leading-relaxed text-[var(--text-secondary)]">
                          {item.a}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            <Card elevation="raised" className="p-6 sm:p-8 flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
              <div className="space-y-1.5 max-w-xl">
                <h3 className="text-lg font-semibold text-[var(--text-primary)]">
                  {tLand("finalCtaTitle")}
                </h3>
                <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
                  {tLand("finalCtaDesc")}
                </p>
              </div>
              <div className="flex flex-wrap gap-2.5">
                <Link
                  href="/register"
                  className="inline-flex h-10 items-center rounded-[8px] bg-[var(--accent)] px-5 text-sm font-medium text-[var(--on-accent)] hover:bg-[var(--accent-hover)]"
                >
                  {tLand("createLiveAccount")}
                </Link>
                <Button variant="outline" onClick={() => enterDemoWorkspace("/dashboard")} loading={demoLoading}>
                  {tLand("demoBtn")}
                </Button>
              </div>
            </Card>
          </div>
        </section>
      </main>

      <PublicFooter />
    </div>
  );
}
