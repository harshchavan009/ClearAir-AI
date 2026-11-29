# ClearAir AI Deployment & Custom Domain Guide

## 1. Architecture Components for Production

1. **Database & Auth:** Supabase (PostgreSQL 15+ with `pgvector` and Row Level Security).
2. **Backend API:** Render Web Service (or Fly.io / Railway) running Python FastAPI (`uvicorn app.main:app`).
3. **Frontend Web App:** Vercel running Next.js App Router (`frontend/`).

---

## 2. Step-by-Step Deployment

### Step A: Provision Supabase PostgreSQL + pgvector
1. Create a new Supabase project.
2. Open the Supabase SQL Editor and execute the versioned migrations in order:
   - `backend/migrations/001_initial_schema.sql`
   - `backend/migrations/002_rls_policies.sql`
   - `backend/migrations/003_seed_reference_data.sql`
   - `backend/migrations/004_purge_demo_from_live.sql`
3. Copy the PostgreSQL connection string (`DATABASE_URL`), `SUPABASE_URL`, `SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY` (keep service role server-side only).

### Step B: Deploy FastAPI Backend (Render)
1. Connect this repository in Render (`Root Directory: backend`).
2. **Build Command:** `pip install -r requirements.txt`
3. **Start Command:** `uvicorn app.main:app --host 0.0.0.0 --port $PORT`
4. Configure Environment Secrets in Render:
   - `APP_ENV=production`
   - `DEBUG=false`
   - `SECRET_KEY` (generate via `openssl rand -hex 32`)
   - `DATABASE_URL` (Supabase Postgres connection URI)
   - `CORS_ALLOWED_ORIGINS=https://your-custom-domain.com,https://www.your-custom-domain.com`
   - `FRONTEND_URL=https://your-custom-domain.com`
   - Optional data/LLM keys: `OPENAQ_API_KEY`, `DATA_GOV_IN_API_KEY`, `FIRMS_MAP_KEY`, `PURPLEAIR_API_KEY`, `WAQI_API_TOKEN`, `OPENAI_API_KEY`, `OPEN_METEO_COMMERCIAL_API_KEY` (required if commercial deployment).

### Local One-Command Container Run
```bash
docker compose up --build
```
Exposes Next.js frontend on `http://localhost:3000` and FastAPI backend on `http://localhost:8001` as non-root users (`nextjs` and `appuser`).

### Post-Deploy Smoke-Test Checklist
1. `GET /api/health` returns `200 OK`.
2. `GET /api/air-quality/provider-status` reports Open-Meteo `operational` and optional providers cleanly configured or awaiting keys.
3. Visit `/en`, `/en/dashboard`, `/air/new-delhi`, `/status`, and `/ur` (RTL) with zero console errors or `5xx` responses.

### Step C: Deploy Next.js Frontend (Vercel)
1. Import this repository in Vercel (`Root Directory: frontend`).
2. Set environment variables in Vercel:
   - `NEXT_PUBLIC_API_BASE_URL=https://api.your-custom-domain.com`
   - `NEXT_PUBLIC_SITE_URL=https://your-custom-domain.com`
3. Deploy and verify `/robots.txt`, `/sitemap.xml`, `/privacy`, `/terms`, and `/manifest.webmanifest`.

---

## 3. Custom Domain & DNS Configuration (Manual User Step)

To connect your own custom domain (for example `clearair.example.com`):

1. **Vercel Frontend Domain:**
   - In Vercel Project Settings -> Domains, add `your-custom-domain.com` and `www.your-custom-domain.com`.
   - At your DNS registrar (Cloudflare, Namecheap, Route53, etc.), add:
     - `A` record `@` -> `76.76.21.21` (Vercel Anycast IP)
     - `CNAME` record `www` -> `cname.vercel-dns.com`
2. **Render Backend API Subdomain:**
   - In Render Service Settings -> Custom Domains, add `api.your-custom-domain.com`.
   - At your DNS registrar, add:
     - `CNAME` record `api` -> `<your-render-service>.onrender.com`
3. **Verify TLS & CORS:**
   - Confirm SSL certificates are issued automatically for both domains.
   - Update `CORS_ALLOWED_ORIGINS` on Render to include your final `https://` frontend origin.
