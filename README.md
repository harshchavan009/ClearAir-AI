# ClearAir AI

Your personal clean-air assistant combining live atmospheric telemetry, deterministic health and exposure standards, True HEPA room-sizing math, and grounded AI guidance across 11 languages.

- **Demo Video:** <pending unlisted YouTube or Google Drive link with view access>
- **Live URL:** [https://clear-air-ai-pink.vercel.app](https://clear-air-ai-pink.vercel.app) (unified frontend and `/api/*` gateway wired to FastAPI backend at `https://clearair-ai-1.onrender.com`)

---

## Chosen Vertical

Pending owner confirmation of the exact portal label (`CHOSEN_VERTICAL` on the PromptWars event page). ClearAir AI is engineered for **Environmental Intelligence, Urban Sustainability, and Preventive Clean-Air Public Health**, turning raw atmospheric particulate data into verifiable daily household actions rather than passive charts.

---

## Problem Statement

Winter smog episodes, traffic corridors, biomass burning, and stagnant planetary boundary layers expose urban families across South Asia and global cities to hazardous PM2.5 and gas concentrations. Standard AQI widgets show a single number without answering what a household can safely do today. ClearAir AI addresses eight core objectives:

1. **Monitor** ambient air quality and atmospheric dispersion (boundary layer height, winds, temperature at 850 hPa) cleanly and truthfully.
2. **Explain** pollution mechanisms (inversions, WHO 2021 exceedances, CPCB vs US EPA scaling) in accessible interactive modules.
3. **Personalize daily routines** across Morning, Afternoon, Evening, and Night windows calibrated to sensitivity, children, older adults, and local cleaner-air hours.
4. **Improve indoor air** via volume-based True HEPA CADR / ACH calculations and source-control checklists (without overstated claims like houseplants cleaning a smoggy room).
5. **Recommend sustainable alternatives** across transit, residential filtration, and solar energy with clear trade-offs.
6. **Explain the impact of everyday choices** while strictly separating exposure reduction from carbon mitigation.
7. **Help families manage exposure** with synchronized verdicts, activity exertion matrices, and a 24-hour standard-aligned risk strip.
8. **Encourage community participation** through regional clean-air challenges with privacy-preserving aggregate counts.

---

## Approach and Logic

- **Deterministic engines first, LLM second:** CPCB India NAQI (2014), US EPA 2024 (with 12-hour NowCast PM2.5), WHO 2021 exceedances, exposure verdicts/matrices, EPA HEPA CADR sizing, and UK DESNZ/DEFRA 2024 emissions all run deterministically in Python (`backend/app/services/`) before any generative narration runs.
- **Provenance on every number:** Every UI metric records `provider`, `data_kind` (`station_measurement`, `community_sensor`, `modeled_forecast`, or `demo_fixture`), `observed_at` (UTC), `fetched_at` (UTC), license, and averaging window via Data Lineage popovers. Demo fixtures never leak into Live or Guest sessions.
- **Three separated ledgers:**
  1. *Ambient Air Quality:* external modeled or hardware concentrations.
  2. *Exposure Management:* actions that cut personal inhaled dose (moving indoors, N95 fit, HEPA operation).
  3. *Environmental Impact:* tailpipe/grid emissions avoided (`kg CO2e`), never conflated with personal clean-air breathing protection.
- **Honest degradation:** When optional station keys (`OPENAQ_API_KEY`, `DATA_GOV_IN_API_KEY`, `FIRMS_MAP_KEY`, `PURPLEAIR_API_KEY`, `WAQI_API_TOKEN`) or `OPENAI_API_KEY` are absent, Open-Meteo Copernicus CAMS provides live keyless telemetry and the Clean-Air Assistant runs in a clearly labeled deterministic grounded mode with citations.
- **Medical safety & prompt-injection defense:** Retrieved chunks and user messages are treated as untrusted text, structured Pydantic schemas constrain responses, dosage/diagnosis queries refuse safely, and the model never computes or invents AQI values.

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
  Landing["1. Landing Hero (Live AQI & City Picker)"] -->|"Open Live Workspace (Guest)"| Dash["2. Clean-Air Overview Dashboard"]
  Dash --> Map["3. Air Quality & 3D Map"]
  Dash --> Plan["4. Daily Routine Planner"]
  Dash --> Exp["5. Exposure Advisor & 24h Strip"]
  Dash --> Indoor["6. Indoor Clean-Air Coach"]
  Dash --> Commute["7. Smart Commute & Sustainable Living"]
  Dash --> Asst["8. Grounded Clean-Air Assistant"]
```

| Module | Objective Served | Backend / Frontend Files |
|---|---|---|
| Live Telemetry & 3D Coverage | Monitor ambient air & boundary layer ceiling | [aggregator.py](backend/app/providers/aggregator.py), [open_meteo.py](backend/app/providers/open_meteo.py), [PollutionMap3D.tsx](frontend/components/environmental/PollutionMap3D.tsx) |
| Learning Centre & 3D Inversion Scene | Explain winter smog, inversions & WHO limits | [InversionLayer3D.tsx](frontend/components/three/InversionLayer3D.tsx), [LearningCentreView.tsx](frontend/components/environmental/LearningCentreView.tsx) |
| Daily Routine Planner | Personalize Morning/Afternoon/Evening/Night steps | [recommendations.py](backend/app/services/recommendations.py), [daily-plan/page.tsx](frontend/app/dashboard/daily-plan/page.tsx) |
| Indoor Clean-Air Coach | Improve indoor air via CADR / ACH & source control | [indoor_coach.py](backend/app/services/indoor_coach.py), [indoor-air/page.tsx](frontend/app/dashboard/indoor-air/page.tsx) |
| Sustainable Living & Commute | Recommend alternatives & separate emissions vs dose | [emissions.py](backend/app/services/emissions.py), [commute/page.tsx](frontend/app/dashboard/commute/page.tsx) |
| Impact Tracker | Explain cumulative avoided CO2e vs dose actions | [commute_and_impact.py](backend/app/routers/commute_and_impact.py), [impact/page.tsx](frontend/app/dashboard/impact/page.tsx) |
| Exposure Advisor | Help families manage outdoor risk safely | [recommendations.py](backend/app/services/recommendations.py), [exposure-advisor/page.tsx](frontend/app/dashboard/exposure-advisor/page.tsx) |
| Community Hub & Alerts | Encourage participation & alert thresholds | [community_and_alerts.py](backend/app/routers/community_and_alerts.py), [community/page.tsx](frontend/app/dashboard/community/page.tsx) |

---

## Features

| Feature | What It Does | Data Used | Route |
|---|---|---|---|
| Public Landing & City Hero | Shows live AQI gauge, city search, and Guest Workspace entry | Open-Meteo Copernicus CAMS + Weather | `/` |
| Clean-Air Dashboard | Overview AQI, BLH mixing ceiling, 24h delta, best window, spark tiles | Open-Meteo CAMS + Optional NASA FIRMS | `/dashboard` |
| Air Quality & 3D Map | Side-by-side CPCB vs US EPA comparison, band-shaded trend, 3D station columns | Open-Meteo + Optional OpenAQ / data.gov.in / PurpleAir | `/dashboard/air-quality` |
| Daily Routine Planner | 4-part daily protection plan, best window `.ics` & PNG export, idempotent save | Deterministic planner engine + forecast | `/dashboard/daily-plan` |
| Smart Exposure Advisor | Synchronized verdict + activity matrix + standard-aligned 24h risk strip | Deterministic exposure engine | `/dashboard/exposure-advisor` |
| Grounded Assistant | Cited Q&A over live metrics with medical refusal & injection guardrails | Grounded templates + Optional OpenAI | `/dashboard/assistant` |
| Indoor Clean-Air Coach | True HEPA CADR & ACH sizing, budget tiers, 3D room volume | US EPA CADR sizing engine | `/dashboard/indoor-air` |
| Smart Commute & Sustainable Living | 10 km transit emissions vs inhaled air risk comparison | UK DESNZ 2024 factors + outdoor PM2.5 | `/dashboard/commute` |
| Environmental Impact Tracker | Separates CO2e avoided ledger from exposure actions completed | User impact ledger | `/dashboard/impact` |
| Community Hub & Alerts | Community challenge opt-in and threshold notification rules | Postgres / SQLite + SSE notifications | `/dashboard/community`, `/dashboard/alerts` |
| Public Shareable City Pages | ISR 15-min city forecast pages, OG image cards, iframe embed widget | Open-Meteo CAMS | `/air/[city]`, `/embed/aqi` |
| Trust, Status & Engineering | Live upstream latency probes, math reference, OpenAPI explorer, system architecture | Live provider probes & build metrics | `/status`, `/methodology`, `/engineering`, `/api-docs` |

---

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend | Next.js 16 (App Router), React 19, TypeScript (strict), Tailwind CSS v4, next-intl (11 languages + RTL Urdu) |
| Visualizations & Maps | Recharts, Three.js (`@react-three/fiber` / `drei`), MapLibre GL JS (OpenStreetMap / CARTO) |
| Backend API | FastAPI (Python 3.12+), SQLAlchemy 2, Pydantic v2, SlowAPI rate limiting, httpx async I/O |
| Persistence | PostgreSQL + `pgvector` (Supabase / Docker) with zero-config local SQLite fallback |
| Testing & QA | pytest, TypeScript + ESLint, i18n ICU parity checker, Playwright end-to-end & WCAG contrast auditor |

---

## Getting Started

Works completely out of the box with **zero API keys** (keyless Open-Meteo live telemetry, SQLite persistence fallback, and grounded deterministic assistant mode):

```bash
# 1. Setup backend virtualenv, frontend dependencies (also syncs MapLibre worker), and E2E deps
make setup

# 2. Run FastAPI (:8001) + Next.js (:3000) in development
make dev

# 3. Open the app in your browser
open http://localhost:3000
```

*(Alternatively run `docker compose up --build` if Docker is installed.)*

### Optional Environment Keys

| Env Variable | Unlocks | Where to Get Free Key |
|---|---|---|
| `DATA_GOV_IN_API_KEY` | Official Indian CPCB CAAQMS ground stations & 24h eligibility | https://data.gov.in |
| `OPENAQ_API_KEY` | Global OpenAQ v3 physical monitoring stations | https://explore.openaq.org |
| `FIRMS_MAP_KEY` | NASA FIRMS VIIRS 48-hour thermal fire hotspot counts | https://firms.modaps.eosdis.nasa.gov/api/ |
| `PURPLEAIR_API_KEY` | PurpleAir community optical sensors (Barkjohn 2021 humidity corrected) | https://develop.purpleair.com |
| `WAQI_API_TOKEN` | World Air Quality Index station feed supplement | https://aqicn.org/data-platform/token/ |
| `OPENAI_API_KEY` | Optional LLM phrasing atop deterministic calculations and RAG citations | https://platform.openai.com |

---

## Testing

| Suite | Command | Latest Measured Result |
|---|---|---|
| Backend unit & integration (`pytest`) | `cd backend && .venv/bin/python -m pytest -v` | **16 passed** in 2.90s (CPCB NAQI, US EPA 2024 + NowCast, WHO 2021, exposure matrix consistency, Barkjohn, CADR, DESNZ, auth, injection & guest medical guardrails, demo isolation, media metadata) |
| Frontend i18n parity & unit tests | `cd frontend && npm run check:i18n && npm test` | **12/12 catalogs passed** (`704` keys each, `0` mismatches); **3/3** unit checks pass (em-dash, purple-gradient, & media asset guards) |
| Frontend type check & lint | `cd frontend && npx tsc --noEmit && npm run lint` | `tsc` exit `0`; `eslint` `0` errors |
| Production Next.js build | `cd frontend && npm run build` | Exit `0` (`55` JS chunks totaling `3859.1 KB`) |
| Browser E2E, WCAG & Axe audit | `node tests/e2e/axe_audit.mjs` + `e2e_full_journey.mjs` + `qa_multilang.mjs` | **18/18** E2E journey steps pass; **16** Light+Dark routes audited via `@axe-core/playwright` (`0` violations, `0` console/HTTP errors); **288** contrast checks (`0` fail) |
| Pre-submission gatekeeper | `bash scripts/check-submission.sh` | Clean git state, size budget, zero secrets/em-dashes, lint, build & tests |

Details in [docs/TESTING.md](docs/TESTING.md).

---

## Evaluation Criteria Mapping

| Criterion | What Was Engineered | Evidence |
|---|---|---|
| Code Quality | Strict TypeScript, Pydantic boundaries, zero-duplication deterministic engines, `no-restricted-imports` guard for fixtures, `AbortController` city-switch guard | [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md), [eslint.config.mjs](frontend/eslint.config.mjs) |
| Security | HttpOnly auth, IDOR checks, SSRF host allow-lists, strict CSP/security headers, rate limits, prompt-injection & medical guardrails | [SECURITY.md](SECURITY.md), [test_security_and_auth.py](backend/tests/test_security_and_auth.py), [test_ai_safety_and_api.py](backend/tests/test_ai_safety_and_api.py) |
| Efficiency | 5-minute coordinate cache + 60s probe cache, GZip response compression, lazy 3D/video, hidden-tab pause, compressed stills `< 100 KB` | [docs/EFFICIENCY.md](docs/EFFICIENCY.md), [aggregator.py](backend/app/providers/aggregator.py) |
| Testing | Worked-example AQI math tests, full-matrix exposure parity tests, live Open-Meteo integration test, E2E journey, axe-core & multi-locale checks | [docs/TESTING.md](docs/TESTING.md), [backend/tests](backend/tests) |
| Accessibility | WCAG AA verified tokens (`0` fails across `288` contrast checks + `0` axe-core violations on `16` Light/Dark routes), 11 languages + RTL Urdu | [docs/ACCESSIBILITY.md](docs/ACCESSIBILITY.md), [docs/redesign/pass4/qa_results.json](docs/redesign/pass4/qa_results.json) |
| Problem Statement Alignment | Every screen outputs concrete exposure/routine/HEPA/transit guidance grounded in live telemetry and separated ledgers | [docs/EVALUATION.md](docs/EVALUATION.md), [recommendations.py](backend/app/services/recommendations.py) |

---

## Assumptions and Limitations

- **Model estimates vs ground monitors:** Ambient AQI values from Open-Meteo Copernicus CAMS are modeled grid estimates (`modeled_forecast`) unless a physical station provider key (`DATA_GOV_IN_API_KEY`, `OPENAQ_API_KEY`, `PURPLEAIR_API_KEY`) is configured. Official CPCB NAQI is marked ineligible until 24-hour/8-hour completeness criteria are met.
- **Emission factor assumptions:** Commute carbon factors come from **UK DESNZ/DEFRA 2024** greenhouse gas conversion factors as a documented, versioned baseline when India-specific regional vehicle fleet emission factors are not plugged in.
- **Satellite fire hotspots:** NASA FIRMS VIIRS detections (when enabled) show active thermal anomalies within 48 hours and **do not measure causal PM2.5 transport fraction** at street level.
- **Multi-language translations:** Translations outside English (`hi`, `gu`, `mr`, `bn`, `ta`, `te`, `kn`, `ml`, `pa`, `ur`) are engineering drafts requiring native domain review, especially for health and safety phrasing (tracked in [docs/i18n/REVIEW-NEEDED.md](docs/i18n/REVIEW-NEEDED.md)).
- **Not medical advice:** ClearAir AI provides informational environmental calculations only; guidance never replaces a clinician and does not guarantee safe outdoor exposure.
- **Non-commercial API tier:** Keyless Open-Meteo endpoints use the non-commercial free tier (CC BY 4.0 attribution required; commercial deployments require `OPEN_METEO_COMMERCIAL_API_KEY`).

---

## Security

- Authentication uses hashed passwords (`bcrypt` / `passlib`), HTTP-only cookies + Bearer JWT validation (`security.py`), and cascading account deletion (`DELETE /api/auth/account`).
- Users access only their own records across routines, indoor assessments, saved actions, impact logs, and notifications; demo fixtures are isolated from live accounts via migration (`004_purge_demo_from_live.sql`) and query filters.
- External provider fetches use explicit timeouts and fixed HTTPS provider endpoints (no open user-supplied URL fetching).
- AI inputs and RAG documents are wrapped as untrusted context; outputs validate through Pydantic and enforce non-medical boundaries.
- Full threat model and verification links: [SECURITY.md](SECURITY.md).

---

## Accessibility

- WCAG 2.1 AA contrast verified across Light (Soft Paper `#E9E6DF` / `#F3F1EC` / `#F8F6F1`) and Dark (`#141920`) themes with primary Clear-Sky blue `#1F5F8B` (`6.7:1` against `#F8F6F1`).
- Full keyboard support (`Cmd/Ctrl+K` quick jump, Escape closes popovers), landmarks, skip-to-content link, and accessible icon labels.
- No color-only signaling: AQI badges, exposure matrices, and the 24-hour forecast strip pair color with band labels, icons, and concentration values.
- Full internationalization across 11 languages including right-to-left (`dir="rtl"`) Urdu, `prefers-reduced-motion` pauses animations/particles/3D loops, and full notes live in [docs/ACCESSIBILITY.md](docs/ACCESSIBILITY.md).

---

## Efficiency

- Repository packed size compressed from `143.72 MiB` down to `< 5 MiB` by compressing all photography stills under `100 KB`, removing historical screenshots, copying the MapLibre worker post-install, and providing `scripts/fetch-media.sh` for optional ambient videos.
- Coordinator caching (`300s` environmental TTL + `60s` upstream probe cache) avoids redundant upstream bursts while preserving a single clean countdown refresh timer per dashboard session.
- Heavy 3D Three.js scenes and particle canvases load dynamically client-side, skip hidden tabs via `visibilitychange` + `IntersectionObserver`, and leave mobile paint lightweight.
- Full measurements: [docs/EFFICIENCY.md](docs/EFFICIENCY.md).

---

## Data Sources and Licences

- **Open-Meteo Air Quality & Forecast API** (Copernicus CAMS atmospheric composition + ECMWF weather): CC BY 4.0 (Non-commercial free tier).
- **OpenAQ v3** (optional API key): Open physical ground monitoring station API.
- **CPCB India CAAQMS via `data.gov.in`** (optional API key): Government Open Data License India (GODL).
- **NASA FIRMS VIIRS Active Fire API** (optional API key): NASA Earthdata / LANCE open policy.
- **Guidelines & Factors:** CPCB NAQI (Oct 2014), US EPA AQI (May 2024 PM2.5 update & NowCast), WHO Global Air Quality Guidelines (2021), US EPA CADR indoor sizing, UK DESNZ/DEFRA GHG Conversion Factors (2024).
- **Base Maps & Tiles:** OpenStreetMap contributors and CARTO basemaps via MapLibre GL JS.

---

## Credits

All image creators, Wikimedia Commons licenses, source URLs, and stock video attributions are documented cleanly in [docs/credits.md](docs/credits.md) and machine-verified in [frontend/lib/media-manifest.json](frontend/lib/media-manifest.json).

---

## License

Released under the [MIT License](LICENSE).
