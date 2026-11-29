# Security Policy & Threat Model

## Threat Model Summary

ClearAir AI handles atmospheric telemetry, household sensitivity profiles, authentication credentials, and AI assistant queries. Primary threat vectors mitigated:
1. Credential & session theft (mitigated via bcrypt password hashes, HTTP-only SameSite cookies, Bearer token verification, short-lived reset tokens).
2. Cross-tenant access / IDOR (every DB read/write scopes queries to `current_user.id`; tests verify cross-user HTTP 404 isolation).
3. Server-Side Request Forgery (external HTTP fetches only target fixed HTTPS allow-listed API hosts in `backend/app/providers/`).
4. Prompt injection & unsafe medical hallucinations (untrusted text is escaped/isolated in `backend/app/services/rag.py`; clinical diagnosis/dosing requests refuse safely).
5. Secret & demo-data leaks (no API keys in `frontend/` bundles; demo rows stripped from live sessions via `004_purge_demo_from_live.sql` and router query guards).

## Controls Verification

- Auth & isolation tests: `backend/tests/test_security_and_auth.py`
- AI prompt injection & safety tests: `backend/tests/test_ai_safety_and_api.py`
- Security HTTP response headers (`X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`): `frontend/next.config.ts` and `backend/app/main.py`
- Rate limiting (`SlowAPI`): applied across auth, search, contact, and assistant endpoints.

## Reporting a Vulnerability

Open an issue without posting exploit secrets or contact the project maintainer via the repository profile.
