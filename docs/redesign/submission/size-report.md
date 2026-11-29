# Repository Size Audit Report (Section 3.1)

Measured before cleanup on `2026-11-29` against local `HEAD` (`54580f1`) and GitHub remote `https://github.com/harshchavan009/ClearAir-AI.git`.

## 1. Summary Metrics

| Metric | Current Before | Target Budget |
|---|---:|---:|
| GitHub API `size` field | `147,144 KB` (~143.7 MiB) | `<= 8,192 KB` (hard limit `< 10,240 KB`) |
| `git count-objects -vH` loose `size` | `102.93 MiB` (`391` objects) | `0 bytes` after `git gc` |
| `git count-objects -vH` `size-pack` | `143.72 MiB` (`681` objects) | `<= 8.00 MiB` (projected ~`3.31 MiB`) |
| Working tree (excluding `.git`, `.venv`, `node_modules`, `.next`, `__pycache__`) | `213.38 MB` (`223,747,818` bytes) | `< 8.00 MB` |
| Tracked files (`git ls-files`) | `783` files (`208.50 MB`) | `< 450` files |
| Visibility (`private` / `visibility`) | `false` / `public` | `public` |
| Local branches | `main` | `main` only |
| Remote branches | `main` | `main` only |
| Git tags | None | None |
| History commits | `3` (`5634839`, `c9f37ad`, `54580f1`) | Preserved across rewrite |
| History secret regex scan | `0` hits | `0` hits |

## 2. Size Breakdown by Directory (Tracked Files)

| Directory / Group | Files | Uncompressed Size | Notes |
|---|---:|---:|---|
| `docs/redesign/pass4` | 104 | `43.96 MB` | Intermediate audit PNGs + JSON |
| `docs/redesign/pass5` | 90 | `42.10 MB` | Pass 5 audit PNGs + JSON |
| `docs/i18n/screens` | 110 | `40.00 MB` | Multi-locale PNG captures |
| `docs/redesign/pass3` | 104 | `33.99 MB` | Earlier pass PNGs |
| `docs/redesign/after` | 52 | `15.68 MB` | Pass 2/3 PNGs + `963.9 KB` `lighthouse-mobile.json` |
| `frontend/public/media` | 38 | `14.15 MB` | `.mp4`/`.webm` video loops (~`11.8 MB`) + still images |
| `docs/screenshots/reference` | 22 | `6.85 MB` | Reference screenshots |
| `docs/screenshots/app` | 12 | `4.58 MB` | App screenshots |
| `docs/redesign/before` | 47 | `4.49 MB` | Initial pass PNGs |
| `frontend/public/maplibre-gl-worker.mjs` | 1 | `0.53 MB` | Copyable at install/build from `node_modules` |
| Source code, 12 i18n catalogs, migrations, tests, configs | ~203 | ~`2.17 MB` | Core product deliverable |

## 3. Top 30 Largest Tracked Files (Working Tree)

1. `frontend/public/media/bg-moderate.webm` (`3521.0 KB`)
2. `frontend/public/media/bg-moderate.mp4` (`1777.0 KB`)
3. `frontend/public/media/city-fog-loop.mp4` (`1369.5 KB`)
4. `docs/screenshots/reference/plumelabs-desktop.png` (`1273.6 KB`)
5. `docs/redesign/pass3/after/home-1440.png` (`1136.5 KB`)
6. `docs/redesign/pass5/before/light-home-1440.png` (`1104.4 KB`)
7. `docs/redesign/pass5/after/dark-home-1440.png` (`1092.4 KB`)
8. `docs/redesign/pass5/before/dark-home-1440.png` (`1089.3 KB`)
9. `frontend/public/media/bg-good.webm` (`1074.3 KB`)
10. `docs/redesign/pass5/after/light-home-1440.png` (`1044.0 KB`)
11. `docs/redesign/pass4/after/en/home-1440.png` (`1042.6 KB`)
12. `frontend/public/media/bg-good.mp4` (`1042.2 KB`)
13. `docs/i18n/screens/en/home-1440.png` (`1041.4 KB`)
14. `docs/screenshots/reference/purpleair-desktop.png` (`1040.0 KB`)
15. `docs/screenshots/reference/purpleair-desktop-mid.png` (`1040.0 KB`)
16. `docs/i18n/screens/xx/home-1440.png` (`1028.1 KB`)
17. `docs/screenshots/app/landing-1440.png` (`986.9 KB`)
18. `frontend/public/media/bg-severe.webm` (`977.8 KB`)
19. `docs/redesign/after/lighthouse-mobile.json` (`963.9 KB`)
20. `docs/redesign/pass4/after/ur/home-1440.png` (`895.3 KB`)
21. `docs/redesign/pass4/after/hi/home-1440.png` (`889.8 KB`)
22. `docs/redesign/pass4/before/en/home-1440.png` (`855.7 KB`)
23. `docs/redesign/pass4/before/hi/home-1440.png` (`855.3 KB`)
24. `docs/i18n/screens/gu/home-1440.png` (`842.0 KB`)
25. `docs/i18n/screens/hi/home-1440.png` (`832.5 KB`)
26. `docs/i18n/screens/ur/home-1440.png` (`829.8 KB`)
27. `docs/redesign/pass5/before/dark-dash-assistant-1440.png` (`809.7 KB`)
28. `docs/redesign/pass5/before/dark-dash-community-1440.png` (`809.6 KB`)
29. `docs/redesign/pass5/before/dark-dash-sustainable-1440.png` (`809.6 KB`)
30. `docs/redesign/pass5/before/dark-dash-exposure-1440.png` (`809.6 KB`)

## 4. Top 30 Largest Blobs in Git History

1. `3,605,546` B `frontend/public/media/bg-moderate.webm`
2. `1,819,604` B `frontend/public/media/bg-moderate.mp4`
3. `1,402,328` B `frontend/public/media/city-fog-loop.mp4`
4. `1,304,121` B `docs/screenshots/reference/plumelabs-desktop.png`
5. `1,168,555` B `docs/i18n/screens/xx/home-1440.png`
6. `1,163,795` B `docs/redesign/pass3/after/home-1440.png`
7. `1,132,277` B `docs/redesign/pass4/after/en/home-1440.png`
8. `1,131,089` B `docs/i18n/screens/en/home-1440.png`
9. `1,130,955` B `docs/redesign/pass5/before/light-home-1440.png`
10. `1,130,896` B `docs/screenshots/app/landing-1440.png`
11. `1,118,646` B `docs/redesign/pass5/after/dark-home-1440.png`
12. `1,115,454` B `docs/redesign/pass5/before/dark-home-1440.png`
13. `1,100,036` B `frontend/public/media/bg-good.webm`
14. `1,069,053` B `docs/redesign/pass5/after/light-home-1440.png`
15. `1,067,619` B `docs/redesign/pass4/after/en/home-1440.png`
16. `1,067,200` B `frontend/public/media/bg-good.mp4`
17. `1,066,416` B `docs/i18n/screens/en/home-1440.png`
18. `1,064,932` B `docs/screenshots/reference/purpleair-desktop-mid.png`
19. `1,052,748` B `docs/i18n/screens/xx/home-1440.png`
20. `1,018,736` B `docs/i18n/screens/gu/home-1440.png`
21. `1,014,915` B `docs/redesign/pass4/after/ur/home-1440.png`
22. `1,013,325` B `docs/i18n/screens/ur/home-1440.png`
23. `1,010,564` B `docs/screenshots/app/landing-1440.png`
24. `1,007,446` B `docs/redesign/pass4/after/hi/home-1440.png`
25. `1,001,302` B `frontend/public/media/bg-severe.webm`
26. `987,070` B `docs/redesign/after/lighthouse-mobile.json`
27. `948,343` B `docs/i18n/screens/xx/login-1440.png`
28. `916,811` B `docs/redesign/pass4/after/ur/home-1440.png`
29. `911,189` B `docs/redesign/pass4/after/hi/home-1440.png`
30. `876,194` B `docs/redesign/pass4/before/en/home-1440.png`

## 5. Isolated Dry-Run Projections (`/tmp/clearair-filter-dryrun`)

| Scenario | Objects in Pack | `size-pack` | Meets `< 8 MB` Target |
|---|---:|---:|:---:|
| Baseline current repo | `681` (+ `391` loose) | `143.72 MiB` | No |
| `git-filter-repo --strip-blobs-bigger-than 300K` alone | `731` | `43.92 MiB` | No (hundreds of 150 to 299 KB PNGs remain) |
| Also strip screenshot dirs, `lighthouse-mobile.json`, `.mp4`/`.webm` loops, and copyable worker | `424` | **`3.31 MiB`** | **Yes** |

Notice: After confirmation, a full bundle backup (`git bundle create ../clearair-backup.bundle --all`) will be created before running `git-filter-repo` and `git push --force-with-lease origin main`, and oversized photo stills (`> 100 KB`) will also be recompressed in place alongside `scripts/fetch-media.sh`.
