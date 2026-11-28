# ClearAir AI: Your Personal Clean-Air Assistant

ClearAir AI is a full-stack environmental intelligence web platform that transforms local air-quality measurements, atmospheric forecasts, and household preferences into practical daily clean-air routines, indoor air filtration guidance, sustainable commute trade-offs, and grounded GenAI explanations.

---

## 1. Architecture Overview

- **Frontend:** Next.js 16 (App Router), React 19, TypeScript (strict), Tailwind CSS, Framer Motion, Recharts, Leaflet, Lucide Icons (`frontend/`).
- **Backend:** Python FastAPI, Pydantic v2, SQLAlchemy 2.0, SlowAPI rate limiting, SSE streaming (`backend/`).
- **Database & Auth:** Normalized 24-table PostgreSQL + `pgvector` schema with Row Level Security (`backend/migrations/`), plus automatic local SQLite persistence (`backend/clearair_local.db`) when `DATABASE_URL` is unset.
- **Deterministic AQI Engine:** Official India CPCB NAQI (with strict 3-pollutant + PM2.5/PM10 completeness and averaging-period validation) and US EPA AQI (including the May 2024 PM2.5 breakpoint update), plus WHO (2021) guideline comparisons.
- **Environmental Data Providers:**
  - **Open-Meteo Air Quality, Weather & Geocoding (Copernicus CAMS, CC BY 4.0):** Live modeled pollutants, hourly history, 4-day forecasts, current meteorology, and city search with no API key required for non-commercial use.
  - **CPCB via data.gov.in (`3b01bcb8-0b14-4abf-b6f2-c1bfd384ba69`):** Configured station adapter via `DATA_GOV_IN_API_KEY`.
  - **OpenAQ v3:** Configured physical station adapter via `OPENAQ_API_KEY`.
  - **PurpleAir v1:** Optional community sensor adapter applying the US EPA Barkjohn (2021) relative-humidity correction formula via `PURPLEAIR_API_KEY`.
  - **Demo Mode:** Isolated, explicitly labeled simulated fixture presets (`backend/app/providers/demo_fixtures.py`) that never mix silently with live data.
- **Documentation:**
  - Design Research: [`docs/design-research.md`](docs/design-research.md)
  - System Architecture: [`docs/architecture.md`](docs/architecture.md)
  - Security Audit Report: [`docs/security-audit.md`](docs/security-audit.md)
  - Deployment & Custom Domain Guide: [`docs/deployment.md`](docs/deployment.md)
  - Attributions & Licenses: [`docs/credits.md`](docs/credits.md)

---

## 2. Local Setup & Installation

### Prerequisites
- Python 3.11+ (verified with Python 3.14)
- Node.js 20+ and npm

### Backend Setup
```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
```

### Frontend Setup
```bash
cd frontend
npm install
```

---

## 3. Running the Application Locally

Start the FastAPI backend in terminal 1:
```bash
cd backend && .venv/bin/uvicorn app.main:app --host 127.0.0.1 --port 8000
```

Start the Next.js frontend in terminal 2:
```bash
cd frontend && npm run dev
```

Or run both in one command from the repository root:
```bash
(cd backend && .venv/bin/uvicorn app.main:app --host 127.0.0.1 --port 8000) & (cd frontend && npm run dev)
```

Open `http://localhost:3000` in your browser.

---

## 4. Environment Variables

See `.env.example` and `backend/.env.example` for the full reference:
- `APP_ENV`, `DEBUG`, `SECRET_KEY`, `CORS_ALLOWED_ORIGINS`, `FRONTEND_URL`
- `DATABASE_URL`, `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`
- `OPENAQ_API_KEY`, `DATA_GOV_IN_API_KEY`, `PURPLEAIR_API_KEY`, `OPEN_METEO_COMMERCIAL_API_KEY`
- `OPENAI_API_KEY`, `OPENAI_MODEL` (optional; deterministic grounded RAG synthesis runs transparently when omitted)
- `INGESTION_INTERVAL_MINUTES`, `STALE_DATA_THRESHOLD_MINUTES`, `DEMO_MODE_ALLOWED`

---

## 5. Database Migrations (Supabase / PostgreSQL)

Execute the SQL files in `backend/migrations/` sequentially inside your PostgreSQL / Supabase SQL editor:
1. `backend/migrations/001_initial_schema.sql`
2. `backend/migrations/002_rls_policies.sql`
3. `backend/migrations/003_seed_reference_data.sql`

---

## 6. Demo Mode Instructions

To walk through simulated winter smog scenarios offline or without external API keys:
1. Toggle **"Try Demo"** in the homepage hero demonstration card, OR
2. Click **"Launch Instant Demo Mode Session"** on `/login`, OR
3. Toggle **"Demo Mode"** in the workspace sidebar or Dashboard Settings.

All demo values display persistent warning banners and `Demo Fixture` provenance badges.

---

## 7. Running Tests & Security Audits

### Backend Unit, Integration & Audit
```bash
cd backend
.venv/bin/python -m pytest -v
.venv/bin/pip-audit -r requirements.txt
```

### Frontend Typecheck, Lint, Build & Audit
```bash
cd frontend
npx tsc --noEmit && npm run lint && npm run build && npm audit --audit-level=moderate
```

### Playwright End-to-End & Responsive Suite
With both backend (`127.0.0.1:8000`) and frontend (`127.0.0.1:3000`) running:
```bash
cd tests/e2e
node e2e_full_journey.mjs
```
