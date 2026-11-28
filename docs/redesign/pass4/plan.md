# ClearAir AI Pass 4 Implementation Plan

Target Architecture: Clear Sky & Ivory/Ember Token System, Full 11-Locale i18n (`next-intl` + ICU + Keyed Backend Payloads + Font Subsetting + RTL), and Premium Instrument/Overview/Topbar/Media Polish.

## Step 1: Carry-Over Fixes (`Section 2.4`)
- Purge/migrate any stale seeded rows in startup initializer if demo default leaked `"system"`. Ensure `demo-session` provisions `theme="light"`.
- Ensure unauthenticated `/` and fresh signups always use `theme="light"` and `demo_mode_enabled=False` (live Open-Meteo primary) unless user explicitly picks Demo or Dark/System, plus add explicit 1-click Retry banner action when live fetch fails.

## Step 2: Color Token Architecture & Logos (`Section 3`)
- Rewrite `frontend/app/globals.css` with clean semantic CSS variables (`--bg-page`, `--bg-surface`, `--bg-raised`, `--bg-overlay`, `--bg-subtle`, `--border`, `--border-strong`, `--text-primary`, `--text-secondary`, `--accent`, `--accent-hover`, `--accent-soft`, `--on-accent`, `--warning`, `--alert`, `--focus-ring`, plus official `--aqi-good` green reserved strictly for AQI Good/Satisfactory and `--chart-*` colorblind-safe tokens).
- Support both default Clear Sky palette and `[data-palette="ember"]` (**Ivory & Ember**).
- Redesign `BrandLogo.tsx`, `frontend/app/icon.svg`, generate updated `/favicon.ico` and `/apple-touch-icon.png` (blue Clear Sky + crisp architectural wind arcs, zero green!), update `manifest.ts` (`#1F5F8B`, `#F6F4EF`), and add Open Graph image generation cleanly.
- Build dev-only `/dev/palette` showcasing Clear Sky and Ivory & Ember side by side in Light & Dark modes.

## Step 3: Complete 11-Locale i18n + RTL + Fonts (`Section 4`)
- Ship all 11 locales cleanly: `en, hi, gu, mr, bn, ta, te, kn, ml, pa, ur` (`dir="rtl"` for `ur`), plus `/xx` pseudo-localization route!
- Configure `next-intl` cleanly (preserving existing routes seamlessly while ALSO serving locale-prefixed `/[locale]/*` routes via Next.js middleware/routing + `hreflang` + dynamic `<html lang dir>`!). Let's verify how to keep existing E2E routes (`/`, `/login`, `/dashboard`, etc.) working seamlessly with `localePrefix: "as-needed"` or transparent detection AND supporting `/en/...`, `/hi/...`, `/gu/...`, `/ur/...`, `/xx/...` so both bookmarkable clean URLs AND `/en`, `/hi`, `/gu`, `/ur` work 100%!
- Wait: with `next-intl` `localePrefix: 'as-needed'` OR custom locale middleware supporting `/en`, `/hi`, `/gu`, `/mr`, `/bn`, `/ta`, `/te`, `/kn`, `/ml`, `/pa`, `/ur`, `/xx` + cookie `NEXT_LOCALE`: every explicit prefix (`/hi/dashboard`, `/ur/login`, `/en`) sets exact locale and SSRs `<html lang dir>`, AND unprefixed `/dashboard` honors cookie/Accept-Language banner cleanly! Even better: let's inspect exact Next.js 16 + `next-intl` compatibility (`next-intl` v3/v4) cleanly!
- Extract ALL UI strings into `frontend/messages/<locale>.json` (English source of truth + all 10 Indic/Urdu translations), add CI completeness & variable check script (`scripts/check_i18n.mjs`), add ESLint check preventing hardcoded JSX text strings (`eslint-plugin-i18next` or clean custom AST rule / `react/jsx-no-literals` configured in `eslint.config.mjs`!).
- Load Noto Sans scripts (`Noto Sans Devanagari`, `Noto Sans Gujarati`, `Noto Sans Bengali`, `Noto Sans Tamil`, `Noto Sans Telugu`, `Noto Sans Kannada`, `Noto Sans Malayalam`, `Noto Sans Gurmukhi`, `Noto Naskh Arabic`) via `next/font/google` dynamically per active script with `display: "swap"` and line-height tuning.
- Fix unit formatting helper (`µg/m³`, `mg/m³`, `CO₂e`, `PM₂.₅`, `NO₂`, `O₃`, `SO₂`), Latin numerals default + optional local digits toggle, localized dates (`Intl.DateTimeFormat`) + `Accept-Language` first-visit banner + `docs/i18n/STATUS.md` & `docs/i18n/REVIEW-NEEDED.md`.

## Step 4: Keyed Backend Content (`Section 4.4`)
- Upgrade `recommendations.py`, `indoor_coach.py`, `emissions.py`, `alerts.py`, and `assistant.py` so structured items emit translation `message_key` + `params` (`morning` -> key, cost tier -> key, verdict -> key, checklist -> key) alongside readable fallback fields, and `assistant.py` accepts `locale`, formats output in target language, and runs prompt-injection safety checks cleanly across English, Hindi, Gujarati, and Urdu inputs! Add pytest coverage for non-English injections and multi-locale determinism!

## Step 5: Premium Polish & Features (`Section 5`)
- Consolidate Dashboard top bar into ONE crisp **Display menu** popover (`Theme`, `Background`, `Language` searchable picker, `Accessibility`, `Data Mode`) keeping only `Location`, `Command Palette`, `Notifications`, and `Profile` visible cleanly.
- Reorder `/dashboard`: Title + compact location/compare bar at top -> **Segmented AQI Gauge + Weather tiles + Compact status chip** immediately above the fold -> Slim 1-line dismissible onboarding bar underneath!
- Redesign `RadialAqiInstrument.tsx` as a crisp segmented 6-band arc (`CPCB` / `US EPA`) with animated settling marker, large Geist tabular center value, category icon, band tooltip, and zero repeated `"Demo fixture"` badges.
- Upgrade `BandShadedTrendChart.tsx` with Clear Sky data palette (`PM2.5` blue `#1F5F8B`, `PM10` amber `#B7791F`, etc.), dashed/dotted styles, band shading, crosshair tooltip, and inside-plot non-colliding Peak/Best annotations.
- Fix `WebGLSceneWrapper.tsx` (instant intentional 2D fallback + immediate non-stalled 3D hydration so `/learn` and `/indoor-air` never blank white!), upgrade `InversionLayer3D` & `RoomVolume3D`, and enrich hero volumetric particles.
- Replace purifier (`indoor-living`, crop `"Levoit"` logo out cleanly or replace with logo-free CC0 purifier photo) and `"tree-lined-street"` (logo/sign-free greenway/park corridor photo), updating `docs/credits.md`.
- Ship extra working premium features (`Section 5.9`): `/methodology`, `/status` (live provider probe latency/health), pinned/drag-reorder saved views on Overview, Command Palette live AQI preview before switching, Bell Notification Center group/mark-all-read, Print stylesheets for Daily Plan & HEPA Report, Toast + Undo bar, matching Skeleton loaders.

## Step 6: Automated QA, Lighthouse & Report (`Section 4.7, 6, 7, 8`)
- Run Playwright multi-locale QA across `en`, `hi`, `ur`, `gu` + pseudo `xx` checking `lang`, `dir`, zero overflow, and untranslated leaks (`docs/i18n/screens/<locale>/`).
- Measure desktop/mobile Lighthouse targets cleanly, verify zero `green` accent leaks, check dark & light WCAG AA contrast, run full `pytest`, `tsc`, `eslint`, `next build`, and `e2e_full_journey.mjs`, and deliver Section 8 final honest report.
