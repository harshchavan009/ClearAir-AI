# ClearAir AI Architecture Overview

## 1. Layers and Responsibilities

1. **Presentation Layer (`frontend/`):** Next.js 16 App Router with strict TypeScript (`tsconfig.json`), Tailwind CSS v4 design tokens (`globals.css`), 11-locale routing via `next-intl` (`frontend/messages/*.json`), accessible charts (Recharts), 2.5D/3D canvases (Three.js + MapLibre GL), and zero-key Guest Workspace support.
2. **API & Proxy Boundary (`frontend/app/api/[...path]`, `frontend/app/api/media-available`):** Same-origin proxy forwarding authenticated cookies and headers to FastAPI while exposing local still/video asset availability cleanly without console 404 errors.
3. **Application & Routing Layer (`backend/app/routers/`):** FastAPI routers enforcing Pydantic request schemas, rate limits (SlowAPI), HTTP-only JWT cookie / Bearer auth, and per-user authorization checks.
4. **Deterministic Domain Engines (`backend/app/services/`):**
   - `aqi_engine.py`: India CPCB NAQI (2014), US EPA 2024 with 12-hour NowCast PM2.5, WHO 2021 exceedance ratios.
   - `recommendations.py`: Daily 4-block routine planner, synchronized exposure verdict + activity matrix single source of truth.
   - `indoor_coach.py`: US EPA room-volume CADR (~4.875 ACH) sizing & source-control guidance.
   - `emissions.py`: UK DESNZ 2024 per-km transport CO2e savings isolated from personal exposure suitability.
   - `rag.py`: Curated evidence retrieval, structured response verification, prompt-injection & medical safety guardrails.
5. **Provider Abstraction Layer (`backend/app/providers/`):** Keyless live Open-Meteo (air quality, boundary layer height, 850 hPa temp, AOD, UV) alongside optional `openaq.py`, `cpcb.py`, `purpleair.py`, `firms.py`, and isolated `demo_fixtures.py`.
6. **Persistence (`backend/app/models.py`, `backend/migrations/`):** PostgreSQL + `pgvector` schema (with Supabase RLS policies in `002_rls_policies.sql`) and automatic local SQLite fallback when `DATABASE_URL` is unset.

## 2. Key Architectural Trade-Offs

- **Single SQLite Fallback vs Mandatory Cloud DB:** Choosing automatic SQLite fallback lets any evaluator or reviewer run the full backend/frontend stack locally in under 60 seconds with zero credentials while preserving full Postgres migration parity in production.
- **Deterministic Calculators Before GenAI:** Having Python engines compute AQI indices, exposure limits, CADR CFM, and emissions before touching an LLM guarantees repeatability, unit-testability, and graceful offline/zero-key degradation.
- **Still Posters Committed, Videos Optional:** Externalizing looping video files into `scripts/fetch-media.sh` while keeping sub-100 KB compressed WebP/AVIF stills committed preserves crisp visual fidelity while holding git packed size cleanly under 5 MiB.
