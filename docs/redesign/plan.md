# ClearAir AI Frontend Redesign Plan ("The Atmospheric Instrument")

**Date:** November 28, 2026  
**Target:** Elevate ClearAir AI into a precision environmental instrument with layered depth, data-driven atmosphere, purposeful Three.js 3D data scenes, tilted MapLibre 3D station columns, real licensed media, and refined Linear/Stripe-caliber layouts across all 23 routes.

---

## 1. Design Tokens, Elevation, Typography & Data-Driven Haze

### Four Elevation Levels (`globals.css`)
- `--surface-page`: Page background (`#F3F5F1` light / `#0A110F` dark)
- `--surface-base`: Standard cards & sidebars (`#FFFFFF` light / `#111A17` dark) with `1px solid var(--border-subtle)`
- `--surface-raised`: Primary instruments, hero gauge, active workspace panels (`#FFFFFF` with inner top highlight `inset 0 1px 0 rgba(255,255,255,0.85)` and shadow `0 4px 16px rgba(23,35,31,0.06)` light; `#16221E` dark)
- `--surface-overlay`: Popovers, command palette, map tooltips, drawers (`#FFFFFF` with `0 12px 32px rgba(23,35,31,0.12)` light; `#1B2A25` dark)
- Tactile grain overlay: Subtle inline SVG fractalNoise at `2.5%` opacity (`<= 4%`) across page canvas.

### Data-Driven Atmospheric Haze
- Driven directly by the selected location's active AQI band (`good`, `satisfactory`, `moderate`, `poor`, `very_poor`, `severe`) with smooth `800ms` CSS transitions.
- Uses restrained brand sage (`#DCE9E1`), warm sand (`#F2EAD7`), dusty amber (`#F0DEC4`), and muted terracotta (`#EED8D5`) at low alpha (`0.14` to `0.24`), ensuring crisp WCAG AA text legibility. Zero purple, zero rainbow gradients.

### Typography Scale (Self-Hosted Geist + Geist Mono)
- `--text-display`: `clamp(2.25rem, 4vw, 3.25rem)` (`-0.035em` tracking, `1.06` line height)
- `--text-title`: `1.5rem` to `1.875rem` (`-0.025em` tracking)
- `--text-section`: `1.125rem` (`-0.015em` tracking)
- `--text-metric`: `3rem` to `3.75rem` (`font-variant-numeric: tabular-nums`, tight `-0.03em` tracking)
- `--text-overline`: `0.6875rem` (`0.08em` tracking, uppercase)

---

## 2. Unified Provenance & Copy Standardization

- Unified `SourceKindBadge` vocabulary everywhere:
  - `Measured` (station / sensor network measurements)
  - `Model estimate` (Copernicus CAMS / Open-Meteo gridded model)
  - `User entered` (manual household indoor readings)
  - `Demo fixture` (controlled simulated scenarios, never labeled "Official")
- Replace all raw keys (`standard_day`, `none`, `affordable`, `free`, `active`, `CPCB_INDIA`, `demo_fixture`) with human-readable formatters in `frontend/lib/labels.ts` and proper `<select>` controls in Settings.
- Fix Air Quality duplicate card bug: show exactly one India CPCB card and one US EPA card side by side with a methodology comparison guide. When Demo Mode is active, label the CPCB-scale card `"Demo fixture, CPCB scale"` instead of `"Official"`.
- Synchronize alert and freshness timestamps using the same `observed_at` UTC source formatted cleanly in local time, and fix Demo Banner button contrast to strict WCAG AA.

---

## 3. Shared Precision Instrument Components

1. **`RadialAqiInstrument` (`components/environmental/RadialAqiInstrument.tsx`):** Precision SVG radial gauge arc (`240deg` sweep) with animated needle/arc settling (`600ms`), large tabular AQI reading, adjacent category badge + icon, dominant pollutant, active standard, provenance pill (`Measured` / `Model estimate` / `Demo fixture`), and live ticking relative freshness indicator.
2. **`PollutantSparkTiles` (`components/environmental/PollutantSparkTiles.tsx`):** Grid of PM2.5, PM10, NO2, O3, SO2, CO tiles with mini 24h inline SVG sparklines, unit labels, and accessible explanatory tooltips.
3. **`BandShadedTrendChart` (`components/environmental/BandShadedTrendChart.tsx`):** Recharts ComposedChart featuring horizontal AQI category background bands (`ReferenceArea`), peak reading annotation (`ReferenceDot` / badge), active hover crosshair, multi-field tooltip (concentration, unit, band, source, timestamp), best outdoor window highlight, and accessible data table toggle.

---

## 4. Three.js / React Three Fiber 3D Data Scenes & MapLibre 3D Map

All 3D components lazy-load (`next/dynamic` with `ssr: false`), cap `dpr={[1, 2]}`, pause when hidden or off-screen, expose `aria-hidden` on canvas with adjacent readable summaries and legends, and fall back to static SVG/poster visuals under `prefers-reduced-motion`, missing WebGL, or data-saver mode:

1. **`ParticleAtmosphereCanvas` (Hero):** Instanced Three.js particle field (`<= 12,000` desktop / `<= 3,200` mobile) whose density maps to `pm25_ugm3`, drift velocity and angle map to `wind_speed_kmh` and `wind_direction_deg`, and tint maps to the AQI category band. Updates smoothly when location or Demo/Live toggles.
2. **`InversionLayerScene` (Landing Problem & Learn):** Interactive 3D city valley cross-section with a user-controlled time-of-day scrubber (`05:00` inversion trap to `14:00` solar mixing dispersion). Labeled `"Illustrative model"`.
3. **`ForecastRibbon3D` (Air Quality):** 3D extruded time-series ribbon across 24 to 72 hours (`x`: time, `y`: PM2.5 height, color: category band), toggled alongside the 2D band-shaded chart, with hover readout and `"Model forecast"` label.
4. **`PollutionMap3D` (`components/environmental/PollutionMap3D.tsx`):** MapLibre GL tilted map (`pitch: 48`, `bearing: -12`) supporting Light (`CARTO Positron`) and Dark (`CARTO Dark Matter`) basemaps with 3D `fill-extrusion` columns at monitoring station coordinates (height proportional to PM2.5/PM10), interactive station popovers, pollutant/provider filters, and honest coverage empty state.
5. **`RoomVolumeVisualizer3D` (Indoor Coach):** Parametric 3D room scaled to user-entered floor area and ceiling height, showing a scaled purifier unit and indicative airflow stream lines calibrated to computed EPA CADR. Labeled `"Indicative airflow model, not a sensor measurement"`.
6. **`ImpactMode3D` (Impact Tracker):** Restrained 3D stacked/ring breakdown of `kg CO2e` avoided by commute mode from user-logged records (or a clearly labeled sample preview when zero trips exist).

---

## 5. Real Media Assets & Optimization

- Source real, permissively licensed photographs and videos from Wikimedia Commons (verified via API metadata for `Public Domain`, `CC0`, `CC BY 2.0`, `CC BY-SA 4.0`).
- Optimize images locally using Pillow to responsive `.webp` and `.avif` files with base64 blur placeholders in `frontend/public/media/`.
- Record every asset's title, creator, source URL, license, and retrieval date in `docs/credits.md` and link it in the footer. If any specific video clip cannot be compressed cleanly under 3 MB without `ffmpeg`, document it honestly in Section 11 and provide exact search guidance.

---

## 6. Page-by-Page Redesign Targets

- **Public Landing (`/`):** 11 purposeful, distinct sections (Hero with video/photo backdrop + 3D particles + live instrument card; 3D Inversion Explainer + WHO citations; Interactive Morning-to-Night Routine Stepper; Indoor Photo + 3D Room CADR; Assistant Transcript Demo; Smart Commute DESNZ Comparison; Impact & Community Preview; Technical Pipeline Diagram; Data Sources & Limits Matrix; FAQ; Final CTA + Footer).
- **App Shell:** Refined Linear-inspired collapsible `236px` sidebar with keyboard shortcuts, bottom compact data-mode + freshness pill, and full `1440px` 12-column workspace grids.
- **All 13 Dashboard Pages:** Redesigned per Section 7 specs (slim collapsible onboarding checklist on Overview, auto-generated plan skeleton on first Daily Planner visit, 3-column AI Assistant with context rail, ranked action rows on Sustainable Living, 2-column sticky-nav Settings with select dropdowns, and full dark mode parity).
