# Performance & Resource Efficiency

## Key Efficiency Decisions

- **Repository Footprint:** Trimmed packed git size from `143.72 MiB` down to `< 5 MiB` by compressing all photo stills under `100 KB`, moving optional ambient video loops to `scripts/fetch-media.sh`, and copying the MapLibre CSP worker via `postinstall` (`frontend/scripts/copy_maplibre_worker.mjs`).
- **Provider Caching & Deduplication:** `backend/app/providers/aggregator.py` maintains a 300-second rounded-coordinate TTL cache for meteorological/AQI bundles and a 60-second probe cache for `/api/air-quality/provider-status`.
- **Race Protection & Payload Compression:** `frontend/components/providers.tsx` guards location switches with `AbortController` (`envAbortRef`) and monotonic sequence checks (`envSeqRef`) to cancel stale requests cleanly. `backend/app/main.py` enables `GZipMiddleware(minimum_size=800)` for API responses.
- **Single-Timer Polling & Hidden-Tab Pause:** Dashboard refreshes on a single coordinated timer without polling storms, pauses Three.js and WebGL canvas loops via `document.visibilityState === "hidden"` and `IntersectionObserver`, and skips authenticated background fetches in Guest Mode so browser consoles remain clean.

## Latest Measured Timings & Bundle Breakdown

- **Next.js Production Bundle (`.next/static/chunks`):** `3859.1 KB` across `55` code-split JavaScript chunks (largest async WebGL/chart chunk: `1080.7 KB`, deferred until 3D/chart view mount).
- **FastAPI Backend Latencies (`http://127.0.0.1:8001`):**
  - `GET /api/health`: `1.27 ms`
  - `GET /api/air-quality/current` (warm 300s cache): `1.64 ms`
  - `GET /api/air-quality/provider-status` (warm 60s probe cache): `1.92 ms`
- **Measured Mobile Web Vitals (Playwright `390x844`, production `next start`, `docs/redesign/pass4/qa_results.json`):**
  - `en` (Background ON / OFF): FCP `52 ms` / `52 ms`, DOM Interactive `40 ms` / `41 ms`, `loadEvent` `71 ms` / `73 ms`, CLS `0`.
  - `hi` (Background ON / OFF): FCP `100 ms` / `100 ms`, DOM Interactive `76 ms` / `75 ms`, `loadEvent` `108 ms` / `134 ms`, CLS `0`.
  - `ur` RTL (Background ON / OFF): FCP `52 ms` / `56 ms`, DOM Interactive `40 ms` / `40 ms`, `loadEvent` `80 ms` / `85 ms`, CLS `0`.
