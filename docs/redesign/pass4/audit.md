# ClearAir AI Pass 4 Browser & Codebase Audit

Audit Date: 2026-11-29  
Baseline Captures: `docs/redesign/pass4/before/en/` and `docs/redesign/pass4/before/hi/`

## 1. Visual & Color System Findings

1. **Green Brand Accent Clash:** Primary buttons (`#173d32`), links (`#2a6f60`), active sidebar rows, saved location chips, focus rings, progress bars, and `BrandLogo` / `icon.svg` / `manifest.ts` use dark forest green and mint green tones. Against warm haze backdrops (`--atmosphere-tint` amber/red), buttons look muddy and visually collide with the AQI Good category green.
2. **Chart Palette:** `BandShadedTrendChart.tsx` and pollutant cards use green/amber strokes instead of a colorblind-safe clear-sky palette distinct from AQI category bands.
3. **Alternate Theme Missing:** No alternate "Ivory and Ember" comparison palette or `/dev/palette` dev review route exists yet.

## 2. Multilingual & Locale Findings

1. **Incomplete Coverage:** `frontend/lib/i18n.ts` only defines ~28 navigation and banner keys for `en`, `hi`, and `gu`. Hero copy, all page headings/descriptions, forms, planner cards, exposure matrix, assistant suggestions, indoor coach, commute, impact, community, learn articles, legal pages, `.ics` exports, PNG cards, and CSV headers remain hardcoded English.
2. **Locale Persistence Bug:** `AppProvider.refreshProfile()` overwrote `localStorage` `clearair_lang` with DB `UserPreference.language` (`"en"`) on reload or post-signup instead of honoring visitor/browser choice or using locale-prefixed routing.
3. **Script & Typography Gaps:** Only `Geist` is loaded; Noto Sans scripts for Devanagari (Hindi, Marathi), Gujarati, Bengali, Tamil, Telugu, Kannada, Malayalam, Gurmukhi (Punjabi), and Noto Naskh Arabic (Urdu RTL) are missing. No RTL layout mirroring or CSS logical properties (`ms-`, `me-`, `ps-`, `pe-`, `dir="rtl"`) exist.
4. **Raw Tokens & Broken Formatting:** Observed directly in screenshots (`dash-daily-plan-1440.png`, `home-1440.png`):
   - `updated Updated 24m ago` duplicate word bug on hero chip.
   - `(modeled_forecast)`, `morning`, `afternoon` leaking as raw lowercase strings.
   - `Free (Or Existing N95/KN95 Respirator)` unlocalized server prose.
   - ASCII units (`ug/m3`, `CO2e`) instead of `µg/m³` and `CO₂e`.
   - `"A11y"` developer abbreviation in top bar.

## 3. Premium UX & Layout Findings

1. **Crowded Top Bar (`DashboardShell.tsx`):** Houses 8 separate widgets (`Location`, `Quick jump`, `VIDEO | STILL | OFF`, `3 Theme icons`, `A11y`, `Language`, `Bell`, `Profile`), crowding laptops cleanly into multiple clusters.
2. **Dashboard Overview Fold Issue (`dash-overview-1440.png`):** Five stacked sections (`Header + CTAs`, `3-step Optional Household Setup`, `Family Places`, `Giant Search Bar`, `Freshness Banner`) push the hero AQI Radial Instrument and temperature/wind tiles halfway below the bottom edge of a `1440x900` laptop viewport.
3. **Excessive Monospace:** Kicker overlines (`COMMAND OVERVIEW`, `ATMOSPHERIC TELEMETRY`, `WORKSHOP PREFERENCES`) and stat values overuse monospace font across non-code UI elements.
4. **3D Scene Loading & Fallback Regressions:** `WebGLSceneWrapper.tsx` delayed mount with both an `800ms` timer and `requestIdleCallback(1200)`, leaving white empty containers during dynamic chunk loading (`learn-1440.png`), while fallback SVG placeholders (`Purifier inactive`, `Thermal cap (7:00)`) appeared bare on reduced motion / slow hydration.
5. **Media Brand & Sign Inspection:**
   - `indoor-living.webp` and `indoor-bedroom.webp` (`Levoit LV-H133`) prominently show the `"Levoit"` logo on the front unit (needs neutral crop / logo-free replacement).
   - `tree-lined-street.webp` (`Shantipath`) prominently features an `"Embassy of the Kingdom of the Netherlands"` blue road sign unrelated to sustainable commuting captioning.

## 4. Carry-Over Defects Verification (`Section 2.4`)

1. **Why Demo/System Appeared Previously:** SQLite DB inspection (`clearair_local.db`) confirmed an older `demo-151c85c1bb24@demo.clearair.local` row had `theme='system'`, and previous verification (`verify_redesign.mjs`) logged in via `/api/auth/demo-session`, leaving browser cookies attached to `ClearAir Demo Family` (`demo_mode_enabled=1`). New real registrations in `auth.py` already default to `demo_mode_enabled=False` and `theme='light'`.
2. **Live Outbound Check:** Outbound HTTPS to `api.open-meteo.com` and `air-quality-api.open-meteo.com` works live (`200 OK`, observed telemetry active for New Delhi). Still, we will ensure old seeded demo rows never boot as default, Settings defaults strictly to Light + Live, and failed live fetches provide an explicit single-click Retry button.
