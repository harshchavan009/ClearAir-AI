#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT_DIR"

ALLOW_DIRTY=0
if [ "${1:-}" = "--allow-dirty" ]; then
  ALLOW_DIRTY=1
fi

PASS=0
WARN=0
FAIL=0

ok() {
  PASS=$((PASS + 1))
  printf "[PASS] %s\n" "$1"
}

warn() {
  WARN=$((WARN + 1))
  printf "[WARN] %s\n" "$1"
}

fail() {
  FAIL=$((FAIL + 1))
  printf "[FAIL] %s\n" "$1"
}

echo "=== ClearAir AI Pre-Submission Scorecard ==="

# 1. Clean working tree and synced with remote
if [ "$ALLOW_DIRTY" -eq 0 ]; then
  if [ -z "$(git status --porcelain)" ]; then
    ok "Working tree is clean"
  else
    fail "Working tree has uncommitted changes"
  fi
  LOCAL_SHA="$(git rev-parse HEAD)"
  REMOTE_SHA="$(git rev-parse origin/main 2>/dev/null || echo '')"
  if [ "$LOCAL_SHA" = "$REMOTE_SHA" ] && [ -n "$LOCAL_SHA" ]; then
    ok "Local HEAD matches origin/main ($LOCAL_SHA)"
  else
    fail "Local HEAD ($LOCAL_SHA) differs from origin/main ($REMOTE_SHA)"
  fi
else
  warn "Skipped clean/pushed check (--allow-dirty)"
fi

# 2. Single branch check
BRANCH_COUNT="$(git ls-remote --heads origin 2>/dev/null | wc -l | tr -d ' ')"
if [ "$BRANCH_COUNT" = "1" ] && git show-ref --verify --quiet refs/remotes/origin/main; then
  ok "Single remote branch verified (main)"
else
  fail "Expected exactly 1 remote branch (main), found $BRANCH_COUNT"
fi

# 3. Repository size check (< 8 MiB packed target, < 10 MiB hard limit)
PACK_BYTES="$(python3 -c "
import subprocess
out = subprocess.check_output(['git', 'count-objects', '-v']).decode()
kv = dict(line.split(': ', 1) for line in out.strip().splitlines() if ': ' in line)
print(int(kv.get('size', 0)) * 1024 + int(kv.get('size-pack', 0)) * 1024)
")"
PACK_MIB="$(python3 -c "print(f'{$PACK_BYTES / (1024*1024):.2f}')")"
if [ "$PACK_BYTES" -le 8388608 ]; then
  ok "Local packed repository size is ${PACK_MIB} MiB (<= 8.00 MiB target)"
else
  fail "Local packed repository size is ${PACK_MIB} MiB (exceeds 8.00 MiB target)"
fi

GH_SIZE_KB="$(curl -fsSL https://api.github.com/repos/harshchavan009/ClearAir-AI 2>/dev/null | python3 -c "import sys,json; print(json.load(sys.stdin).get('size', -1))" 2>/dev/null || echo "-1")"
if [ "$GH_SIZE_KB" != "-1" ]; then
  if [ "$GH_SIZE_KB" -le 8192 ]; then
    ok "GitHub API size is ${GH_SIZE_KB} KB (<= 8192 KB)"
  else
    warn "GitHub API cached size reports ${GH_SIZE_KB} KB (pending async server pack GC; verify after GC)"
  fi
else
  warn "Could not query GitHub API size (offline or rate-limited)"
fi

# 4. README required sections & placeholder rules
for heading in "## Chosen Vertical" "## Approach and Logic" "## How the Solution Works" "## Assumptions and Limitations"; do
  if grep -q "^${heading}$" README.md; then
    ok "README contains '$heading'"
  else
    fail "README missing required heading '$heading'"
  fi
done

if grep -q "<pending unlisted YouTube or Google Drive link" README.md; then
  warn "README Demo Video line still needs the owner's unlisted YouTube or Drive link"
else
  ok "README Demo Video link is filled"
fi

# Reject any non-video placeholders or TBD/TODO markers in README
OTHER_PLACEHOLDERS="$(python3 -c "
import re
lines = open('README.md', encoding='utf-8').read().splitlines()
bad = []
for i, l in enumerate(lines, 1):
    if 'Demo Video:' in l:
        continue
    if re.search(r'<[A-Za-z][^>\n]{3,}>|TODO|FIXME|TBD', l):
        bad.append(f'{i}: {l}')
print('\n'.join(bad))
")"
if [ -z "$OTHER_PLACEHOLDERS" ]; then
  ok "README contains no extraneous placeholders"
else
  fail "README contains extraneous placeholders: $OTHER_PLACEHOLDERS"
fi

# 5. Tracked files over 500 KB check
LARGE_TRACKED="$(python3 -c "
import subprocess, os
out = []
for f in subprocess.check_output(['git', 'ls-files']).decode().splitlines():
    if os.path.exists(f) and os.path.getsize(f) > 512000:
        out.append(f'{f} ({os.path.getsize(f)//1024} KB)')
print('\n'.join(out))
")"
if [ -z "$LARGE_TRACKED" ]; then
  ok "No tracked files exceed 500 KB"
else
  fail "Tracked files over 500 KB: $LARGE_TRACKED"
fi

# 6. Secret & forbidden strings scan
SECRET_HITS="$(python3 -c "
import subprocess, re
pats = [
    re.compile(r'sk-[A-Za-z0-9]{20,}'),
    re.compile(r'AKIA[0-9A-Z]{16}'),
    re.compile(r'ghp_[A-Za-z0-9]{30,}'),
    re.compile(r'-----BEGIN [A-Z ]*PRIVATE KEY-----'),
    re.compile(r'AIza[0-9A-Za-z_-]{30,}'),
]
hits = []
for f in subprocess.check_output(['git', 'ls-files']).decode().splitlines():
    if f == 'scripts/check-submission.sh' or f.endswith(('.png','.webp','.avif','.ico')):
        continue
    try:
        txt = open(f, encoding='utf-8').read()
    except Exception:
        continue
    for p in pats:
        if p.search(txt):
            hits.append(f)
print('\n'.join(hits))
")"
if [ -z "$SECRET_HITS" ]; then
  ok "Zero leaked API keys or secrets detected in tracked files"
else
  fail "Potential secret detected in: $SECRET_HITS"
fi

SOURCE_HYGIENE_HITS="$(python3 -c "
import os, subprocess, re
hits = []
for f in subprocess.check_output(['git', 'ls-files']).decode().splitlines():
    if not (f.startswith('frontend/app/') or f.startswith('frontend/components/') or f.startswith('backend/app/')):
        continue
    if not os.path.isfile(f):
        continue
    if f.endswith('demo_fixtures.py') or not f.endswith(('.py', '.ts', '.tsx', '.js', '.mjs')):
        continue
    txt = open(f, encoding='utf-8', errors='ignore').read()
    if re.search(r'\b(TODO|FIXME)\b|lorem|\[DEMO\]', txt):
        hits.append(f)
    if (f.startswith('frontend/app/') or f.startswith('frontend/components/')) and 'console.log(' in txt:
        hits.append(f + ' (console.log)')
print('\n'.join(hits))
")"
if [ -z "$SOURCE_HYGIENE_HITS" ]; then
  ok "Zero TODO, FIXME, lorem, console.log, or [DEMO] markers in runtime source"
else
  fail "Source hygiene violations: $SOURCE_HYGIENE_HITS"
fi

# 7. Zero em dashes in README, docs, and runtime code
EM_DASH_HITS="$(git grep -l $'\xe2\x80\x94' -- README.md docs/ frontend/app/ frontend/components/ frontend/messages/ backend/app/ ':!docs/redesign/pass4/qa_results.json' 2>/dev/null || true)"
if [ -z "$EM_DASH_HITS" ]; then
  ok "Zero em dashes found across README, docs, and source"
else
  fail "Em dash found in: $EM_DASH_HITS"
fi

# 8. Lint, types, i18n, and backend tests
if (cd backend && .venv/bin/python -m pytest -q); then
  ok "Backend pytest suite passed"
else
  fail "Backend pytest suite failed"
fi

if (cd frontend && npm run check:i18n >/dev/null && npx tsc --noEmit && npm run lint >/dev/null); then
  ok "Frontend check:i18n, tsc --noEmit, and ESLint passed"
else
  fail "Frontend type check, i18n, or ESLint failed"
fi

echo "---------------------------------------------"
echo "Summary: PASS=$PASS | WARN=$WARN | FAIL=$FAIL"
echo "---------------------------------------------"
if [ "$FAIL" -gt 0 ]; then
  exit 1
fi
