# ClearAir AI System Architecture

## 1. High-Level Overview

ClearAir AI is split into a Next.js App Router frontend (`frontend/`), a Python FastAPI backend (`backend/`), and a normalized PostgreSQL/Supabase schema (`backend/migrations/`) with an automatic SQLite development fallback when `DATABASE_URL` is unset.

```
[Next.js Frontend (App Router, Tailwind, Recharts, Leaflet)]
   |-- REST + Streaming SSE + Realtime Alert Stream
   v
[FastAPI Backend]
   |-- Auth & Session Layer (HTTP-only JWT cookie + Supabase Auth ready)
   |-- Deterministic AQI Engine (CPCB India NAQI + US EPA 2024 + WHO 2021)
   |-- Provider Abstraction Layer (Open-Meteo Live, OpenAQ v3, data.gov.in CPCB, PurpleAir, Demo Fixtures)
   |-- Background Scheduler (Periodic ingestion + alert evaluation with cooldowns)
   |-- Deterministic Engines (Daily Routine Planner, Indoor CADR Coach, DESNZ/DEFRA Emissions)
   |-- AI Safety & RAG Layer (pgvector / cosine retrieval, injection neutralization, Pydantic validation)
   v
[PostgreSQL + pgvector + RLS (Supabase)  /  SQLite Local Persistence]
```

## 2. Strict Data & Concept Separation

1. **Provider Provenance:** Every observation and forecast stores `provider`, `data_kind` (`station_measurement`, `community_sensor`, `modeled_forecast`, or `demo_fixture`), `observed_at` (UTC), `fetched_at` (UTC), and `license_name`. Demo mode data is isolated in `demo_fixtures.py` and never blended with live readings.
2. **Official CPCB AQI Completeness:** `aqi_engine.py` refuses to emit an official `cpcb_aqi` unless at least 3 of the 8 CPCB pollutants are present, at least one is `PM2.5` or `PM10`, and the averaging basis meets 24-hr / 8-hr reporting eligibility.
3. **Impact vs Exposure vs Ambient Quality:**
   - *Environmental Impact*: estimated kg CO2e avoided using UK DESNZ/DEFRA 2024 factors and user-recorded distances/modes.
   - *Exposure Management*: actions modifying time/location of outdoor exertion or indoor filtration.
   - *Ambient Air Quality*: measured or modeled outdoor concentrations from external providers.
4. **AI Grounding:** Deterministic engines compute AQI status, pollutant exceedances, safety rules, and CADR/emissions math before any LLM writes narrative guidance. Assistant output is validated against `AssistantStructuredResponse` in Pydantic, and retrieved/user text is treated strictly as untrusted data.
