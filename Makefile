.PHONY: setup dev test lint build check-submission clean

PYTHON ?= python3

setup:
	cd backend && $(PYTHON) -m venv .venv && .venv/bin/pip install -r requirements.txt
	cd frontend && npm ci
	cd tests/e2e && npm ci

dev:
	@echo "Starting FastAPI backend (:8001) and Next.js frontend (:3000)..."
	(cd backend && .venv/bin/uvicorn app.main:app --host 127.0.0.1 --port 8001) & \
	(cd frontend && BACKEND_INTERNAL_URL=http://127.0.0.1:8001 npm run dev) & \
	wait

test:
	cd backend && .venv/bin/python -m pytest -v
	cd frontend && npm run check:i18n && npm test

lint:
	cd frontend && npx tsc --noEmit && npm run lint

build:
	cd frontend && npm run build

check-submission:
	bash scripts/check-submission.sh

clean:
	rm -rf backend/__pycache__ backend/.pytest_cache frontend/.next frontend/tsconfig.tsbuildinfo
