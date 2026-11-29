from datetime import datetime, timezone
from fastapi import APIRouter, Request
from app.config import get_settings
from app.providers.cpcb import is_cpcb_configured
from app.providers.firms import is_firms_configured
from app.providers.openaq import is_openaq_configured
from app.providers.purpleair import is_purpleair_configured

router = APIRouter(prefix="/api", tags=["health"])


@router.get("/health")
def health_check():
    settings = get_settings()
    return {
        "status": "ok",
        "service": "clearair-ai-api",
        "version": "1.0.0",
        "live_default": True,
        "environment": settings.app_env,
        "timestamp": datetime.now(timezone.utc).isoformat(),
        "database_backend": "postgresql" if settings.is_postgres else "sqlite_local",
        "providers": {
            "open_meteo": True,
            "openaq": is_openaq_configured(),
            "cpcb_datagovin": is_cpcb_configured(),
            "purpleair": is_purpleair_configured(),
            "nasa_firms": is_firms_configured(),
            "waqi": bool(settings.waqi_api_token.strip()),
            "openai_llm": bool(settings.openai_api_key.strip()),
        },
    }


@router.get("/openapi.json")
def get_openapi_schema(request: Request):
    return request.app.openapi()
