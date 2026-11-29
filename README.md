# ClearAir AI

[![ClearAir AI CI](https://github.com/harshchavan009/ClearAir-AI/actions/workflows/ci.yml/badge.svg)](https://github.com/harshchavan009/ClearAir-AI/actions/workflows/ci.yml)
![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)
![Python 3.12+](https://img.shields.io/badge/Python-3.12%2B-3776AB.svg)
![Next.js 16](https://img.shields.io/badge/Next.js-16.4-111111.svg)
![WCAG 2.1 AA](https://img.shields.io/badge/Accessibility-WCAG%202.1%20AA%20(0%20fails)-1D683F.svg)
![Locales: 11 + RTL](https://img.shields.io/badge/i18n-11%20Languages%20%2B%20RTL-1F5F8B.svg)

Your personal clean-air assistant combining live Copernicus CAMS atmospheric telemetry, deterministic regulatory AQI and exposure engines, True HEPA room-sizing math, and citation-grounded AI guidance across 11 languages.

- **Live App:** [https://clear-air-ai-pink.vercel.app](https://clear-air-ai-pink.vercel.app) (unified frontend and `/api/*` gateway backed by FastAPI at `https://clearair-ai-1.onrender.com`)
- **Demo Walkthrough:** [Demo Walkthrough Script](docs/DEMO_SCRIPT.md) (unlisted owner video upload tracked before final portal submission)
- **Quick Links:** [Architecture](docs/ARCHITECTURE.md) | [Methodology & Formulas](docs/METHODOLOGY.md) | [Release Audit](docs/RELEASE_AUDIT.md) | [Security Policy](SECURITY.md) | [Testing & QA](docs/TESTING.md)

---

## Chosen Vertical

Environmental Intelligence and Urban Sustainability. ClearAir AI turns live atmospheric particulate, gas, and meteorology streams into verifiable daily household protection and separated sustainability actions rather than passive numeric widgets.

---

## Problem Statement

Winter smog episodes, traffic corridors, biomass burning, and stagnant planetary boundary layers expose urban households across South Asia and global cities to hazardous PM2.5 and gas concentrations. Conventional AQI widgets show a single number without answering what a family can safely do today. ClearAir AI solves eight connected objectives:

1. **Monitor** ambient air quality and atmospheric dispersion (`boundary_layer_height`, winds, temperature at `850 hPa`) transparently.
2. **Explain** pollution mechanisms (inversions, WHO 2021 exceedances, CPCB NAQI vs US EPA scaling) through interactive 3D and band-shaded views.
3. **Personalize daily routines** across Morning, Afternoon, Evening, and Night windows calibrated to household sensitivity, children, older adults, and cleaner-air windows.
4. **Improve indoor air** via volume-based True HEPA CADR / ACH calculations and source-control checklists (without overstated claims like houseplants cleaning a smoggy room).
5. **Recommend sustainable alternatives** across transit, residential filtration, and solar adoption with clear trade-offs.
6. **Explain the impact of everyday choices** while strictly separating inhaled exposure reduction from carbon mitigation.
7. **Help families manage outdoor exposure** with synchronized verdicts, activity exertion matrices, and a 24-hour standard-aligned risk strip.
8. **Encourage community participation** through regional clean-air challenges with privacy-preserving aggregate counts.

---

## Approach and Logic

- **Deterministic engines first, LLM second:** CPCB India NAQI (2014), US EPA May 2024 (with 12-hour NowCast PM2.5), WHO 2021 exceedances, synchronized exposure verdicts/matrices, EPA HEPA CADR sizing, and UK DESNZ/DEFRA 2024 emissions all run deterministically in [backend/app/services/](backend/app/services) before any generative narration runs.
- **Provenance on every figure:** Every reading tracks `provider`, `data_kind` (`station_measurement`, `community_sensor`, `modeled_forecast`, or `demo_fixture`), `observed_at` (UTC), `fetched_at` (UTC), license, and averaging window via interactive Data Lineage popovers. Demo fixtures never leak into Live or Guest sessions.
- **Three separated ledgers:**
  1. *Ambient Air Quality:* external modeled or ground-station concentrations.
  2. *Exposure Management:* personal protective actions that reduce inhaled dose (moving indoors, N95 fit, HEPA runtime).
  3. *Environmental Impact:* tailpipe/grid emissions avoided (`kg CO2e`), never conflated with personal clean-air breathing protection.
- **Zero-key resilience & honest degradation:** Without external API keys, Open-Meteo Copernicus CAMS provides live telemetry (with resilient weather fallback plus browser CORS fallback) and the Clean-Air Assistant runs in a clearly labeled deterministic grounded mode with WHO/CPCB citations.
- **Medical safety & prompt-injection defense:** User prompts and retrieved passages are sanitized as untrusted text, outputs validate through Pydantic schemas, dosage/diagnosis requests refuse safely, and the model never fabricates AQI numbers.

---

## How the Solution Works

```mermaid
flowchart LR
  User["Browser Client (Next.js App Router, 11 Locales)"]
  Proxy["Next.js Proxy /api/* + SSR City Pages (/air/[city])"]
  API["FastAPI Backend (:8001)"]
  Cache["TTL Cache & SQLite / PostgreSQL"]
  AQI["Deterministic AQI Engine (CPCB NAQI & US EPA 2024 NowCast)"]
  Rec["Routine, Exposure Matrix, Indoor HEPA & Commute Engines"]
  RAG["Grounded Knowledge Base & Safety Guardrails"]
  Providers["Live Open-Meteo CAMS + Optional OpenAQ, data.gov.in CPCB, FIRMS, PurpleAir, WAQI"]

  User --> Proxy
  Proxy --> API
  API --> Cache
  API --> Providers
  Providers --> AQI
  AQI --> Rec
  AQI --> RAG
  Rec --> User
  RAG --> User
```

```mermaid
flowchart TD
  Landing["1. Landing Hero (Live AQI & City Picker)"] -->|"Explore Workspace (Guest)"| Dash["2. Clean-Air Overview Dashboard"]
  Dash --> Map["3. Air Quality & 3D Map"]
  Dash --> Plan["4. Daily Routine Planner"]
  Dash --> Exp["5. Exposure Advisor & 24h Strip"]
  Dash --> Indoor["6. Indoor Clean-Air Coach"]
  Dash --> Commute["7. Smart Commute & Sustainable Living"]
  Dash --> Asst["8. Grounded Clean-Air Assistant"]
```

| Module | Objective Served | Core Implementation Files |
|---|---|---|
| Live Telemetry & 3D Coverage | Monitor ambient air & boundary layer ceiling | [aggregator.py](backend/app/providers/aggregator.py), [open_meteo.py](backend/app/providers/open_meteo.py), [PollutionMap3D.tsx](frontend/components/environmental/PollutionMap3D.tsx) |
| Learning Centre & 3D Inversion Scene | Explain winter smog, inversions & WHO limits | [InversionLayer3D.tsx](frontend/components/three/InversionLayer3D.tsx), [LearningCentreView.tsx](frontend/components/environmental/LearningCentreView.tsx) |
| Daily Routine Planner | Personalize Morning/Afternoon/Evening/Night steps | [recommendations.py](backend/app/services/recommendations.py), [daily-plan/page.tsx](frontend/app/dashboard/daily-plan/page.tsx) |
| Indoor Clean-Air Coach | Improve indoor air via CADR / ACH & checklists | [indoor_coach.py](backend/app/services/indoor_coach.py), [indoor-air/page.tsx](frontend/app/dashboard/indoor-air/page.tsx) |
| Sustainable Living & Commute | Recommend alternatives & separate emissions vs dose | [emissions.py](backend/app/services/emissions.py), [commute/page.tsx](frontend/app/dashboard/commute/page.tsx) |
| Impact Tracker | Track cumulative CO2e avoided vs dose actions | [commute_and_impact.py](backend/app/routers/commute_and_impact.py), [impact/page.tsx](frontend/app/dashboard/impact/page.tsx) |
| Exposure Advisor | Synchronize verdict, exertion matrix & 24h strip | [recommendations.py](backend/app/services/recommendations.py), [exposure-advisor/page.tsx](frontend/app/dashboard/exposure-advisor/page.tsx) |
| Community Hub & Alerts | Community challenges & threshold notifications | [community_and_alerts.py](backend/app/routers/community_and_alerts.py), [community/page.tsx](frontend/app/dashboard/community/page.tsx) |

---

## Features & Engineering Highlights

| Feature | What It Does | Route |
|---|---|---|
| Public Landing & City Hero | Ambient sky/smog backdrop, live AQI card, city lookup, and zero-wall Guest Workspace | `/` |
| Clean-Air Dashboard | Active AQI, planetary boundary layer ceiling, 24h delta, cleanest outdoor window, spark tiles | `/dashboard` |
| Air Quality & 3D Coverage Map | Side-by-side CPCB vs US EPA scaling, band-shaded trend, 3D station & grid columns | `/dashboard/air-quality` |
| Daily Routine Planner | Time-stamped 4-block routine, cleanest window `.ics` & PNG exports, idempotent save | `/dashboard/daily-plan` |
| Smart Exposure Advisor | Synchronized verdict + exertion matrix + standard-aligned 24h risk strip | `/dashboard/exposure-advisor` |
| Grounded Clean-Air Assistant | Streaming cited answers over live telemetry with medical & injection refusals | `/dashboard/assistant` |
| Indoor Clean-Air Coach | EPA 4.8 ACH CADR sizing calculator, budget tiers, and interactive 3D room volume | `/dashboard/indoor-air` |
| Smart Commute & Impact Tracker | 10 km transit `kg CO2e` vs PM2.5 inhalation comparison with strict hazard guards | `/dashboard/commute`, `/dashboard/impact` |
| Public SEO Pages & Diagnostics | 15-min ISR city air pages, OG cards, embed widget, upstream status & build metrics | `/air/[city]`, `/status`, `/methodology`, `/engineering`, `/api-docs` |

---

## Repository Structure

```text
.
├── backend/
│   ├── app/
│   │   ├── providers/      # Open-Meteo CAMS, OpenAQ, data.gov.in CPCB, FIRMS, PurpleAir
│   │   ├── routers/        # FastAPI REST & SSE endpoints (58 routes)
│   │   ├── services/       # Deterministic AQI, exposure matrix, CADR, DESNZ, RAG guardrails
│   │   ├── config.py       # Env settings + PostgreSQL/SQLite driver normalization
│   │   ├── models.py       # SQLAlchemy 2 ORM models
│   │   └── security.py     # PBKDF2 hashing, HttpOnly JWT, CSP/HSTS headers, prompt guardrails
│   ├── migrations/         # PostgreSQL schema, RLS policies & isolation migrations
│   └── tests/              # 17 deterministic unit & integration pytest specs
├── frontend/
│   ├── app/                # Next.js 16 App Router pages, SSR city routes & /api/* proxy
│   ├── components/         # UI primitives, 3D Three.js scenes, Recharts & MapLibre views
│   ├── i18n/ & messages/   # 12 JSON catalogs (11 production languages + RTL Urdu + xx)
│   └── scripts/            # i18n parity checker, unit tests & build-metrics collector
├── docs/                   # Architecture, deployment, methodology, testing, accessibility & CI evidence
├── scripts/                # Pre-submission verifier & optional local video downloader
├── tests/e2e/              # Playwright E2E journey, multilingual WCAG contrast & axe-core audits
├── .github/                # CI workflow, PR checklist & bug report templates
├── docker-compose.yml      # Full-stack non-root container orchestration
├── Makefile                # setup, dev, test, lint, build, check-submission targets
└── render.yaml             # Render backend + Node frontend deployment blueprint
```

---

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend | Next.js 16.4 (App Router), React 19, TypeScript (strict), Tailwind CSS v4, next-intl (11 languages + RTL Urdu) |
| Visualizations & Maps | Recharts, Three.js (`@react-three/fiber` / `drei`), MapLibre GL JS (OpenStreetMap / CARTO) |
| Backend API | FastAPI (Python 3.12+), SQLAlchemy 2, Pydantic v2, SlowAPI rate limiting, GZip, httpx async I/O |
| Persistence | PostgreSQL + `pgvector` (Supabase / Render / Neon) with zero-config local SQLite fallback |
| Testing & QA | pytest, TypeScript + ESLint, i18n ICU parity checker, Node unit tests, Playwright E2E & `@axe-core/playwright` |

---

## Getting Started

Runs completely out of the box with **zero API keys** (keyless Open-Meteo telemetry, SQLite persistence, and Grounded Template Mode):

```bash
# 1. Install backend venv, frontend deps (including MapLibre worker), and E2E tools
make setup

# 2. Run FastAPI (:8001) + Next.js (:3000) together
make dev

# 3. Verify all tests, lint checks, and submission gates
make test && make lint && make check-submission
```

*(Or run via containers with `docker compose up --build`.)* See [CONTRIBUTING.md](CONTRIBUTING.md), [`.env.example`](.env.example), and [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) for full variable and cloud deployment details.

### Environment Configuration (`.env.example`)

Copy [`.env.example`](.env.example) to `backend/.env` (and configure public URLs for Vercel in `frontend/.env.local`). Notice `backend/.env` works out of the box locally with SQLite (`DATABASE_URL=""`) and keyless live Open-Meteo telemetry.

| Env Variable | Purpose & Default | Required in Production? |
|---|---|---|
| `SECRET_KEY` | JWT HMAC signing secret (`>= 32` random hex chars) | Yes |
| `DATABASE_URL` | PostgreSQL / Supabase connection URI (SQLite locally when blank) | Yes |
| `CORS_ALLOWED_ORIGINS` / `FRONTEND_URL` | Strict CORS allow-list origins for browser requests | Yes |
| `BACKEND_INTERNAL_URL` | Next.js `/api/*` proxy upstream target (`http://127.0.0.1:8001` locally) | Yes |
| `OPEN_METEO_COMMERCIAL_API_KEY` | Optional Open-Meteo commercial tier key (keyless free CC BY 4.0 tier by default) | Optional |
| `DATA_GOV_IN_API_KEY` | Official Indian CPCB CAAQMS ground stations & 24h eligibility | Optional |
| `OPENAQ_API_KEY` | Global OpenAQ v3 physical monitoring stations | Optional |
| `FIRMS_MAP_KEY` | NASA FIRMS VIIRS 48-hour thermal fire hotspot counts | Optional |
| `PURPLEAIR_API_KEY` | PurpleAir community optical sensors (Barkjohn 2021 humidity corrected) | Optional |
| `WAQI_API_TOKEN` | World Air Quality Index station feed supplement | Optional |
| `OPENAI_API_KEY` / `OPENAI_MODEL` | Optional LLM synthesis atop deterministic calculations (`gpt-4o-mini`); falls back to clearly labeled deterministic grounded mode when empty | Optional |
| `SMTP_HOST` / `SMTP_PORT` / `SMTP_USER` / `SMTP_PASSWORD` / `SMTP_FROM_EMAIL` | Optional alert email notifications | Optional |
| `INGESTION_INTERVAL_MINUTES` / `STALE_DATA_THRESHOLD_MINUTES` | Freshness window (`15` min poll / `90` min stale warning threshold) | Default safe |
| `DEMO_MODE_ALLOWED` | Controls explicit Demo Mode fixture access (`false` in strict prod unless toggled) | Optional |

---

## Testing

| Suite | Command | Latest Measured Result |
|---|---|---|
| Backend unit & integration (`pytest`) | `cd backend && .venv/bin/python -m pytest -v` | **22 passed** (CPCB NAQI, US EPA 2024 + NowCast, WHO 2021, 6-state missing/stale safety gates, 4-category sustainable persistence, commute emissions + missing telemetry safety, Barkjohn, CADR, auth/IDOR, AI injection/medical/LLM validation) |
| Frontend i18n parity & unit tests | `cd frontend && npm run check:i18n && npm test` | **12/12 catalogs passed** (`704` keys each, `0` mismatches); **3/3** unit checks pass |
| TypeScript & ESLint | `cd frontend && npx tsc --noEmit && npm run lint` | `tsc` exit `0`; `eslint` `0` errors |
| Production Next.js build | `cd frontend && npm run build` | Exit `0` (`55` JS chunks totaling `3859.1 KB`) |
| Browser E2E, WCAG & Axe audit | `node tests/e2e/axe_audit.mjs` + `e2e_full_journey.mjs` + `qa_multilang.mjs` | **18/18** E2E journey steps; **16** Light+Dark routes (`0` axe violations, `0` console/HTTP errors); **288** contrast checks (`0` fail) |
| Pre-submission gatekeeper | `bash scripts/check-submission.sh` | Clean single-branch git state, `< 6 MiB` packed size, zero secrets/em-dashes |

Details in [docs/TESTING.md](docs/TESTING.md).

---

## Evaluation Criteria Mapping

| Criterion | What Was Engineered | Evidence |
|---|---|---|
| Code Quality | Strict TypeScript, Pydantic boundaries, zero-duplication engines, `AbortController` city-switch guard, `no-restricted-imports` | [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md), [eslint.config.mjs](frontend/eslint.config.mjs) |
| Security | PBKDF2 hashing, HttpOnly SameSite JWT sessions, IDOR checks, SSRF allow-lists, strict CSP/HSTS headers, prompt-injection & medical guardrails, `0` npm prod vulns | [SECURITY.md](SECURITY.md), [test_security_and_auth.py](backend/tests/test_security_and_auth.py), [test_ai_safety_and_api.py](backend/tests/test_ai_safety_and_api.py) |
| Efficiency | 600s coordinate cache + 60s probe cache, GZip response compression, lazy 3D/video, hidden-tab pause, `< 100 KB` stills, compact `< 6 MiB` repo | [docs/EFFICIENCY.md](docs/EFFICIENCY.md), [aggregator.py](backend/app/providers/aggregator.py) |
| Testing | 22 hermetic backend tests, 12-catalog i18n parity, frontend unit tests, 18-step E2E journey, axe-core, 45 responsive browser checks & GitHub Actions CI | [docs/TESTING.md](docs/TESTING.md), [.github/workflows/ci.yml](.github/workflows/ci.yml) |
| Accessibility | WCAG 2.1 AA contrast (`0` fails / `288` checks), `0` axe violations across 16 Light/Dark routes, 11 languages + RTL Urdu, text+icon risk encoding | [docs/ACCESSIBILITY.md](docs/ACCESSIBILITY.md), [qa_results.json](docs/redesign/pass4/qa_results.json) |
| Problem Statement Alignment | Every screen delivers grounded exposure, daily routine, HEPA CADR, and separated commute guidance | [docs/EVALUATION.md](docs/EVALUATION.md), [recommendations.py](backend/app/services/recommendations.py) |

---

## Assumptions and Limitations

- **Model estimates vs ground monitors:** Ambient readings from Open-Meteo Copernicus CAMS are modeled grid estimates (`modeled_forecast`) unless a physical station provider key (`DATA_GOV_IN_API_KEY`, `OPENAQ_API_KEY`, `PURPLEAIR_API_KEY`) is configured. Official CPCB NAQI remains marked ineligible until 24h/8h station completeness criteria are met.
- **Emission factor assumptions:** Commute carbon comparisons use **UK DESNZ/DEFRA 2024** conversion factors as a documented baseline when regional vehicle fleet factors are not plugged in.
- **Satellite fire hotspots:** NASA FIRMS VIIRS detections show thermal anomalies within 48 hours and **do not measure causal PM2.5 transport fraction** at street level.
- **Multi-language translations:** Translations outside English (`hi`, `gu`, `mr`, `bn`, `ta`, `te`, `kn`, `ml`, `pa`, `ur`) are engineering drafts tracked for native domain review in [docs/i18n/REVIEW-NEEDED.md](docs/i18n/REVIEW-NEEDED.md).
- **Not medical advice:** ClearAir AI provides informational environmental calculations only; guidance never replaces clinical care or guarantees safe outdoor exposure.
- **Non-commercial API tier:** Keyless Open-Meteo usage follows the CC BY 4.0 non-commercial tier (`OPEN_METEO_COMMERCIAL_API_KEY` is required for commercial usage).

---

## Security & Accessibility Summary

- Full security model, header policy, threat controls, and verification checklist: [SECURITY.md](SECURITY.md).
- Contrast audits (`288` Light/Dark DOM samples, `0` fails), `@axe-core/playwright` (`16` routes, `0` violations), skip link, form label parity, and RTL Urdu metrics: [docs/ACCESSIBILITY.md](docs/ACCESSIBILITY.md).

---

## Data Sources and Credits

- **Telemetry & Maps:** Open-Meteo Air Quality & Weather (CC BY 4.0), OpenAQ v3, data.gov.in CPCB CAAQMS (GODL), NASA FIRMS VIIRS, PurpleAir, WAQI, OpenStreetMap & CARTO via MapLibre GL JS.
- **Regulatory Baselines:** CPCB NAQI (Oct 2014), US EPA AQI (May 2024 & NowCast), WHO Air Quality Guidelines (2021), US EPA CADR indoor sizing, UK DESNZ/DEFRA 2024.
- **Media Attributions:** All verified Wikimedia Commons image creators and Mixkit Free Stock Video licenses are recorded in [docs/credits.md](docs/credits.md) and machine-verified in [media-manifest.json](frontend/lib/media-manifest.json).

---

## License

Released under the [MIT License](LICENSE).
