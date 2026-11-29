# ClearAir AI Pass 5 Implementation Plan

## Execution Sequence

1. **Identity, Guest Mode, & Demo Isolation (`Step 3`)**
   - Support seamless anonymous **Guest Session** (`guest` role / local-first preferences + live Open-Meteo data across all dashboard modules) alongside Email Auth registration/login, upgradable without losing saved locations or preferences.
   - Ensure `/try-demo` / Demo Session remains strictly isolated and never mixes into live or Guest tables.
   - Run an automatic startup/SQL migration purging any `[DEMO]` / `is_demo = true` alerts, plans, checklist items, or impact records from non-demo accounts.
   - Replace `"ug/m3"` with `"µg/m³"` inside backend alert notifications (`backend/app/services/alerts.py`).
   - Add ESLint + test checks forbidding `demo_fixtures` imports or arbitrary unattributed numeric literals in UI modules.

2. **Soft Paper Light Theme, Dark Polish, Particles, & 3D/Map Styling (`Step 4`)**
   - Apply Soft Paper palette tokens in `frontend/app/globals.css`: `--bg-page: #E9E6DF`, `--bg-surface: #F3F1EC`, `--bg-raised: #F8F6F1`, `--bg-sunken: #DFDBD2`, `--border: #D2CDC0`, `--border-strong: #BDB7A8`, `--text-primary: #1B1F23`, `--text-secondary: #545C66`, `--text-muted: #6B7480`, `--accent: #1F5F8B`, `--on-accent: #F8F6F1`, `--warning: #A8691A`, `--alert: #A93F39`.
   - Enforce mid-tone warm-slate `"dusk haze"` scrim (`rgba(42, 47, 54, 0.58)`) over light hero video with crisp light text/controls and scroll-triggered Soft Paper header transition + soft haze edge transition below hero.
   - Shift `VolumetricParticlesCanvas` light colors to subtle graphite/amber mist at reduced opacity with text-block legibility fade, and apply dedicated warm Paper/graphite lighting and shadows to `InversionLayerCanvas`, `RoomVolumeCanvas`, `ForecastRibbonCanvas`, `ImpactModeCanvas`, and MapLibre `PollutionMap3D`.
   - Tighten `.dark` atmospheric top haze so dark card surfaces stay crisp graphite.

3. **Dynamic Providers, Boundary-Layer Inversion, AQI Math Verification, & Provider Status (`Step 5`)**
   - Upgrade `backend/app/providers/open_meteo.py`: request Weather `boundary_layer_height`, `temperature_2m`, `temperature_850hPa`, `uv_index` + AQ `dust`, `aerosol_optical_depth` and compute real **Inversion Indicator** (`temp_diff` / `mixing_height_m`).
   - Add NASA FIRMS (`FIRMS_MAP_KEY`) connector `backend/app/providers/firms.py` (gracefully reporting missing env var + setup instructions when absent; displaying 24-72h hotspot markers & disclaimer when configured).
   - Fix `/api/air-quality/provider-status` + `frontend/app/status/page.tsx` contract alignment + cached scheduled probes + explicit `DATA_GOV_IN_API_KEY`, `OPENAQ_API_KEY`, `PURPLEAIR_API_KEY`, `FIRMS_MAP_KEY`, `WAQI_API_TOKEN` states.
   - Add `DataLineagePopover` component displaying value, unit, kind, provider, grid/station, observed/fetched time, averaging window (`1h` vs trailing `24h`), and methodology.
   - Add worked-example unit tests in `backend/tests/test_aqi_engine.py` verifying CPCB `349` (trailing 24h mean `183.3 µg/m³` PM2.5) and US EPA 2024 breakpoints, and label both 24h AQI basis and 1h current concentration on every gauge.
   - Create versioned reference tables API (`/api/reference/standards`) surfaced in Methodology.
   - Update scheduled ingestion countdown badge (`Next refresh in mm:ss`) + `"what changed since yesterday"` calculation on Overview.

4. **Defects, Imagery, Empty States, & Copy (`Step 6`)**
   - Replace `indoor-living.webp` with verified commercial HEPA air purifier imagery (`Levoit LV-H133` CC BY-SA 2.0) and `tree-lined-street.webp` with verified Delhi urban greenery (`View of Lodi Gardens.jpg`, CC BY-SA), updating `lib/media-manifest.json` and `docs/credits.md`.
   - Fix all 2.3/5 UI defects: footer duplicate `About`, repeated eyebrows/panel titles, `"ug/m3"` -> `"µg/m³"`, `localDigits` default `false`, Language display dedup (`English` not `English · English`), red-team prompt removed from Assistant suggestions, Learn status (`Not started`/`In progress`/`Complete`), Indoor Coach `"Room"` label, Commute `"Origin"`, `"Destination"`, `"Distance (km)"`, `"Baseline vehicle"`, Impact numbering `1, 2, 3`, Community `"Join & Log Action"`, Alerts readable labels, compact `Today 2:30 am` timestamps, and designed Empty States replacing `"N/A"`.

5. **User & Recruiter Features (`Step 7`)**
   - User (`6.1`): `/air/[city]` ISR public pages (`revalidate = 900`), dynamic AQI-reactive `<title>` & SVG favicon (`AqiTabStatus.tsx`), `/embed/aqi` iframe widget + snippet builder, pre-run Exposure Advisor with 24h window bar, upgraded Assistant (pinned composer, grouped safe prompts, source citation chips, capabilities panel), Overview inversion/hotspot/24h-delta cards, Cmd+K live preview.
   - Recruiter (`6.2`): 60-second Guided Tour in Guest/Workspace, `/engineering` with repo SVG architecture diagram & build-time measured artifact stats (`scripts/collect_metrics.mjs`), `/api-docs` OpenAPI explorer with read-only `"Try it"`, `config/builder.ts`, portfolio docs (`README.md`, `docs/portfolio/PROJECT-SUMMARY.md`, `RESUME-BULLETS.md`, `DEMO-SCRIPT.md`), `.github/workflows/ci.yml`, `vercel.json` / `render.yaml` deploy configs.

6. **Verification, Locale Sweep, Contrast, Performance, & Push (`Step 8`)**
   - Expand all 12 message catalogs (`en`, `hi`, `gu`, `mr`, `bn`, `ta`, `te`, `kn`, `ml`, `pa`, `ur`, `xx`) cleanly with `check:i18n` passing.
   - Verify 6 widths (`1440, 1280, 1024, 768, 390, 360`), Light & Dark contrast AA, `pytest`, `tsc`, `eslint`, `next build`, `e2e_full_journey.mjs`, `qa_multilang.mjs`, and `/air/new-delhi` + `/engineering` + `/status` + `/embed/aqi`.
   - Capture final Pass 5 AFTER screenshots and deliver honest Section 9 report + clean Git push.
