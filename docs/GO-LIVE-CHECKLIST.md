# ClearAir AI Go-Live Checklist

This checklist cleanly separates **automated engineering** already completed in the repository from **manual production actions** required by the operator before public launch.

---

## 1. Automated in Codebase (Completed)

- Live Open-Meteo provider enabled by default for all public visitors and new user accounts (`demo_mode_enabled = false`, `theme = "light"`).
- Strict data separation and labeling (`Measured`, `Model estimate`, `User entered`, `Demo fixture`), with Demo Mode isolated behind explicit opt-in controls.
- Persistent PostgreSQL/SQLite schemas (`backend/migrations/001_initial_schema.sql`), Row Level Security across all user tables (`backend/migrations/002_rls_policies.sql`), PBKDF2 password hashing, HTTP-only JWT session cookies, SlowAPI rate limiting, CORS allowlist, security headers, input sanitization, and AI prompt-injection defenses.
- Multi-day `AirQualityObservation` database persistence (`GET /api/air-quality/analytics`) and scheduled background ingestion loop (`backend/app/services/scheduler.py`).
- Health endpoint (`GET /api/health`) and structured JSON server logging.
- Installable PWA manifest (`/manifest.webmanifest`), icon set (`/favicon.ico`, `/icon.svg`, `/apple-touch-icon.png`), offline service worker (`/sw.js`), Privacy Policy (`/privacy`), and Terms (`/terms`).

---

## 2. Manual Steps Required Before Public Launch

### Step 1: Provision Supabase PostgreSQL & Auth Project
1. Create a production project at `https://supabase.com`.
2. Run `backend/migrations/001_initial_schema.sql` followed by `backend/migrations/002_rls_policies.sql` in the Supabase SQL Editor.
3. Copy your PostgreSQL connection string (`DATABASE_URL`), `SUPABASE_URL`, `SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY` into your backend host environment variables.

### Step 2: Configure Secrets & Third-Party API Keys
1. Generate a 32-byte cryptographic session secret: `openssl rand -hex 32` and set `SECRET_KEY`.
2. Set `APP_ENV=production` and `DEBUG=false`.
3. Add environmental station keys for live physical station coverage:
   - `DATA_GOV_IN_API_KEY` (CPCB India stations via `https://data.gov.in`)
   - `OPENAQ_API_KEY` (`https://explore.openaq.org/register`)
   - `PURPLEAIR_API_KEY` (optional community sensors)
4. Optional OpenAI key (`OPENAI_API_KEY`) to enable richer LLM synthesis over the deterministic RAG outputs.
5. **Commercial License Check:** If operating commercially, purchase an Open-Meteo commercial plan and set `OPEN_METEO_COMMERCIAL_API_KEY`.

### Step 3: Email Delivery & Web Push Setup
1. Configure an email delivery service (Resend, Postmark, Amazon SES, or Supabase Auth SMTP) and populate `SMTP_HOST`, `SMTP_USER`, `SMTP_PASSWORD`, and `SMTP_FROM_EMAIL` so account verification and password reset emails deliver cleanly in `APP_ENV=production`.
2. (Optional) Generate VAPID keys (`npx web-push generate-vapid-keys`) and set `NEXT_PUBLIC_VAPID_PUBLIC_KEY` for background browser push notifications beyond in-tab SSE/Notification alerts.

### Step 4: Connect Custom Domain & Deploy
1. Deploy `frontend/` (e.g., Vercel or Docker Node runner) with `BACKEND_INTERNAL_URL=https://api.yourdomain.com` and `NEXT_PUBLIC_SITE_URL=https://yourdomain.com`.
2. Deploy `backend/` (`uvicorn app.main:app --host 0.0.0.0 --port 8000`) with `CORS_ALLOWED_ORIGINS=https://yourdomain.com` and `FRONTEND_URL=https://yourdomain.com`.
3. Add DNS records at your registrar (`A` / `CNAME` to your frontend host and `api` subdomain `CNAME` to backend host) and verify automatic TLS/HTTPS provisioning.
4. Confirm `GET https://api.yourdomain.com/api/health` returns `{"status": "ok"}`.
