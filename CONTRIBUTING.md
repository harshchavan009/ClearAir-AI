# Contributing to ClearAir AI

Thank you for contributing to ClearAir AI. Follow the workflow and standards below before opening a pull request on `main`.

## Local Development Workflow

```bash
make setup             # Create backend venv, install frontend/E2E deps, sync MapLibre worker
make dev               # Run FastAPI (:8001) + Next.js (:3000) concurrently
```

## Verification Before Committing

Run all automated checks locally:

```bash
make test              # Backend pytest (17 specs) + i18n parity (12 catalogs) + frontend unit tests
make lint              # TypeScript typecheck + ESLint
make build             # Production Next.js Turbopack build
make check-submission  # Repo size (< 8 MiB), single branch (main), zero secrets/em-dashes
```

## Repository Conventions

- **Zero em dashes:** Never use Unicode em dashes in UI strings, locales, code comments, documentation, or commit messages.
- **Honest provenance:** Keep `modeled_forecast`, `station_measurement`, `community_sensor`, and `demo_fixture` strictly separated; never introduce demo fixtures into live paths.
- **Strict styling & accessibility:** No purple gradients, no pill-shaped buttons outside standard `6px` to `10px` radii, Lucide icons only (no emoji icons), and maintain WCAG 2.1 AA contrast (`4.5:1` minimum).
- **Internationalization:** Update all 12 JSON catalogs under `frontend/messages/` symmetrically and run `cd frontend && npm run check:i18n`.
- **Single-branch workflow:** Keep work cleanly on `main` using conventional commits (`feat:`, `fix:`, `docs:`, `test:`, `chore:`).
