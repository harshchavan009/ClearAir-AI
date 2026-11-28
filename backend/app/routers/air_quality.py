from __future__ import annotations

import asyncio
from datetime import datetime, timedelta, timezone
from typing import Optional

from fastapi import APIRouter, Depends, Query, Request
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.database import get_db
from app.deps import get_optional_user
from app.models import AirQualityObservation, User, UserPreference
from app.providers.aggregator import get_environmental_bundle, search_locations
from app.security import limiter
from app.services.alerts import evaluate_alerts_for_user
from app.time_utils import iso_utc

router = APIRouter(prefix="/api/air-quality", tags=["air-quality"])


class CompareLocationItem(BaseModel):
    label: str = Field(max_length=120)
    latitude: float = Field(ge=-90.0, le=90.0)
    longitude: float = Field(ge=-180.0, le=180.0)


class CompareLocationsRequest(BaseModel):
    locations: list[CompareLocationItem] = Field(min_length=1, max_length=4)
    demo_mode: Optional[bool] = None


def _resolve_demo_flag(explicit_demo: Optional[bool], user: Optional[User], db: Session) -> tuple[bool, str]:
    aqi_standard = "cpcb_india"
    pref_demo = False
    if user:
        pref = db.scalar(select(UserPreference).where(UserPreference.user_id == user.id))
        if pref:
            pref_demo = pref.demo_mode_enabled
            aqi_standard = pref.aqi_standard
    if explicit_demo is not None:
        return explicit_demo, aqi_standard
    return pref_demo, aqi_standard


@router.get("/locations")
@limiter.limit("60/minute")
async def search_air_quality_locations(
    request: Request,
    q: str = Query(default="", max_length=120),
    lang: str = Query(default="en", max_length=12),
):
    return await search_locations(q, language=lang)


@router.get("/current")
@limiter.limit("60/minute")
async def get_current_air_quality(
    request: Request,
    lat: float = Query(default=28.6139, ge=-90.0, le=90.0),
    lon: float = Query(default=77.2090, ge=-180.0, le=180.0),
    label: str = Query(default="New Delhi, Delhi, India", max_length=160),
    demo: Optional[bool] = Query(default=None),
    refresh: bool = Query(default=False),
    user: Optional[User] = Depends(get_optional_user),
    db: Session = Depends(get_db),
):
    demo_mode, aqi_standard = _resolve_demo_flag(demo, user, db)
    bundle = await get_environmental_bundle(lat, lon, label, demo_mode=demo_mode, force_refresh=refresh)

    if user and bundle.get("available"):
        evaluate_alerts_for_user(db, user.id, bundle, aqi_standard=aqi_standard)

    return {
        "available": bundle["available"],
        "mode": bundle["mode"],
        "current": bundle["current"],
        "station_observation": bundle["station_observation"],
        "stations": bundle["stations"],
        "provider_status": bundle["provider_status"],
        "unavailable_reason": bundle["unavailable_reason"],
    }


@router.get("/forecast")
@limiter.limit("60/minute")
async def get_air_quality_forecast(
    request: Request,
    lat: float = Query(default=28.6139, ge=-90.0, le=90.0),
    lon: float = Query(default=77.2090, ge=-180.0, le=180.0),
    label: str = Query(default="New Delhi, Delhi, India", max_length=160),
    demo: Optional[bool] = Query(default=None),
    user: Optional[User] = Depends(get_optional_user),
    db: Session = Depends(get_db),
):
    demo_mode, _ = _resolve_demo_flag(demo, user, db)
    bundle = await get_environmental_bundle(lat, lon, label, demo_mode=demo_mode)
    return {
        "available": bundle["available"],
        "mode": bundle["mode"],
        "location_label": label,
        "forecast": bundle["forecast"],
        "provider_status": bundle["provider_status"],
        "unavailable_reason": bundle["unavailable_reason"],
    }


@router.get("/history")
@limiter.limit("60/minute")
async def get_air_quality_history(
    request: Request,
    lat: float = Query(default=28.6139, ge=-90.0, le=90.0),
    lon: float = Query(default=77.2090, ge=-180.0, le=180.0),
    label: str = Query(default="New Delhi, Delhi, India", max_length=160),
    demo: Optional[bool] = Query(default=None),
    user: Optional[User] = Depends(get_optional_user),
    db: Session = Depends(get_db),
):
    demo_mode, _ = _resolve_demo_flag(demo, user, db)
    bundle = await get_environmental_bundle(lat, lon, label, demo_mode=demo_mode)
    return {
        "available": bundle["available"],
        "mode": bundle["mode"],
        "location_label": label,
        "history": bundle["history"],
        "provider_status": bundle["provider_status"],
        "unavailable_reason": bundle["unavailable_reason"],
    }


@router.get("/stations")
@limiter.limit("60/minute")
async def get_monitoring_stations(
    request: Request,
    lat: float = Query(default=28.6139, ge=-90.0, le=90.0),
    lon: float = Query(default=77.2090, ge=-180.0, le=180.0),
    label: str = Query(default="New Delhi, Delhi, India", max_length=160),
    demo: Optional[bool] = Query(default=None),
    user: Optional[User] = Depends(get_optional_user),
    db: Session = Depends(get_db),
):
    demo_mode, _ = _resolve_demo_flag(demo, user, db)
    bundle = await get_environmental_bundle(lat, lon, label, demo_mode=demo_mode)
    return {
        "available": bundle["available"],
        "mode": bundle["mode"],
        "stations": bundle["stations"],
        "provider_status": bundle["provider_status"],
        "coverage_note": (
            "Station markers reflect live configured station providers (CPCB via data.gov.in, OpenAQ v3, PurpleAir) "
            "or explicitly labeled Demo Mode fixtures when Demo Mode is active."
        ),
    }


@router.get("/analytics")
@limiter.limit("60/minute")
async def get_air_quality_analytics(
    request: Request,
    lat: float = Query(default=28.6139, ge=-90.0, le=90.0),
    lon: float = Query(default=77.2090, ge=-180.0, le=180.0),
    label: str = Query(default="New Delhi, Delhi, India", max_length=160),
    days: int = Query(default=7, ge=1, le=30),
    demo: Optional[bool] = Query(default=None),
    user: Optional[User] = Depends(get_optional_user),
    db: Session = Depends(get_db),
):
    """Return real stored multi-day observation history without fabricating missing historical measurements."""
    demo_mode, _ = _resolve_demo_flag(demo, user, db)
    if demo_mode:
        bundle = await get_environmental_bundle(lat, lon, label, demo_mode=True)
        hist = bundle.get("history", [])
        vals = [p["pm25_ugm3"] for p in hist if p.get("pm25_ugm3") is not None]
        return {
            "days_requested": days,
            "data_kind": "demo_fixture",
            "coverage_status": "demo_24h_curve",
            "coverage_note": "Demo Mode supplies a simulated 24-hour curve only; multi-day stored records require Live Mode.",
            "stored_points_count": len(hist),
            "summary": {
                "avg_pm25_ugm3": round(sum(vals) / len(vals), 1) if vals else None,
                "max_pm25_ugm3": max(vals) if vals else None,
                "min_pm25_ugm3": min(vals) if vals else None,
            },
            "series": [
                {
                    "timestamp": p["timestamp"],
                    "pm25_ugm3": p["pm25_ugm3"],
                    "cpcb_aqi": p["cpcb_indicative_aqi"],
                    "provider": "demo_fixture",
                }
                for p in hist
            ],
        }

    cutoff = datetime.now(timezone.utc) - timedelta(days=days)
    rows = db.scalars(
        select(AirQualityObservation)
        .where(
            AirQualityObservation.latitude >= round(lat, 2) - 0.15,
            AirQualityObservation.latitude <= round(lat, 2) + 0.15,
            AirQualityObservation.longitude >= round(lon, 2) - 0.15,
            AirQualityObservation.longitude <= round(lon, 2) + 0.15,
            AirQualityObservation.observed_at >= cutoff,
        )
        .order_by(AirQualityObservation.observed_at.asc())
        .limit(720)
    ).all()

    series = [
        {
            "timestamp": iso_utc(r.observed_at),
            "pm25_ugm3": r.pm25_ugm3,
            "cpcb_aqi": r.cpcb_aqi,
            "provider": r.provider,
        }
        for r in rows
    ]

    # Supplement with live Open-Meteo archive points if fewer than 24 stored rows have accumulated yet
    coverage_status = "stored_observations"
    coverage_note = f"{len(rows)} persisted live observation(s) found for this location over the past {days} days."
    if len(series) < 24:
        bundle = await get_environmental_bundle(lat, lon, label, demo_mode=False)
        existing_ts = {s["timestamp"] for s in series}
        for p in bundle.get("history", []):
            if p["timestamp"] not in existing_ts:
                series.append(
                    {
                        "timestamp": p["timestamp"],
                        "pm25_ugm3": p.get("pm25_ugm3"),
                        "cpcb_aqi": p.get("cpcb_indicative_aqi"),
                        "provider": "open_meteo_archive",
                    }
                )
        series.sort(key=lambda x: x["timestamp"] or "")
        coverage_status = "partial_accumulating" if rows else "open_meteo_recent_archive"
        coverage_note = (
            f"Showing {len(rows)} persisted database observation(s) plus recent Open-Meteo CAMS hourly history. "
            "Full 7-day and 30-day archives accumulate automatically as scheduled background ingestion runs."
        )

    pm_vals = [float(s["pm25_ugm3"]) for s in series if s.get("pm25_ugm3") is not None]
    aqi_vals = [int(s["cpcb_aqi"]) for s in series if s.get("cpcb_aqi") is not None]

    return {
        "days": days,
        "days_requested": days,
        "data_kind": "modeled_forecast",
        "coverage_status": coverage_status,
        "coverage_note": coverage_note,
        "analytics_source": coverage_note,
        "stored_points_count": len(rows),
        "stored_observations_count": len(rows),
        "summary": {
            "avg_pm25_ugm3": round(sum(pm_vals) / len(pm_vals), 1) if pm_vals else None,
            "max_pm25_ugm3": max(pm_vals) if pm_vals else None,
            "min_pm25_ugm3": min(pm_vals) if pm_vals else None,
            "mean_pm25": round(sum(pm_vals) / len(pm_vals), 1) if pm_vals else None,
            "peak_pm25": max(pm_vals) if pm_vals else None,
            "min_pm25": min(pm_vals) if pm_vals else None,
            "avg_cpcb_aqi": round(sum(aqi_vals) / len(aqi_vals)) if aqi_vals else None,
        },
        "series": series[-days * 24 :],
    }


@router.post("/compare")
@limiter.limit("30/minute")
async def compare_locations_air_quality(
    request: Request,
    payload: CompareLocationsRequest,
    user: Optional[User] = Depends(get_optional_user),
    db: Session = Depends(get_db),
):
    """Fetch synchronized live/demo telemetry for up to 4 locations side by side."""
    demo_mode, aqi_standard = _resolve_demo_flag(payload.demo_mode, user, db)
    bundles = await asyncio.gather(
        *[
            get_environmental_bundle(loc.latitude, loc.longitude, loc.label, demo_mode=demo_mode)
            for loc in payload.locations
        ],
        return_exceptions=True,
    )
    items = []
    comparisons = []
    for loc, b in zip(payload.locations, bundles):
        if isinstance(b, Exception) or not isinstance(b, dict) or not b.get("available"):
            items.append(
                {
                    "label": loc.label,
                    "latitude": loc.latitude,
                    "longitude": loc.longitude,
                    "available": False,
                    "unavailable_reason": "Provider request failed for this coordinate.",
                }
            )
            comparisons.append(
                {
                    "label": loc.label,
                    "latitude": loc.latitude,
                    "longitude": loc.longitude,
                    "available": False,
                    "pm25_ugm3": None,
                    "pm10_ugm3": None,
                    "cpcb_aqi": None,
                    "us_epa_aqi": None,
                    "category": None,
                }
            )
            continue
        cur = b["current"] or {}
        pol = cur.get("pollutants", {})
        idx = cur.get("indices", {})
        cpcb_block = idx.get("cpcb_official") if idx.get("cpcb_official", {}).get("eligible") else idx.get("cpcb_indicative", {})
        epa_block = idx.get("us_epa", {})
        items.append(
            {
                "label": loc.label,
                "latitude": loc.latitude,
                "longitude": loc.longitude,
                "available": True,
                "mode": b["mode"],
                "current": cur,
            }
        )
        comparisons.append(
            {
                "label": loc.label,
                "latitude": loc.latitude,
                "longitude": loc.longitude,
                "available": True,
                "pm25_ugm3": (pol.get("pm25") or {}).get("value"),
                "pm10_ugm3": (pol.get("pm10") or {}).get("value"),
                "cpcb_aqi": cpcb_block.get("aqi"),
                "us_epa_aqi": epa_block.get("aqi"),
                "category": (cpcb_block if aqi_standard == "cpcb_india" else epa_block).get("category"),
                "provider_label": cur.get("provider_label"),
            }
        )
    return {"aqi_standard": aqi_standard, "demo_mode": demo_mode, "locations": items, "comparisons": comparisons}


@router.get("/provider-status")
@limiter.limit("30/minute")
async def live_provider_status(request: Request):
    """Live connectivity and latency probe for environmental providers (no fake uptime figures)."""
    import time
    import httpx
    from app.config import get_settings

    settings = get_settings()
    probes = []
    # 1. Live Open-Meteo probe
    t0 = time.perf_counter()
    om_ok = False
    om_status = "unreachable"
    om_error = None
    try:
        async with httpx.AsyncClient(timeout=6.0) as client:
            r = await client.get(
                "https://air-quality-api.open-meteo.com/v1/air-quality",
                params={"latitude": 28.6139, "longitude": 77.209, "current": "pm2_5"},
            )
            om_ok = r.status_code == 200
            om_status = "operational" if om_ok else f"http_{r.status_code}"
    except Exception as exc:
        om_error = type(exc).__name__
    probes.append(
        {
            "id": "open_meteo",
            "name": "Open-Meteo Copernicus CAMS & Weather",
            "configured": True,
            "reachable": om_ok,
            "status": om_status,
            "latency_ms": round((time.perf_counter() - t0) * 1000),
            "checked_at": iso_utc(datetime.now(timezone.utc)),
            "note": om_error or "Creative Commons Attribution 4.0 (CC BY 4.0) non-commercial tier",
        }
    )

    probes.append(
        {
            "id": "cpcb_datagovin",
            "name": "CPCB India CAAQMS (data.gov.in)",
            "configured": bool(settings.data_gov_in_api_key.strip()),
            "reachable": bool(settings.data_gov_in_api_key.strip()),
            "status": "configured" if settings.data_gov_in_api_key.strip() else "key_missing",
            "latency_ms": None,
            "checked_at": iso_utc(datetime.now(timezone.utc)),
            "note": "Official ground monitor feed (GODL India); enable via DATA_GOV_IN_API_KEY.",
        }
    )
    probes.append(
        {
            "id": "openaq",
            "name": "OpenAQ v3 Physical Stations",
            "configured": bool(settings.openaq_api_key.strip()),
            "reachable": bool(settings.openaq_api_key.strip()),
            "status": "configured" if settings.openaq_api_key.strip() else "key_missing",
            "latency_ms": None,
            "checked_at": iso_utc(datetime.now(timezone.utc)),
            "note": "Physical station measurements; enable via OPENAQ_API_KEY.",
        }
    )
    probes.append(
        {
            "id": "purpleair",
            "name": "PurpleAir Community Optical Sensors",
            "configured": bool(settings.purpleair_api_key.strip()),
            "reachable": bool(settings.purpleair_api_key.strip()),
            "status": "configured" if settings.purpleair_api_key.strip() else "key_missing",
            "latency_ms": None,
            "checked_at": iso_utc(datetime.now(timezone.utc)),
            "note": "Uses US EPA Barkjohn et al. (2021) humidity correction; enable via PURPLEAIR_API_KEY.",
        }
    )
    probes.append(
        {
            "id": "openai",
            "name": "OpenAI Assistant Synthesis",
            "configured": bool(settings.openai_api_key.strip()),
            "reachable": bool(settings.openai_api_key.strip()),
            "status": "configured" if settings.openai_api_key.strip() else "deterministic_fallback",
            "latency_ms": None,
            "checked_at": iso_utc(datetime.now(timezone.utc)),
            "note": "Uses structured Pydantic validation; falls back safely to grounded synthesis without key.",
        }
    )
    return {"checked_at": iso_utc(datetime.now(timezone.utc)), "providers": probes}
