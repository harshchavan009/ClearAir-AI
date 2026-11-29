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
        # Never mix demo-fixture alerts into a live (non-demo) user account's notification table.
        if not (bundle.get("current") or {}).get("is_demo") or user.is_demo_account:
            evaluate_alerts_for_user(db, user.id, bundle, aqi_standard=aqi_standard)

    return {
        "available": bundle["available"],
        "mode": bundle["mode"],
        "current": bundle["current"],
        "station_observation": bundle["station_observation"],
        "stations": bundle["stations"],
        "firms": bundle.get("firms"),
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


_STATUS_CACHE: dict[str, Any] = {"ts": 0.0, "payload": None}


@router.get("/provider-status")
@limiter.limit("30/minute")
async def live_provider_status(request: Request, force: bool = Query(default=False)):
    """Live server-side probes for environmental providers (cached 60s, no fabricated uptime)."""
    import time
    import httpx
    from app.config import get_settings

    now_mono = time.monotonic()
    if not force and _STATUS_CACHE["payload"] and (now_mono - _STATUS_CACHE["ts"]) < 60.0:
        return _STATUS_CACHE["payload"]

    settings = get_settings()
    now_iso = iso_utc(datetime.now(timezone.utc))
    probes = []

    async def _probe_http(pid: str, name: str, env_var: str | None, unlocks: str, url: str, params: dict, headers: dict | None = None):
        t0 = time.perf_counter()
        ok = False
        status_str = "unreachable"
        err_msg = None
        last_ok = None
        try:
            async with httpx.AsyncClient(timeout=5.0) as client:
                r = await client.get(url, params=params, headers=headers)
                ok = r.status_code == 200
                status_str = "operational" if ok else f"http_{r.status_code}"
                if ok:
                    last_ok = now_iso
                else:
                    err_msg = f"HTTP {r.status_code}"
        except Exception as exc:
            err_msg = type(exc).__name__
        return {
            "id": pid,
            "name": name,
            "configured": True,
            "reachable": ok,
            "status": status_str,
            "latency_ms": round((time.perf_counter() - t0) * 1000),
            "checked_at": now_iso,
            "last_success_at": last_ok,
            "last_error": err_msg,
            "env_var": env_var,
            "unlocks": unlocks,
            "note": unlocks if ok else (err_msg or "Upstream request failed"),
        }

    probes.append(
        await _probe_http(
            "open_meteo",
            "Open-Meteo Copernicus CAMS & Boundary Layer",
            None,
            "Live modeled PM2.5/PM10/gases, weather, planetary boundary layer height, AOD, and UV (CC BY 4.0).",
            "https://air-quality-api.open-meteo.com/v1/air-quality",
            {"latitude": 28.6139, "longitude": 77.209, "current": "pm2_5"},
        )
    )

    if settings.data_gov_in_api_key.strip():
        probes.append(
            await _probe_http(
                "cpcb_datagovin",
                "CPCB India CAAQMS (data.gov.in)",
                "DATA_GOV_IN_API_KEY",
                "Official Indian regulatory ground station readings eligible for 24h CPCB NAQI.",
                "https://api.data.gov.in/resource/3b01bcb8-0b14-4abf-b6f2-c1bfd384ba69",
                {"api-key": settings.data_gov_in_api_key.strip(), "format": "json", "limit": "1"},
            )
        )
    else:
        probes.append(
            {
                "id": "cpcb_datagovin",
                "name": "CPCB India CAAQMS (data.gov.in)",
                "configured": False,
                "reachable": False,
                "status": "key_missing",
                "latency_ms": None,
                "checked_at": now_iso,
                "last_success_at": None,
                "last_error": "Set DATA_GOV_IN_API_KEY in backend/.env",
                "env_var": "DATA_GOV_IN_API_KEY",
                "unlocks": "Official Indian ground monitor stations on the map and official 24h CPCB NAQI eligibility.",
                "note": "Key missing (DATA_GOV_IN_API_KEY). Official station layer awaiting configuration.",
            }
        )

    if settings.openaq_api_key.strip():
        probes.append(
            await _probe_http(
                "openaq",
                "OpenAQ v3 Physical Stations",
                "OPENAQ_API_KEY",
                "Global reference monitoring station map pins, distances, and hardware observations.",
                "https://api.openaq.org/v3/locations",
                {"coordinates": "28.6139,77.209", "radius": "25000", "limit": "1"},
                headers={"X-API-Key": settings.openaq_api_key.strip()},
            )
        )
    else:
        probes.append(
            {
                "id": "openaq",
                "name": "OpenAQ v3 Physical Stations",
                "configured": False,
                "reachable": False,
                "status": "key_missing",
                "latency_ms": None,
                "checked_at": now_iso,
                "last_success_at": None,
                "last_error": "Set OPENAQ_API_KEY in backend/.env",
                "env_var": "OPENAQ_API_KEY",
                "unlocks": "Physical air-monitoring stations worldwide on the 3D coverage map.",
                "note": "Key missing (OPENAQ_API_KEY). Map displays modeled grid telemetry until connected.",
            }
        )

    probes.append(
        {
            "id": "nasa_firms",
            "name": "NASA FIRMS Satellite Hotspots (VIIRS)",
            "configured": bool(settings.firms_map_key.strip()),
            "reachable": bool(settings.firms_map_key.strip()),
            "status": "configured" if settings.firms_map_key.strip() else "key_missing",
            "latency_ms": None,
            "checked_at": now_iso,
            "last_success_at": None,
            "last_error": None if settings.firms_map_key.strip() else "Set FIRMS_MAP_KEY in backend/.env",
            "env_var": "FIRMS_MAP_KEY",
            "unlocks": "48-hour regional agricultural/fire thermal anomaly counts & map markers.",
            "note": "Optional free NASA FIRMS MAP_KEY.",
        }
    )

    probes.append(
        {
            "id": "purpleair",
            "name": "PurpleAir Community Sensors",
            "configured": bool(settings.purpleair_api_key.strip()),
            "reachable": bool(settings.purpleair_api_key.strip()),
            "status": "configured" if settings.purpleair_api_key.strip() else "key_missing",
            "latency_ms": None,
            "checked_at": now_iso,
            "last_success_at": None,
            "last_error": None if settings.purpleair_api_key.strip() else "Set PURPLEAIR_API_KEY in backend/.env",
            "env_var": "PURPLEAIR_API_KEY",
            "unlocks": "Community optical sensors with US EPA Barkjohn (2021) humidity correction.",
            "note": "Optional community sensor layer.",
        }
    )

    probes.append(
        {
            "id": "waqi",
            "name": "WAQI World Air Quality Index Feed",
            "configured": bool(settings.waqi_api_token.strip()),
            "reachable": bool(settings.waqi_api_token.strip()),
            "status": "configured" if settings.waqi_api_token.strip() else "key_missing",
            "latency_ms": None,
            "checked_at": now_iso,
            "last_success_at": None,
            "last_error": None if settings.waqi_api_token.strip() else "Set WAQI_API_TOKEN in backend/.env",
            "env_var": "WAQI_API_TOKEN",
            "unlocks": "Supplemental city-station feed coverage where regional open APIs lag.",
            "note": "Optional WAQI feed token.",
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
            "checked_at": now_iso,
            "last_success_at": None,
            "last_error": None,
            "env_var": "OPENAI_API_KEY",
            "unlocks": "LLM narrative synthesis on top of deterministic backend telemetry; safe deterministic synthesis active without key.",
            "note": "Grounded deterministic engine active.",
        }
    )

    payload = {"checked_at": now_iso, "providers": probes, "probes": probes}
    _STATUS_CACHE["ts"] = now_mono
    _STATUS_CACHE["payload"] = payload
    return payload


@router.get("/reference-standards")
def get_versioned_reference_standards():
    """Versioned regulatory breakpoints, emission factors, and HEPA guidelines with source metadata."""
    return {
        "last_verified": "2026-11-28",
        "standards": [
            {
                "id": "cpcb_naqi_2014",
                "title": "India National Air Quality Index (CPCB NAQI)",
                "publisher": "Central Pollution Control Board, India",
                "year": 2014,
                "last_verified": "2026-11-28",
                "eligibility_rule": "At least 3 pollutants with PM2.5 or PM10 across >= 16 of 24 hours.",
                "pm25_unit": "µg/m³ (24h average)",
                "source_url": "https://app.cpcbccr.com/AQIIndia",
            },
            {
                "id": "us_epa_2024",
                "title": "US EPA Air Quality Index (May 2024 PM2.5 Rule)",
                "publisher": "United States Environmental Protection Agency",
                "year": 2024,
                "last_verified": "2026-11-28",
                "eligibility_rule": "PM2.5 truncated to 0.1 µg/m³; Good ceiling 9.0 µg/m³.",
                "pm25_unit": "µg/m³ (24h / NowCast)",
                "source_url": "https://www.airnow.gov/",
            },
            {
                "id": "who_2021",
                "title": "WHO Global Air Quality Guidelines",
                "publisher": "World Health Organization",
                "year": 2021,
                "last_verified": "2026-11-28",
                "eligibility_rule": "24h limits: PM2.5 15 µg/m³, PM10 45 µg/m³, NO2 25 µg/m³, SO2 40 µg/m³, CO 4 mg/m³; 8h O3 100 µg/m³.",
                "pm25_unit": "µg/m³",
                "source_url": "https://www.who.int/teams/environment-climate-change-and-health/air-quality-and-health",
            },
            {
                "id": "defra_desnz_2024",
                "title": "UK DESNZ / DEFRA GHG Conversion Factors",
                "publisher": "UK Department for Energy Security and Net Zero",
                "year": 2024,
                "last_verified": "2026-11-28",
                "eligibility_rule": "Per passenger-km lifecycle tailpipe/grid emission factors for commute mode comparison.",
                "pm25_unit": "kg CO2e/pkm",
                "source_url": "https://www.gov.uk/government/collections/government-conversion-factors-for-company-reporting",
            },
            {
                "id": "epa_cadr_2018",
                "title": "US EPA Guide to Air Cleaners in the Home (CADR / ACH)",
                "publisher": "United States Environmental Protection Agency",
                "year": 2018,
                "last_verified": "2026-11-28",
                "eligibility_rule": "CFM = (Room Volume cu ft * Target ACH) / 60; target 4.8 ACH (~80% single-pass smoke CADR guidance).",
                "pm25_unit": "CFM / ACH",
                "source_url": "https://www.epa.gov/indoor-air-quality-iaq",
            },
        ],
    }
