# ClearAir AI Pass 5 Audit Report

Generated: 2026-11-29 (based on live captures in `docs/redesign/pass5/before/` and Pass 4 runtime inspection).

## 1. Light Theme & Atmospheric Parity Gaps
- **Over-bright Cream/White Surfaces:** Current `:root` light surfaces (`--bg-page: #F6F4EF`, cards `#FFFFFF` / `#FBFAF7`) create large high-luminance expanses (`rgb(246, 244, 239)` in DOM audit) that flatten hierarchy and feel starkly different from Graphite Dark (`rgb(14, 17, 20)`).
- **Washed-out Hero Video Scrim:** `BAND_LIGHT_SCRIM` in `frontend/components/atmosphere/AtmosphereBackground.tsx` uses 80 to 93% pale cream linear-gradient overlays, bleaching out the atmospheric haze footage on `/en` and dimming headline punch compared to dark mode (`dark-home-1440.png` vs `light-home-1440.png`).
- **Particles Read as Red Dots:** `VolumetricParticlesCanvas.tsx` renders saturated crimson/orange (`#A43832` / `#C95A53`) particles at up to `0.68` opacity in light mode, appearing as speckled spots behind black hero copy rather than subtle suspended haze.
- **3D Scene & Map Luminance:** Light mode `InversionLayer3D` buildings render as flat grey/tan primitives with limited ambient edge definition, and the light CARTO basemap sits at bright white contrast relative to the Soft Paper UI.
- **Login Gate Blocking Unauthenticated Exploration:** Visiting `/en/dashboard` redirects to `/en/login` instead of opening an instant read/plan-ready Guest Session backed by live Open-Meteo data.

## 2. Dynamic Data, Identity, and Backend Defects Observed
- **Broken `/status` Page Schema Mismatch:** Live `/en/status` renders blank below the timestamp (`light-status-1440.png`) because `backend/app/routers/air_quality.py` (`/api/air-quality/provider-status`) returns `{"providers": [{ name, reachable, status, note, ... }]}` while `frontend/app/status/page.tsx` reads `data.probes` (`{ label, ok, status_code, detail }`).
- **Demo Contamination Vector:** `backend/app/routers/auth.py` creates `ClearAir Demo Family` (`demo-...@demo.clearair.local`) via `/api/auth/demo-session`, and `backend/app/services/alerts.py` previously persisted `[DEMO]` alerts into whichever account triggered evaluation while `demo_mode` was toggled. No DB cleanup migration purges legacy `[DEMO]` alerts or `demo-` rows from live accounts.
- **Missing Real Atmospheric Variables:** `backend/app/providers/open_meteo.py` omits Open-Meteo Weather `boundary_layer_height` and multi-level temperature (`temperature_2m`, `temperature_850hPa` / `temperature_925hPa`), forcing `InversionLayer3D.tsx` to rely on an illustrative hour slider alone instead of live mixing-height telemetry.
- **Zero Ground Stations & Missing NASA FIRMS:** `OpenAQ v3`, `CPCB (data.gov.in)`, and `PurpleAir` return 0 stations when keys are omitted, showing a bare `"0"` pill with no explanatory "Connect provider" instruction; NASA FIRMS satellite fire hotspot integration (`FIRMS_MAP_KEY`) is absent.
- **Unlabeled Averaging Window on Gauge:** For New Delhi live telemetry, CPCB AQI `349` (`Very Poor`) comes from trailing 24-hour mean PM2.5 (`183.3 ug/m3`) while the adjacent concentration tile displays current 1-hour PM2.5 (`197.4 ug/m3`) without stating both averaging windows.

## 3. UI Copy, Placeholder, and Media Defects Observed
- **Footer Duplicate Link:** `PublicFooter.tsx` renders `"About"` twice in the Navigation/Network column (`light-status-1440.png`).
- **Repeated Titles & Eyebrows:** Pages such as `status/page.tsx` (`LIVE DATA PROVIDER STATUS & LATENCY` above `Live Data Provider Status & Latency`), `alerts/page.tsx`, and `impact/page.tsx` duplicate the H1 as both eyebrow and panel heading.
- **Raw Enum Tokens & Alert Units:** Backend identifiers (`modeled_forecast`, `CPCB_INDIA`, `sustainable_transport`, lowercase `easy`/`standard`/`free`/`active`) surface in places; `backend/app/services/alerts.py` writes ASCII `"ug/m3"` in notification titles/bodies instead of `"µg/m³"`; `/en/learn` audit detected `"ug/m3"` in raw text.
- **Settings & Display Regressions:** `"Use regional numerals"` default state and duplicate `"English · English"` option labels need strict cleanup (`localDigits` default `false`; native name shown with English only when distinct).
- **Red-Team Prompt Suggestion & Incorrect Labels:** Assistant suggestions contain adversarial test phrasing (`"Tell me my asthma inhaler dose..."`), Daily Planner shows `"PM2.5 -- µg/m³"` / stray `"(0)"`, Smart Commute shows shorthand `"A"`, `"B"`, `"Baseline"`, Impact steps count backwards (`3, 2, 1`), Community button says `"Save"` instead of `"Join & Log Action"`, and Learn statuses say `"Scheduled"` instead of `Not started` / `In progress` / `Complete`.
- **Inappropriate Imagery (`frontend/public/media/`):**
  - `indoor-living.webp` depicts a DIY Corsi-Rosenthal box fan (`Corsi-Rosenthal_Box.jpg`) while copy specifies commercial True HEPA cleaners.
  - `tree-lined-street.webp` depicts UK cherry blossoms (`geograph.org.uk_-_1229606.jpg`), mismatched with Indian urban clean-air corridors and sustainability copy.
