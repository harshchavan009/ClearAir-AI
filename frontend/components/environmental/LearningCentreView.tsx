"use client";

import React, { useEffect, useState } from "react";
import { BookOpen, CheckCircle2, ExternalLink } from "lucide-react";
import { useTranslations } from "next-intl";
import { InversionLayer3D } from "@/components/three/InversionLayer3D";
import { VerifiedMediaFigure } from "@/components/environmental/VerifiedMediaFigure";
import { apiFetch } from "@/lib/api";
import { formatRawEnumLabel } from "@/lib/labels";
import { Badge, Card, ProgressBar } from "@/components/ui/primitives";
import { useApp } from "@/components/providers";

interface SourceItem {
  id: string;
  slug: string;
  title: string;
  publisher: string;
  source_url: string;
  license_info: string;
  retrieved_at: string;
  topic: string;
  summary: string;
  content_markdown: string;
}

const GUIDE_SECTIONS = [
  {
    id: "aqi",
    title: "What is AQI (CPCB vs US EPA)?",
    points: [
      "AQI translates raw pollutant concentrations onto calibrated 0 to 500 scales.",
      "India CPCB NAQI defines 6 bands: Good (0-50), Satisfactory (51-100), Moderately Polluted (101-200), Poor (201-300), Very Poor (301-400), Severe (401-500).",
      "Official CPCB AQI requires at least 3 pollutants (including PM2.5 or PM10) on verified 24h / 8h averages.",
    ],
  },
  {
    id: "pm",
    title: "PM2.5, PM10, NO2, O3, SO2, and CO",
    points: [
      "PM2.5 (<= 2.5 micrometers) penetrates deep into alveoli from engines, coal power, and secondary winter haze.",
      "PM10 captures coarser construction and road-dust resuspension.",
      "NO2 traces fresh vehicle exhaust; O3 peaks during sunlit photochemical afternoons; SO2 reflects coal/oil combustion.",
    ],
  },
  {
    id: "winter-smog",
    title: "Winter Smog & Temperature Inversion",
    points: [
      "Clear winter nights cool street air below warmer air aloft, locking emissions near breathing level.",
      "Midday solar heating expands vertical mixing temporarily between late morning and mid-afternoon.",
    ],
  },
  {
    id: "indoor-filtration",
    title: "Indoor Air, Clean Household Energy & HEPA Filtration",
    points: [
      "People spend ~90% of time indoors, where cooking smoke, incense, and infiltration can amplify particulate levels.",
      "Size portable True HEPA purifiers using US EPA's ~4.875 ACH volume formula.",
      "Avoid burning candles/incense during haze peaks and vent kitchen exhaust outside.",
    ],
  },
  {
    id: "commute-impact",
    title: "Sustainable Transportation & Environmental Impact",
    points: [
      "Shifting solo car commutes (UK DESNZ 2024 factors) to metro rail cuts per-trip carbon emissions steeply.",
      "Track kg CO2e saved separately from personal inhaled pollution exposure.",
    ],
  },
];

export function LearningCentreView() {
  const { envBundle } = useApp();
  const tLearn = useTranslations("learn");
  const tCommon = useTranslations("common");
  const tLand = useTranslations("landing");
  const [sources, setSources] = useState<SourceItem[]>([]);
  const [filter, setFilter] = useState<string>("all");
  const [readIds, setReadIds] = useState<string[]>([]);

  useEffect(() => {
    apiFetch<{ sources: SourceItem[] }>("/api/knowledge/sources")
      .then((res) => setSources(res.sources || []))
      .catch(() => setSources([]));
  }, []);

  const topics = ["all", ...Array.from(new Set(sources.map((s) => s.topic)))];
  const visibleSources = filter === "all" ? sources : sources.filter((s) => s.topic === filter);

  const toggleRead = (id: string) => {
    setReadIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  return (
    <div className="space-y-10">
      <div className="grid gap-6 lg:grid-cols-12 items-start">
        {/* Sticky Table of Contents & Reading Progress */}
        <Card elevation="raised" className="lg:col-span-4 p-5 space-y-4 lg:sticky lg:top-20">
          <div className="space-y-1">
            <h2 className="ltr-num text-sm font-semibold">
              {tLearn("modulesProgress", { done: readIds.length, total: GUIDE_SECTIONS.length })}
            </h2>
            <ProgressBar value={readIds.length} max={GUIDE_SECTIONS.length} label={tLearn("title")} />
          </div>
          <nav aria-label="Learning modules index">
            <ul className="space-y-1.5 text-xs">
              {GUIDE_SECTIONS.map((sec) => {
                const done = readIds.includes(sec.id);
                return (
                  <li key={sec.id} className="flex items-center justify-between gap-2">
                    <a href={`#guide-${sec.id}`} className="truncate font-medium text-[var(--text-primary)] hover:text-[var(--brand-teal)]">
                      {sec.title}
                    </a>
                    <button
                      type="button"
                      onClick={() => toggleRead(sec.id)}
                      className={`shrink-0 rounded-[4px] border px-1.5 py-0.5 text-[10px] ${
                        done
                          ? "border-[var(--brand-forest)] bg-[var(--bg-sage)] text-[var(--brand-forest)]"
                          : "border-[var(--border-neutral)] text-[var(--text-secondary)]"
                      }`}
                    >
                      {done ? tLearn("statusComplete") : tLearn("statusNotStarted")}
                    </button>
                  </li>
                );
              })}
            </ul>
          </nav>
          <VerifiedMediaFigure slug="delhi-smog-skyline" aspectClass="aspect-[16/9]" />
        </Card>

        {/* Core Learning Sections + Interactive 3D Inversion Explainer */}
        <div className="lg:col-span-8 space-y-5">
          <InversionLayer3D liveBoundary={envBundle?.current?.atmospheric_boundary} />

          {GUIDE_SECTIONS.map((sec) => (
            <Card id={`guide-${sec.id}`} key={sec.id} elevation="base" className="p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <BookOpen className="h-4 w-4 text-[var(--brand-forest)]" aria-hidden="true" />
                  <h2 className="text-base font-semibold text-[var(--text-primary)]">{sec.title}</h2>
                </div>
                <button
                  type="button"
                  onClick={() => toggleRead(sec.id)}
                  className="text-xs font-medium text-[var(--brand-teal)] hover:underline"
                >
                  {readIds.includes(sec.id) ? tLearn("statusComplete") : tLearn("markComplete")}
                </button>
              </div>
              <ul className="space-y-2 text-xs leading-relaxed text-[var(--text-secondary)]">
                {sec.points.map((pt) => (
                  <li key={pt} className="flex items-start gap-2">
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[var(--brand-teal)] mt-0.5" aria-hidden="true" />
                    <span>{pt}</span>
                  </li>
                ))}
              </ul>
            </Card>
          ))}
        </div>
      </div>

      {/* Indexed Curated Scientific Sources */}
      <div className="space-y-4 border-t border-[var(--border-neutral)] pt-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-xl font-semibold">{tLearn("sourcesHeading")}</h2>
            <p className="text-xs text-[var(--text-secondary)]">{tLand("sourcesLine")}</p>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {topics.map((tp) => (
              <button
                key={tp}
                type="button"
                onClick={() => setFilter(tp)}
                className={`rounded-[6px] border px-2.5 py-1 text-xs font-medium ${
                  filter === tp
                    ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]"
                    : "border-[var(--border)] bg-[var(--bg-surface)] text-[var(--text-secondary)]"
                }`}
              >
                {tp === "all" ? tCommon("search") : formatRawEnumLabel(tp)}
              </button>
            ))}
          </div>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          {visibleSources.map((src) => (
            <Card key={src.id} elevation="base" className="p-5 space-y-2.5">
              <div className="flex items-start justify-between gap-2">
                <h3 className="text-sm font-semibold text-[var(--text-primary)]">{src.title}</h3>
                <Badge variant="accent">{formatRawEnumLabel(src.topic)}</Badge>
              </div>
              <p className="text-xs leading-relaxed text-[var(--text-secondary)]">{src.content_markdown}</p>
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border)] pt-2.5 text-[11px] text-[var(--text-secondary)]">
                <span>
                  {src.publisher} ({src.license_info}, {src.retrieved_at})
                </span>
                <a
                  href={src.source_url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 font-medium text-[var(--accent)] underline"
                >
                  <span>{tCommon("sourceLink")}</span>
                  <ExternalLink className="h-3 w-3" />
                </a>
              </div>
            </Card>
          ))}
        </div>
      </div>
    </div>
  );
}
