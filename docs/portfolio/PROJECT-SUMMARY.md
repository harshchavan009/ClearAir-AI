# ClearAir AI: Project Summary

## Problem Statement
Air quality dashboards typically display raw AQI integers or city-level averages without distinguishing modeled grid estimates from physical monitoring hardware, stating averaging windows (such as 24-hour vs 1-hour PM2.5), or translating pollution metrics into actionable daily routines, indoor HEPA room sizing, and transport emissions tradeoffs.

## What ClearAir AI Delivers
- **Real-Time Multi-Provider Environmental Pipeline:** Integrates live Open-Meteo Air Quality (Copernicus CAMS) and Weather variables (planetary boundary layer height, 850 hPa temperature inversion delta, AOD, UV) with optional connectors for India CPCB (`data.gov.in`), OpenAQ v3, NASA FIRMS (`FIRMS_MAP_KEY`), PurpleAir (with US EPA Barkjohn 2021 humidity correction), and WAQI.
- **Deterministic Regulatory Engines:** Computes India CPCB NAQI (Oct 2014) and US EPA (May 2024) sub-indices with completeness validation, WHO 2021 exceedance multiples, US EPA ~4.875 ACH HEPA room sizing, and UK DESNZ/DEFRA 2024 commute emission comparisons cleanly separated from inhaled exposure.
- **Grounded GenAI Clean-Air Assistant:** Streams concise recommendations framed strictly on the current backend observation, household consent flags, and WHO/CPCB/EPA reference citations while refusing medical diagnosis or unsafe prompt injections.
- **Multilingual Soft Paper Interface:** Next.js 16 SSR frontend supporting 11 user-facing Indian and global locales (including Urdu RTL layout mirroring), Clear Sky Soft Paper daylight haze light theme + Graphite Dark parity, Data Lineage popovers, live SSE alert streaming, `/air/<city>` ISR public pages, `/embed/aqi` iframe widgets, `/engineering` build-artifact telemetry, and `/api-docs`.

## Measured Technical Scope
- **Backend:** Python, FastAPI, SQLAlchemy (SQLite local / PostgreSQL + Supabase RLS migrations), 58 HTTP/SSE API route handlers, 12 automated `pytest` tests.
- **Frontend:** Next.js 16 (Turbopack App Router), TypeScript, React 19, `next-intl` (11 user locales + pseudo-locale QA with 100% key parity), Tailwind CSS v4, Recharts, MapLibre GL JS, React Three Fiber (`Three.js`).
- **Accessibility & QA:** Playwright E2E full-journey test suite and automated multi-locale WCAG AA contrast audit (`282/282` elements verified at `>= 5.14:1` ratio).
