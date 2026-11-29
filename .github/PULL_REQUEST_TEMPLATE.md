## Summary

<!-- Describe what changed and why. Keep changes tightly scoped. -->

## Type of Change

- [ ] Bug fix (`fix:`)
- [ ] Feature (`feat:`)
- [ ] Documentation (`docs:`)
- [ ] Tests / CI (`test:` / `chore:`)

## Pre-Merge Verification

- [ ] `make test` passes (`pytest -v`, `npm run check:i18n`, `npm test`)
- [ ] `make lint` passes (`tsc --noEmit`, `eslint` with 0 errors)
- [ ] `make build` passes (`next build`)
- [ ] `make check-submission` reports `FAIL=0` and packed repo remains under `8 MiB`
- [ ] Verified Light & Dark mode readability with zero em dashes or leaked secrets
