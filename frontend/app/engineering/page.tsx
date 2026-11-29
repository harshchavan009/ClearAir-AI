import React from "react";
import Link from "next/link";
import { ArrowUpRight, Cpu, Database, Lock, ShieldCheck } from "lucide-react";
import { PublicHeader } from "@/components/layout/PublicHeader";
import { PublicFooter } from "@/components/layout/PublicFooter";
import { Badge, Card } from "@/components/ui/primitives";
import { BUILDER_PROFILE } from "@/config/builder";
import buildMetrics from "@/lib/build-metrics.json";

export default function EngineeringPage() {
  const hasBuilderInfo = Boolean(BUILDER_PROFILE.name.trim() && BUILDER_PROFILE.summary.trim());

  return (
    <div className="flex min-h-screen flex-col">
      <PublicHeader />
      <main className="mx-auto w-full max-w-[1160px] flex-1 px-4 py-12 sm:px-6 space-y-10">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[var(--border)] pb-6">
          <div className="space-y-2">
            <Badge variant="accent">System Architecture & Verified Build Metrics</Badge>
            <h1 className="text-3xl font-semibold tracking-tight">ClearAir AI Engineering Overview</h1>
            <p className="max-w-2xl text-sm text-[var(--text-secondary)]">
              Real-time environmental intelligence separating physical ground station readings from atmospheric model forecasts, deterministic regulatory math, and grounded AI synthesis.
            </p>
          </div>
          <div className="flex gap-2">
            <Link
              href="/api-docs"
              className="inline-flex h-9 items-center gap-1.5 rounded-[8px] border border-[var(--border)] bg-[var(--bg-surface)] px-3.5 text-xs font-medium hover:bg-[var(--bg-subtle)]"
            >
              <span>API Explorer</span>
              <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
            <Link
              href="/status"
              className="inline-flex h-9 items-center gap-1.5 rounded-[8px] bg-[var(--accent)] px-4 text-xs font-medium text-[var(--on-accent)] hover:bg-[var(--accent-hover)]"
            >
              <span>Live Provider Probes</span>
            </Link>
          </div>
        </div>

        {/* Measured Build-Time Artifacts (never hardcoded claims) */}
        <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {[
            { label: "FastAPI Endpoints", value: buildMetrics.apiEndpointCount },
            { label: "Backend Test Functions", value: buildMetrics.backendTestCount },
            { label: "Provider Connectors", value: buildMetrics.providerConnectorCount },
            { label: "Production Locales", value: buildMetrics.localeCount },
            {
              label: "WCAG AA Audits Passed",
              value: buildMetrics.qaContrastChecks
                ? `${buildMetrics.qaContrastChecks.totalChecked - buildMetrics.qaContrastChecks.totalFail}/${buildMetrics.qaContrastChecks.totalChecked}`
                : "Measured at QA",
            },
          ].map((m) => (
            <Card key={m.label} elevation="raised" className="p-4 space-y-1">
              <div className="text-xs text-[var(--text-secondary)]">{m.label}</div>
              <div className="ltr-num font-mono text-2xl font-semibold text-[var(--text-primary)]">{m.value}</div>
            </Card>
          ))}
        </section>

        {/* Repository SVG Architecture Diagram */}
        <Card elevation="raised" className="p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold">End-to-End Data & Safety Pipeline</h2>
            <span className="ltr-num font-mono text-[11px] text-[var(--text-secondary)]">
              Measured build artifact: {buildMetrics.generatedAt.slice(0, 10)}
            </span>
          </div>
          <div className="overflow-x-auto">
            <svg viewBox="0 0 980 230" className="w-full min-w-[700px]" role="img" aria-label="ClearAir AI Architecture Diagram">
              <rect x="15" y="30" width="210" height="160" rx="12" fill="var(--bg-surface)" stroke="var(--border-strong)" strokeWidth="1.5" />
              <text x="32" y="58" fontSize="13" fontWeight="700" fill="var(--accent)">1. Upstream Providers</text>
              <text x="32" y="86" fontSize="11" fill="var(--text-primary)">Open-Meteo CAMS &amp; BLH</text>
              <text x="32" y="108" fontSize="11" fill="var(--text-primary)">CPCB data.gov.in (India)</text>
              <text x="32" y="130" fontSize="11" fill="var(--text-primary)">OpenAQ v3 &amp; PurpleAir</text>
              <text x="32" y="152" fontSize="11" fill="var(--text-primary)">NASA FIRMS (VIIRS NRT)</text>

              <line x1="225" y1="110" x2="265" y2="110" stroke="var(--accent)" strokeWidth="2" />

              <rect x="265" y="30" width="220" height="160" rx="12" fill="var(--bg-surface)" stroke="var(--border-strong)" strokeWidth="1.5" />
              <text x="282" y="58" fontSize="13" fontWeight="700" fill="var(--accent)">2. Deterministic Engines</text>
              <text x="282" y="86" fontSize="11" fill="var(--text-primary)">CPCB 2014 NAQI (24h/8h)</text>
              <text x="282" y="108" fontSize="11" fill="var(--text-primary)">US EPA 2024 Breakpoints</text>
              <text x="282" y="130" fontSize="11" fill="var(--text-primary)">EPA CADR / 4.8 ACH Math</text>
              <text x="282" y="152" fontSize="11" fill="var(--text-primary)">DEFRA 2024 Carbon Factors</text>

              <line x1="485" y1="110" x2="525" y2="110" stroke="var(--accent)" strokeWidth="2" />

              <rect x="525" y="30" width="205" height="160" rx="12" fill="var(--bg-surface)" stroke="var(--border-strong)" strokeWidth="1.5" />
              <text x="542" y="58" fontSize="13" fontWeight="700" fill="var(--accent)">3. Provenance &amp; RAG</text>
              <text x="542" y="86" fontSize="11" fill="var(--text-primary)">Strict Demo Isolation</text>
              <text x="542" y="108" fontSize="11" fill="var(--text-primary)">SSE Real-Time Alert Push</text>
              <text x="542" y="130" fontSize="11" fill="var(--text-primary)">Cited WHO/CPCB Grounding</text>
              <text x="542" y="152" fontSize="11" fill="var(--text-primary)">Pydantic Safety Schemas</text>

              <line x1="730" y1="110" x2="770" y2="110" stroke="var(--accent)" strokeWidth="2" />

              <rect x="770" y="30" width="195" height="160" rx="12" fill="var(--bg-surface)" stroke="var(--border-strong)" strokeWidth="1.5" />
              <text x="787" y="58" fontSize="13" fontWeight="700" fill="var(--accent)">4. Next.js 16 Client</text>
              <text x="787" y="86" fontSize="11" fill="var(--text-primary)">Soft Paper &amp; Graphite Dark</text>
              <text x="787" y="108" fontSize="11" fill="var(--text-primary)">11-Locale SSR + Urdu RTL</text>
              <text x="787" y="130" fontSize="11" fill="var(--text-primary)">R3F WebGL + MapLibre 3D</text>
              <text x="787" y="152" fontSize="11" fill="var(--text-primary)">Guest Live + Authenticated DB</text>
            </svg>
          </div>
        </Card>

        <section className="grid gap-6 md:grid-cols-3 text-xs">
          <Card elevation="base" className="p-5 space-y-2">
            <div className="flex items-center gap-2 font-semibold text-sm text-[var(--text-primary)]">
              <Cpu className="h-4 w-4 text-[var(--accent)]" aria-hidden="true" />
              <span>Why Deterministic First?</span>
            </div>
            <p className="leading-relaxed text-[var(--text-secondary)]">
              AQI sub-indices, EPA CADR sizing, and GHG emissions never touch an LLM. The AI assistant strictly narrates deterministic backend structures and refuses dosage/medical hallucination requests.
            </p>
          </Card>

          <Card elevation="base" className="p-5 space-y-2">
            <div className="flex items-center gap-2 font-semibold text-sm text-[var(--text-primary)]">
              <Database className="h-4 w-4 text-[var(--accent)]" aria-hidden="true" />
              <span>Provenance Separation</span>
            </div>
            <p className="leading-relaxed text-[var(--text-secondary)]">
              Modeled grid estimates (Open-Meteo ~10-40 km CAMS) are kept isolated from regulatory hardware monitors and community sensors, preventing misleading blended AQI averages or demo rows in live views.
            </p>
          </Card>

          <Card elevation="base" className="p-5 space-y-2">
            <div className="flex items-center gap-2 font-semibold text-sm text-[var(--text-primary)]">
              <Lock className="h-4 w-4 text-[var(--accent)]" aria-hidden="true" />
              <span>Security &amp; Defense in Depth</span>
            </div>
            <p className="leading-relaxed text-[var(--text-secondary)]">
              PBKDF2 password hashing, HTTPOnly JWT cookies, cross-user resource scoping, slowapi rate limiting, security response headers, PostgreSQL RLS migrations, and ESLint JSX safety checks.
            </p>
          </Card>
        </section>

        {hasBuilderInfo && (
          <Card elevation="subtle" className="p-6 space-y-2">
            <div className="flex items-center gap-2 text-xs font-semibold text-[var(--accent)]">
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              <span>About the Builder</span>
            </div>
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="text-lg font-semibold text-[var(--text-primary)]">{BUILDER_PROFILE.name}</h2>
              <span className="text-xs font-medium text-[var(--text-secondary)]">{BUILDER_PROFILE.role}</span>
            </div>
            <p className="text-xs leading-relaxed text-[var(--text-secondary)]">{BUILDER_PROFILE.summary}</p>
            <div className="flex flex-wrap gap-3 pt-1 text-xs">
              {BUILDER_PROFILE.githubUrl && (
                <a href={BUILDER_PROFILE.githubUrl} target="_blank" rel="noreferrer" className="text-[var(--accent)] underline">
                  GitHub Profile
                </a>
              )}
              {BUILDER_PROFILE.linkedinUrl && (
                <a href={BUILDER_PROFILE.linkedinUrl} target="_blank" rel="noreferrer" className="text-[var(--accent)] underline">
                  LinkedIn
                </a>
              )}
              {BUILDER_PROFILE.email && (
                <a href={`mailto:${BUILDER_PROFILE.email}`} className="text-[var(--accent)] underline">
                  Email
                </a>
              )}
            </div>
          </Card>
        )}
      </main>
      <PublicFooter />
    </div>
  );
}
