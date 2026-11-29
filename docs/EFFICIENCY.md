# Performance & Resource Efficiency

## Key Efficiency Decisions

- **Repository Footprint:** Trimmed packed git size from `143.72 MiB` down to `< 5 MiB` by compressing all photo stills under `100 KB`, moving optional ambient video loops to `scripts/fetch-media.sh`, and copying the MapLibre CSP worker via `postinstall` (`frontend/scripts/copy_maplibre_worker.mjs`).
- **Provider Caching & Deduplication:** `backend/app/providers/aggregator.py` maintains a 300-second rounded-coordinate TTL cache for meteorological/AQI bundles and a 60-second probe cache for `/api/air-quality/provider-status`.
- **Single-Timer Polling & Hidden-Tab Pause:** Dashboard refreshes on a single coordinated timer without polling storms, pauses Three.js and WebGL canvas loops via `document.visibilityState === "hidden"` and `IntersectionObserver`, and cancels stale client fetches cleanly.

## Measured Mobile Timings (Playwright `390x844`, production Next.js server)

From `docs/redesign/pass4/qa_results.json`:
- `en` (Background ON / OFF): FCP `52 ms` / `52 ms`, DOM Interactive `39 ms` / `41 ms`, CLS `0`.
- `hi` (Background ON / OFF): FCP `100 ms` / `96 ms`, DOM Interactive `77 ms` / `78 ms`, CLS `0`.
- `ur` RTL (Background ON / OFF): FCP `56 ms` / `52 ms`, DOM Interactive `42 ms` / `43 ms`, CLS `0`.
