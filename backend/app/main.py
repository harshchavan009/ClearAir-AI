from __future__ import annotations

import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from slowapi.errors import RateLimitExceeded
from slowapi.middleware import SlowAPIMiddleware
from starlette.middleware.gzip import GZipMiddleware

logger = logging.getLogger("clearair")
logging.basicConfig(level=logging.INFO, format='{"ts":"%(asctime)s","level":"%(levelname)s","logger":"%(name)s","msg":"%(message)s"}')

from app.config import get_settings
from app.database import Base, SessionLocal, engine
from app.models import (
    AssistantMessage,
    DailyRecommendation,
    EmissionFactor,
    ImpactRecord,
    Notification,
    RecommendationAction,
    User,
)
from app.routers import (
    air_quality,
    assistant,
    auth,
    commute_and_impact,
    community_and_alerts,
    health,
    indoor,
    profile,
    recommendations,
)
from app.security import SecurityHeadersMiddleware, limiter
from app.services.emissions import DEFAULT_EMISSION_FACTORS
from app.services.rag import ensure_knowledge_seeded
from app.services.scheduler import scheduler

settings = get_settings()


def _purge_demo_contamination() -> None:
    """Remove any legacy demo-tagged alerts or demo_fixture records from live (non-demo) accounts."""
    from sqlalchemy import delete, or_, select

    legacy_prefix = f"{chr(91)}DEMO{chr(93)}%"
    with SessionLocal() as db:
        live_user_ids = list(db.scalars(select(User.id).where(User.is_demo_account.is_(False))).all())
        if not live_user_ids:
            return
        db.execute(
            delete(Notification).where(
                Notification.user_id.in_(live_user_ids),
                or_(Notification.title.like(legacy_prefix), Notification.data_kind == "demo_fixture"),
            )
        )
        demo_rec_ids = list(
            db.scalars(
                select(DailyRecommendation.id).where(
                    DailyRecommendation.user_id.in_(live_user_ids),
                    DailyRecommendation.data_kind == "demo_fixture",
                )
            ).all()
        )
        if demo_rec_ids:
            db.execute(delete(RecommendationAction).where(RecommendationAction.daily_recommendation_id.in_(demo_rec_ids)))
            db.execute(delete(DailyRecommendation).where(DailyRecommendation.id.in_(demo_rec_ids)))
        db.execute(
            delete(ImpactRecord).where(ImpactRecord.user_id.in_(live_user_ids), ImpactRecord.is_demo.is_(True))
        )
        db.execute(
            delete(AssistantMessage).where(AssistantMessage.user_id.in_(live_user_ids), AssistantMessage.is_demo.is_(True))
        )
        db.commit()


def _seed_reference_tables() -> None:
    with SessionLocal() as db:
        ensure_knowledge_seeded(db)
        community_and_alerts.ensure_community_seeded(db)

        for key, ef in DEFAULT_EMISSION_FACTORS.items():
            from sqlalchemy import select
            existing = db.scalar(select(EmissionFactor).where(EmissionFactor.mode_key == key))
            if not existing:
                db.add(
                    EmissionFactor(
                        mode_key=ef.mode_key,
                        label=ef.label,
                        kg_co2e_per_pkm=ef.kg_co2e_per_pkm,
                        unit_basis=ef.unit_basis,
                        source_name=ef.source_name,
                        source_url=ef.source_url,
                        methodology_notes=ef.methodology_notes,
                        year=ef.year,
                    )
                )
        db.commit()


@asynccontextmanager
async def lifespan(_app: FastAPI):
    Base.metadata.create_all(bind=engine)
    _seed_reference_tables()
    _purge_demo_contamination()
    scheduler.start()
    try:
        yield
    finally:
        await scheduler.stop()


app = FastAPI(
    title="ClearAir AI API",
    version="1.0.0",
    description="Real-time environmental intelligence, deterministic AQI engine, and grounded Clean-Air Assistant API.",
    docs_url="/docs" if settings.app_env != "production" else None,
    redoc_url="/redoc" if settings.app_env != "production" else None,
    lifespan=lifespan,
)

app.state.limiter = limiter
app.add_middleware(GZipMiddleware, minimum_size=800)
app.add_middleware(SlowAPIMiddleware)
app.add_middleware(SecurityHeadersMiddleware)
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.allowed_origins_list,
    allow_origin_regex=r"^https://(clearair-[a-z0-9-]+\.onrender\.com|clear-air-ai(-[a-z0-9-]+)?\.vercel\.app)$",
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type", "X-Requested-With"],
)


@app.exception_handler(RateLimitExceeded)
def rate_limit_handler(_request: Request, _exc: RateLimitExceeded):
    return JSONResponse(
        status_code=429,
        content={"detail": "Rate limit exceeded. Please wait briefly before retrying."},
    )


@app.exception_handler(Exception)
async def unhandled_exception_handler(request: Request, exc: Exception):
    # Log structured exception details server-side without ever exposing traces to clients.
    logger.exception("Unhandled exception on %s %s: %s", request.method, request.url.path, type(exc).__name__)
    return JSONResponse(
        status_code=500,
        content={"detail": "An internal error occurred while processing the request."},
    )


app.include_router(health.router)
app.include_router(auth.router)
app.include_router(profile.router)
app.include_router(air_quality.router)
app.include_router(recommendations.router)
app.include_router(indoor.router)
app.include_router(commute_and_impact.router)
app.include_router(assistant.router)
app.include_router(community_and_alerts.router)
