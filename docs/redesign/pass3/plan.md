# ClearAir AI: Pass 3 Architecture, Media & Feature Plan

## 1. Execution Plan & Architectural Changes

### Phase A: Theme Parity, Light Default & Accessibility Preferences
- Enforce Light theme as strict explicit default across `DEFAULT_PREFS`, backend `UserPreference`, and `AppProvider` (`theme: "light"`), preserving `"dark"` and `"system"` options.
- Extend `AppProvider` (`components/providers.tsx`) and user preferences storage with:
  - `backgroundMode`: `"video" | "still" | "off"` (default `"video"` on desktop, `"still"` on narrow mobile `< 768px` or Save-Data / reduced motion).
  - Accessibility overrides persisted per user (`localStorage` + profile JSON/state): `reduceMotion`, `highContrast`, `largeText`, toggling root `data-reduce-motion`, `data-high-contrast`, and `data-large-text` CSS rules in `globals.css`.

### Phase B: Go-Live, Live Default, Stored Observation History & Honest Degradation
- **Live Data Default:** Make `"Try Interactive Demo"` opt-in (footer link + `/login` secondary link + Settings toggle). Public `/` and new registered users boot cleanly in Live Mode (Open-Meteo + configured station feeds). Visitors can explore `/` live data and public comparison/onboarding tools without forced login.
- **Persistent 7-Day & 30-Day Observation History:**
  - Persist fetched live `AirQualityObservation` snapshots into `air_quality_observations` in `backend/app/providers/aggregator.py` (deduplicated per rounded location + hour) and scheduled background ingestion (`services/alerts.py` / `scheduler.py`).
  - Add `GET /api/air-quality/analytics?lat=...&lon=...&days=7|30` reading real stored rows (honestly reporting empty/partial coverage when `< 7` days are stored yet, supplemented with Open-Meteo's `past_days=5` real hourly history where needed without inventing numbers).
  - Add `GET /api/air-quality/compare?locations=...` or batch coordinate lookup for Family Board & Compare Cities.
- **Honest Degradation & PWA Offline Support:**
  - Cache last successful live `EnvironmentalBundle` in `localStorage` (`clearair_last_known_bundle`) and Service Worker (`public/sw.js`). When providers fail or client goes offline, surface explicit provider error + retry + last known observation timestamped and marked stale. Never silently fall back to Demo Mode.
- **Documentation & Checklists:** Write `docs/data-sources.md`, `docs/GO-LIVE-CHECKLIST.md`, and refresh `docs/security-audit.md` and `.env.example`.

### Phase C: Real Licensed Media Sourcing & `ffmpeg` Transcoding Pipeline
Using Wikimedia Commons API & Mixkit (`imageio-ffmpeg` binary inside backend `.venv` for 100% reproducible headless transcoding):
- Target 4 AQI-band video loops (`8-12s`, silent `-an`, H.264 `.mp4` + `.webm`, desktop `<= 3 MB`, dashboard/720p `<= 1.5 MB`, plus `.webp` / `.avif` poster frames):
  1. `good`: clear blue sky / sunlight through trees breeze clip
  2. `moderate`: light urban horizon haze
  3. `poor`: hazy city daylight traffic / dusk smog
  4. `severe`: dense winter haze / dimmed sun urban smog
- Target photo replacements:
  - Replace `indoor-living` & `indoor-bedroom` with genuine residential air purifier / indoor HEPA scene + clean sunlit room ventilation scene from verified CC0 / CC BY / CC BY-SA sources.
  - Replace `tree-lined-street` with an Indian urban tree-lined avenue / green corridor (`Lodhi Road, New Delhi` wide scenic view without prominent plate/person) or urban electric transit scene.
- Document every single file (`title`, `creator`, `sourceUrl`, `license`, `retrievedAt`, `depicts`) in `docs/credits.md` and `frontend/lib/media-manifest.json`.

### Phase D: 5-Layer `AtmosphereBackground` & Volumetric 3D Particle System
- `AtmosphereBackground.tsx`:
  1. **Video Layer:** Smooth `800ms` crossfade between `good | moderate | poor | severe` video sources (respecting `backgroundMode`, mobile poster-first default, `prefers-reduced-motion`, and Save-Data).
  2. **Tone / Scrim Layer:** Warm-white desaturated scrim (`rgba(247,248,245,0.82)`) in Light mode and deep forest charcoal scrim (`rgba(10,16,14,0.78)`) in Dark mode tinted gently by active AQI band, verifying WCAG AA (`>= 4.5:1`) contrast across the final composite.
  3. **Volumetric Ambient 3D Layer (`VolumetricParticles3D.tsx`):** Instanced point buffer (`THREE.Points` with soft radial shader/canvas sprite texture, Z-depth layers, `sizeAttenuation: true`), rendering up to `20,000` points desktop / `4,000` mobile (`dpr={[1, 2]}`), wind-driven velocity & direction, PM2.5 density scaling, AQI-band tint, off-screen/hidden-tab pause, plus a compact corner telemetry legend + caption toggle (`Background: stock footage of ..., not live conditions`).
  4. **Grain Layer:** SVG `feTurbulence` fine grain `< 4%` opacity.
  5. **Content Layer:** Elevated solid/frosted cards (`--surface-base`, `--surface-raised`).

### Phase E: 14 Premium Features & Page-by-Page Upgrades
1. **Multi-location Family Board** (`/dashboard` + `/dashboard/locations` tab or dedicated section on Overview/Air Quality with Home, School, Office presets + commute exposure strip between saved locations).
2. **Compare Cities** (up to 4 cities side-by-side in Overview/Air Quality with unified pollutant + AQI standard).
3. **Best-Window Planner + `.ics` Calendar Export** (pin lowest-PM2.5 windows on Daily Planner / Exposure Advisor and download real `.ics` file).
4. **Provider Discrepancy View** (Air Quality page: compares Open-Meteo model vs physical station when available, explains spatial resolution & averaging gap).
5. **Real Notifications** (in-app SSE + Browser Notification Push opt-in button + email digest toggle persisted in preferences, strict cooldowns, fresh readings only).
6. **Shareable Clean-Air Card** (HTML Canvas PNG download / Print view of today's plan & readings with source/timestamp and zero PII).
7. **Printable HEPA Sizing Report** (Indoor Coach print/clean report dialog with room volume, target CADR, assumptions, EPA formula).
8. **Comprehensive Data Export** (CSV export extended across records, actions, commutes, and viewed location analytics).
9. **7-Day & 30-Day History Analytics** (Air Quality & Impact pages backed by real `GET /api/air-quality/analytics`).
10. **Assistant Upgrades** (Full-height 3-pane workspace, thread search box, citation source popovers, Web Speech API mic input clearly marked optional).
11. **Command Palette (`Cmd+K`)** (Navigation + actions: switch location, generate plan, toggle theme, cycle Background mode, open Assistant with prompt).
12. **Installable PWA + Offline Fallback** (`public/sw.js` + `ServiceWorkerRegister.tsx` + stale cached reading banner when offline).
13. **Keyboard Shortcuts Sheet** (`?` shortcut opens clean shortcut legend modal).
14. **Accessibility Toolbar** (Quick menu for Reduce Motion, High Contrast, Larger Text, Background Off persisted per user).

## 2. Verification & Risks
- Risk: Headless Wikimedia / Pexels video downloads may return rate limits (`429`) or missing clips for all 4 AQI bands; mitigate by checking multiple Wikimedia Commons & Mixkit direct streams, verifying licenses, transcoding with bundled `ffmpeg`, and clearly listing any manual fallback clips in the final report if an upstream CDN blocks automated download.
- Verification: `tsc`, `eslint`, `next build`, `pytest`, Playwright 6-width (`1440`, `1280`, `1024`, `768`, `390`, `360`) + Light/Dark contrast check, Lighthouse mobile with Background ON and OFF, 18-step E2E + new premium feature checks, security & secret scans, and `docs/redesign/pass3/after/` visual review.
