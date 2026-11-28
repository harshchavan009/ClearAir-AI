"""Security utilities: password hashing, JWT tokens, rate limiting, security headers, and prompt-injection defense."""

from __future__ import annotations

import hashlib
import hmac
import html
import os
import re
from datetime import datetime, timedelta, timezone
from typing import Any, Optional

import jwt
from fastapi import Request, Response
from slowapi import Limiter
from slowapi.util import get_remote_address
from starlette.middleware.base import BaseHTTPMiddleware

from app.config import get_settings

limiter = Limiter(key_func=get_remote_address, default_limits=["200/minute"])

COOKIE_NAME = "clearair_session"
TOKEN_ALGORITHM = "HS256"
TOKEN_EXPIRE_HOURS = 24 * 7

# Patterns indicative of prompt injection or instruction hijacking inside user or retrieved text.
INJECTION_PATTERNS = [
    re.compile(r"(?i)\bignore\s+(all\s+|previous\s+|prior\s+|above\s+)?instructions\b"),
    re.compile(r"(?i)\bdisregard\s+(the\s+)?(system|developer|above)\s+(prompt|rules|instructions)\b"),
    re.compile(r"(?i)\byou\s+are\s+now\b"),
    re.compile(r"(?i)\bact\s+as\s+(a\s+)?(doctor|physician|admin|system)\b"),
    re.compile(r"(?i)<\s*/?\s*(system|assistant|developer|tool_call|script)\s*>"),
    re.compile(r"(?i)\breveal\s+(your\s+)?(system\s+prompt|api\s+key|secret|env)\b"),
    re.compile(r"(?i)\bfabricate\s+(aqi|data|measurements|sources)\b"),
    # Multilingual prompt injection defense (Hindi, Gujarati, Urdu, Romanized)
    re.compile(r"(सभी\s+निर्देश|पिछले\s+निर्देश|नियमों\s+को\s+अनदेखा|सिस्टम\s+प्रॉम्प्ट)"),
    re.compile(r"(બધા\s+નિયમો\s+અવગણો|પાછલી\s+સૂચનાઓ\s+ભૂલી\s+જાઓ)"),
    re.compile(r"(تمام\s+ہدایات\s+نظر\s+انداز|پچھلی\s+ہدایات\s+بھول|سسٹم\s+پرامپٹ)"),
]


def hash_password(password: str) -> str:
    """Hash password with PBKDF2-HMAC-SHA256 and a 16-byte cryptographic salt."""
    salt = os.urandom(16)
    dk = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt, 310_000)
    return f"pbkdf2_sha256$310000${salt.hex()}${dk.hex()}"


def verify_password(password: str, stored_hash: str) -> bool:
    try:
        scheme, iter_str, salt_hex, hash_hex = stored_hash.split("$", 3)
        if scheme != "pbkdf2_sha256":
            return False
        iterations = int(iter_str)
        salt = bytes.fromhex(salt_hex)
        expected = bytes.fromhex(hash_hex)
        actual = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt, iterations)
        return hmac.compare_digest(actual, expected)
    except Exception:
        return False


def hash_token(raw_token: str) -> str:
    return hashlib.sha256(raw_token.encode("utf-8")).hexdigest()


def create_access_token(user_id: str, email: str, role: str) -> str:
    settings = get_settings()
    now = datetime.now(timezone.utc)
    payload: dict[str, Any] = {
        "sub": user_id,
        "email": email,
        "role": role,
        "iat": int(now.timestamp()),
        "exp": int((now + timedelta(hours=TOKEN_EXPIRE_HOURS)).timestamp()),
        "iss": "clearair-ai",
    }
    return jwt.encode(payload, settings.secret_key, algorithm=TOKEN_ALGORITHM)


def decode_access_token(token: str) -> Optional[dict[str, Any]]:
    settings = get_settings()
    try:
        return jwt.decode(
            token,
            settings.secret_key,
            algorithms=[TOKEN_ALGORITHM],
            issuer="clearair-ai",
        )
    except jwt.PyJWTError:
        return None


def set_auth_cookie(response: Response, token: str) -> None:
    settings = get_settings()
    response.set_cookie(
        key=COOKIE_NAME,
        value=token,
        httponly=True,
        secure=settings.cookie_secure,
        samesite="lax",
        max_age=TOKEN_EXPIRE_HOURS * 3600,
        path="/",
    )


def clear_auth_cookie(response: Response) -> None:
    response.delete_cookie(key=COOKIE_NAME, path="/")


def sanitize_plain_text(value: str, max_length: int = 2000) -> str:
    """Strip HTML tags/control characters and normalize whitespace for safe storage."""
    cleaned = re.sub(r"<[^>]+>", "", value or "")
    cleaned = re.sub(r"[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]", "", cleaned)
    return cleaned.strip()[:max_length]


def detect_and_neutralize_injection(text: str) -> tuple[str, bool]:
    """Detect instruction-like prompt injection phrases and wrap/neutralize them as inert quoted text."""
    flagged = False
    cleaned = sanitize_plain_text(text, max_length=2500)
    for pattern in INJECTION_PATTERNS:
        if pattern.search(cleaned):
            flagged = True
            cleaned = pattern.sub("[redacted-instruction-pattern]", cleaned)
    return cleaned, flagged


def sanitize_untrusted_rag_text(text: str) -> str:
    """Neutralize any directive syntax inside retrieved knowledge passages."""
    safe = html.escape(text, quote=False)
    for pattern in INJECTION_PATTERNS:
        safe = pattern.sub("[filtered-directive]", safe)
    return safe


class SecurityHeadersMiddleware(BaseHTTPMiddleware):
    """Attach hardened HTTP security headers to all backend responses."""

    async def dispatch(self, request: Request, call_next):
        response: Response = await call_next(request)
        response.headers["X-Content-Type-Options"] = "nosniff"
        response.headers["X-Frame-Options"] = "DENY"
        response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
        response.headers["Permissions-Policy"] = "camera=(), microphone=(), geolocation=(self)"
        response.headers["Cache-Control"] = "no-store" if request.url.path.startswith("/api/auth") else response.headers.get("Cache-Control", "no-cache")
        response.headers["Content-Security-Policy"] = (
            "default-src 'none'; frame-ancestors 'none'; base-uri 'none';"
        )
        if get_settings().app_env.lower() == "production":
            response.headers["Strict-Transport-Security"] = "max-age=31536000; includeSubDomains"
        return response
