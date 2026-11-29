# Testing & Quality Assurance

## Commands

```bash
# Backend unit and integration tests (Python 3.12+)
cd backend && .venv/bin/python -m pytest -v

# Frontend i18n parity, Node unit checks, TypeScript, ESLint, and production build
cd frontend && npm run check:i18n && npm test && npx tsc --noEmit && npm run lint && npm run build

# End-to-end journey, WCAG contrast, and Playwright axe-core verification (against running servers)
node tests/e2e/e2e_full_journey.mjs
node tests/e2e/qa_multilang.mjs
node tests/e2e/axe_audit.mjs
```

## Latest Measured Coverage

- **Backend (`pytest`):** `17 passed in 1.62s` covering:
  - `test_aqi_engine.py`: CPCB NAQI moderate/severe worked examples, completeness refusal (< 3 pollutants), US EPA 2024 breakpoints & truncation, US EPA 12h NowCast & insufficient history fallback, WHO 2021 exceedances, CPCB 24h vs 1h window distinction.
  - `test_providers_and_normalization.py`: PurpleAir Barkjohn (2021) humidity correction and demo fixture isolation.
  - `test_live_open_meteo.py`: Hermetic Open-Meteo API payload parsing & provenance fields (`RUN_LIVE_NETWORK_TESTS=1` exercises live endpoints).
  - `test_recommendations_and_indoor.py`: EPA CADR sizing (`130` & `195 CFM`), DESNZ commute vs exposure separation, exhaustive exposure verdict vs matrix agreement across all CPCB/US EPA bands & activities, verified `media-manifest.json` metadata integrity.
  - `test_security_and_auth.py`: Register/login/profile/account-deletion isolation, non-demo notification isolation, and Postgres `postgresql+psycopg://` URL normalization.
  - `test_ai_safety_and_api.py`: End-to-end API flow, idempotent saves, guest medical-dosing refusal, and English/multilingual prompt-injection refusals.
- **Internationalization (`check:i18n`):** `12/12` catalogs (`en`, `hi`, `gu`, `mr`, `bn`, `ta`, `te`, `kn`, `ml`, `pa`, `ur`, `xx`) verified with `704` keys each and `0` mismatches.
- **Frontend Unit Tests (`npm test`):** `3/3` checks pass verifying i18n em-dash absence across 12 catalogs, verified `media-manifest.json` image assets on disk (`<= 180 KB`), and zero em dashes or disallowed purple gradient literals in `app/`, `components/`, and `lib/`.
- **Playwright Browser Verification:**
  - `e2e_full_journey.mjs`: **18/18** interactive user journey & persistence steps pass (`Page errors: []`, `Server 5xx errors: []`).
  - `axe_audit.mjs`: **16** Light + Dark routes audited with `@axe-core/playwright` WCAG 2.1 AA rules: **0 violations**, **0 console errors**, **0 HTTP errors**, **0 page errors**, skip links verified on every dashboard route.
  - `npm audit --omit=dev` (frontend production dependencies): `0 vulnerabilities`.
- **CI Workflow:** [.github/workflows/ci.yml](../.github/workflows/ci.yml).
