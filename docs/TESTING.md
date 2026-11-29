# Testing & Quality Assurance

## Commands

```bash
# Backend unit and integration tests (Python 3.12+)
cd backend && .venv/bin/python -m pytest -v

# Frontend TypeScript check, ESLint, i18n parity, and production build
cd frontend && npm run check:i18n && npx tsc --noEmit && npm run lint && npm run build

# End-to-end journey & WCAG contrast verification (against running servers)
node tests/e2e/e2e_full_journey.mjs
node tests/e2e/qa_multilang.mjs
```

## Current Measured Coverage

- **Backend (`pytest`):** `16 passed in 3.24s` covering:
  - `test_aqi_engine.py`: CPCB NAQI moderate/severe worked examples, completeness refusal (< 3 pollutants), US EPA 2024 breakpoints & truncation, US EPA 12h NowCast & insufficient history fallback, WHO 2021 exceedances, CPCB 24h vs 1h window distinction.
  - `test_providers_and_normalization.py`: PurpleAir Barkjohn (2021) humidity correction and demo fixture isolation.
  - `test_live_open_meteo.py`: Live Open-Meteo Copernicus CAMS fetch & provenance fields.
  - `test_recommendations_and_indoor.py`: EPA CADR sizing (`130` & `195 CFM`), DESNZ commute vs exposure separation, exhaustive exposure verdict vs matrix agreement across all CPCB/US EPA bands & activities, verified `media-manifest.json` metadata integrity.
  - `test_security_and_auth.py`: Register/login/profile/account-deletion isolation and non-demo notification isolation.
  - `test_ai_safety_and_api.py`: End-to-end API flow & English/multilingual prompt-injection refusal.
- **Internationalization (`check:i18n`):** `12/12` catalogs (`en`, `hi`, `gu`, `mr`, `bn`, `ta`, `te`, `kn`, `ml`, `pa`, `ur`, `xx`) verified with `693` keys each and `0` mismatches.
- **CI Workflow:** [.github/workflows/ci.yml](.github/workflows/ci.yml).
