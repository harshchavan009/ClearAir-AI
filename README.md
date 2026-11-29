# ClearAir AI
### Personal Environmental Intelligence Platform

![CI Status](https://github.com/harshchavan009/ClearAir-AI/actions/workflows/ci.yml/badge.svg)

ClearAir AI translates real-time atmospheric observations and forecasts into deterministic CPCB India / US EPA AQI indices, daily outdoor scheduling windows, True HEPA CADR room sizing, transport emissions vs exposure analysis, and cited GenAI guidance across 11 languages (including RTL Urdu).

## Screenshots

| Soft Paper Light Hero | Graphite Dark Overview |
| :--- | :--- |
| ![Landing Light](docs/redesign/pass5/after/light-home-1440.png) | ![Dashboard Dark](docs/redesign/pass5/after/dark-dash-overview-1440.png) |

## Architecture & Key Features

- **Real-Time Multi-Provider Data:** Keyless live Open-Meteo Air Quality (Copernicus CAMS) + Weather (`boundary_layer_height`, `temperature_850hPa`, `dust`, `aerosol_optical_depth`, `uv_index`), plus optional station & hotspot connectors for **CPCB (`DATA_GOV_IN_API_KEY`)**, **OpenAQ v3 (`OPENAQ_API_KEY`)**, **NASA FIRMS (`FIRMS_MAP_KEY`)**, **PurpleAir (`PURPLEAIR_API_KEY`)**, and **WAQI (`WAQI_API_TOKEN`)**.
- **Strict Provenance & Data Lineage:** Every metric separates modeled grid estimates from physical station hardware, exposes observed/fetched timestamps + averaging window (`24h trailing mean` vs `1h current`), and prevents demo fixture mixing in live or Guest accounts.
- **Deterministic Calculators First:** CPCB India NAQI (2014), US EPA PM2.5 (May 2024), WHO 2021 exceedances, US EPA ~4.875 ACH HEPA room sizing, and UK DESNZ/DEFRA 2024 commute carbon factors run deterministically in Python (`pytest` verified).
- **11 Locales + RTL Urdu:** Full SSR locale prefix routing, per-script Noto typography, compact localized timestamps, optional regional digits (Latin default), and `check:i18n` ICU catalog validation.
- **User & Reviewer Surfaces:** Instant **Guest Mode**, public ISR `/air/<city>` forecast pages, `/embed/aqi` iframe widget, `/status` live provider probe dashboard, `/engineering` architecture + build metrics, `/methodology`, and `/api-docs` OpenAPI explorer.

## Local Setup (One-Command Startup)

### Prerequisites
- Python 3.12+ and Node.js 20+

### 1. Configure Environment
```bash
cp backend/.env.example backend/.env
# Open-Meteo works live without API keys.
# Optionally add DATA_GOV_IN_API_KEY, OPENAQ_API_KEY, FIRMS_MAP_KEY, PURPLEAIR_API_KEY, OPENAI_API_KEY.
```

### 2. Run Backend & Frontend Locally
```bash
# Terminal 1: FastAPI backend (port 8001)
cd backend && python3 -m venv .venv && .venv/bin/pip install -r requirements.txt
.venv/bin/uvicorn app.main:app --host 127.0.0.1 --port 8001

# Terminal 2: Next.js frontend (port 3000)
cd frontend && npm install && npm run build
BACKEND_INTERNAL_URL=http://127.0.0.1:8001 npx next start -p 3000
```

## Verification Suite
- **Backend tests:** `cd backend && .venv/bin/python -m pytest -v`
- **Frontend checks:** `cd frontend && npm run check:i18n && npx tsc --noEmit && npm run lint && npm run build`
- **E2E & Multi-Locale Contrast QA:** `node tests/e2e/e2e_full_journey.mjs && node tests/e2e/qa_multilang.mjs`

## Attribution & Deployment
- See [docs/credits.md](docs/credits.md) for data licenses (`CC BY 4.0`, `GODL India`, Wikimedia Commons CC BY-SA imagery, CARTO / OpenStreetMap MapLibre GL JS).
- See [docs/deployment.md](docs/deployment.md), [docs/GO-LIVE-CHECKLIST.md](docs/GO-LIVE-CHECKLIST.md), `render.yaml`, and `frontend/vercel.json` for Vercel + Render/Supabase production rollout.
- See [docs/portfolio/PROJECT-SUMMARY.md](docs/portfolio/PROJECT-SUMMARY.md), [docs/portfolio/RESUME-BULLETS.md](docs/portfolio/RESUME-BULLETS.md), and [docs/portfolio/DEMO-SCRIPT.md](docs/portfolio/DEMO-SCRIPT.md) for reviewer materials.
