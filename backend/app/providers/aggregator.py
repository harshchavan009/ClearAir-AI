"""Unified environmental provider aggregator with strict provenance, caching, and fallback behavior.

Rules enforced:
- Demo data is NEVER returned unless demo_mode=True.
- Station measurements and modeled forecasts are NEVER mixed into a fake composite reading.
- Every response identifies provider, data_kind, timestamp, freshness, and limitations.
"""

from __future__ import annotations

import asyncio
import logging
import time
from datetime import datetime, timedelta, timezone
from typing import Any, Optional

logger = logging.getLogger("clearair.aggregator")

from app.config import get_settings
from app.database import SessionLocal
from app.models import AirQualityObservation
from app.providers.base import NormalizedForecastPoint, NormalizedObservation, NormalizedStation, evaluate_freshness
from app.providers.cpcb import fetch_cpcb_stations_by_city, is_cpcb_configured
from app.providers.demo_fixtures import get_demo_bundle
from app.providers.firms import fetch_firms_hotspots_nearby, is_firms_configured
from app.providers.open_meteo import fetch_open_meteo_current_and_series, search_locations_open_meteo
from app.providers.openaq import fetch_openaq_nearby_stations, is_openaq_configured, station_to_observation
from app.providers.purpleair import fetch_purpleair_nearby_sensors, is_purpleair_configured
from app.services.aqi_engine import (
    categorize_cpcb_value,
    categorize_us_aqi_value,
    compute_cpcb_aqi,
    compute_us_epa_aqi,
    compute_us_epa_nowcast_pm25,
    evaluate_who_exceedances,
)

# Short-lived in-memory cache keyed by (rounded_lat, rounded_lon, demo_mode)
_CACHE: dict[tuple[float, float, bool], tuple[float, dict[str, Any]]] = {}
_LAST_GOOD_LIVE: dict[tuple[float, float], dict[str, Any]] = {}
CACHE_TTL_SECONDS = 600  # 10 minutes to respect provider cadence & rate limits

BUILTIN_CITY_CATALOG: list[dict[str, Any]] = [
    {"name": "New Delhi", "city": "New Delhi", "state_region": "Delhi", "country": "India", "country_code": "IN", "latitude": 28.6139, "longitude": 77.2090, "timezone": "Asia/Kolkata", "display_label": "New Delhi, Delhi, India"},
    {"name": "Mumbai", "city": "Mumbai", "state_region": "Maharashtra", "country": "India", "country_code": "IN", "latitude": 19.0760, "longitude": 72.8777, "timezone": "Asia/Kolkata", "display_label": "Mumbai, Maharashtra, India"},
    {"name": "Bengaluru", "city": "Bengaluru", "state_region": "Karnataka", "country": "India", "country_code": "IN", "latitude": 12.9716, "longitude": 77.5946, "timezone": "Asia/Kolkata", "display_label": "Bengaluru, Karnataka, India"},
    {"name": "Ahmedabad", "city": "Ahmedabad", "state_region": "Gujarat", "country": "India", "country_code": "IN", "latitude": 23.0225, "longitude": 72.5714, "timezone": "Asia/Kolkata", "display_label": "Ahmedabad, Gujarat, India"},
    {"name": "Vadodara", "city": "Vadodara", "state_region": "Gujarat", "country": "India", "country_code": "IN", "latitude": 22.3072, "longitude": 73.1812, "timezone": "Asia/Kolkata", "display_label": "Vadodara, Gujarat, India"},
    {"name": "Kolkata", "city": "Kolkata", "state_region": "West Bengal", "country": "India", "country_code": "IN", "latitude": 22.5726, "longitude": 88.3639, "timezone": "Asia/Kolkata", "display_label": "Kolkata, West Bengal, India"},
    {"name": "Chennai", "city": "Chennai", "state_region": "Tamil Nadu", "country": "India", "country_code": "IN", "latitude": 13.0827, "longitude": 80.2707, "timezone": "Asia/Kolkata", "display_label": "Chennai, Tamil Nadu, India"},
    {"name": "London", "city": "London", "state_region": "England", "country": "United Kingdom", "country_code": "GB", "latitude": 51.5072, "longitude": -0.1276, "timezone": "Europe/London", "display_label": "London, United Kingdom"},
    {"name": "Paris", "city": "Paris", "state_region": "Ile-de-France", "country": "France", "country_code": "FR", "latitude": 48.8566, "longitude": 2.3522, "timezone": "Europe/Paris", "display_label": "Paris, France"},
    {"name": "New York", "city": "New York", "state_region": "New York", "country": "United States", "country_code": "US", "latitude": 40.7128, "longitude": -74.0060, "timezone": "America/New_York", "display_label": "New York, United States"},
]


async def search_locations(query: str, language: str = "en") -> dict[str, Any]:
    q = query.strip()
    if not q:
        return {"results": BUILTIN_CITY_CATALOG, "provider": "curated_directory", "error": None}
    try:
        results = await search_locations_open_meteo(q, count=8, language=language)
        if results:
            return {"results": results, "provider": "Open-Meteo Geocoding API", "error": None}
    except Exception:
        pass

    lower = q.lower()
    fallback = [
        item for item in BUILTIN_CITY_CATALOG
        if lower in item["display_label"].lower() or lower in item["city"].lower()
    ]
    return {
        "results": fallback,
        "provider": "offline_city_catalog_fallback",
        "error": None if fallback else "No matching cities found; enter coordinates or try another city.",
    }


def _compute_rolling_24h_averages(history: list[NormalizedForecastPoint], current_obs: NormalizedObservation) -> dict[str, Optional[float]]:
    """Compute 24h average (PM2.5, PM10, NO2, SO2, NH3, Pb) and 8h average (O3, CO) from hourly series."""
    now = datetime.now(timezone.utc)
    cutoff_24h = now - timedelta(hours=24)
    cutoff_8h = now - timedelta(hours=8)

    pts_24 = [p for p in history if p.forecast_for >= cutoff_24h]
    pts_8 = [p for p in history if p.forecast_for >= cutoff_8h]

    def avg(points: list[NormalizedForecastPoint], attr: str, fallback_val: Optional[float]) -> Optional[float]:
        vals = [getattr(p, attr) for p in points if getattr(p, attr) is not None]
        if vals:
            return round(sum(vals) / len(vals), 3)
        return fallback_val

    return {
        "pm25": avg(pts_24, "pm25_ugm3", current_obs.pm25_ugm3),
        "pm10": avg(pts_24, "pm10_ugm3", current_obs.pm10_ugm3),
        "no2": avg(pts_24, "no2_ugm3", current_obs.no2_ugm3),
        "so2": avg(pts_24, "so2_ugm3", current_obs.so2_ugm3),
        "o3": avg(pts_8, "o3_ugm3", current_obs.o3_ugm3),
        "co": avg(pts_8, "co_mgm3", current_obs.co_mgm3),
        "nh3": current_obs.nh3_ugm3,
        "pb": current_obs.pb_ugm3,
        "hours_in_24h_window": float(len(pts_24)),
    }


def _serialize_observation(obs: NormalizedObservation, history: list[NormalizedForecastPoint], stale_minutes: int) -> dict[str, Any]:
    current_pollutants = {
        "pm25": obs.pm25_ugm3,
        "pm10": obs.pm10_ugm3,
        "no2": obs.no2_ugm3,
        "o3": obs.o3_ugm3,
        "so2": obs.so2_ugm3,
        "co": obs.co_mgm3,
        "nh3": obs.nh3_ugm3,
        "pb": obs.pb_ugm3,
    }

    rolling = _compute_rolling_24h_averages(history, obs)
    # CPCB official AQI requires verified non-demo 24h/8h station completeness (at least 16/24 hours or official station 24h record).
    has_24h_window = (
        not obs.is_demo
        and (
            obs.averaging_basis == "official_station_24h"
            or (rolling.get("hours_in_24h_window", 0) >= 16 and obs.data_kind == "station_measurement")
        )
    )

    cpcb_official = compute_cpcb_aqi(rolling, averaging_eligible=has_24h_window)
    if obs.is_demo:
        cpcb_official["reason"] = (
            "Demo fixture active: simulated values never count as an Official CPCB station index. "
            "Use Demo fixture, CPCB scale for walkthrough inspection."
        )
    # Also compute a strictly labeled CPCB-scale equivalent for modeled hourly data or demo fixtures.
    cpcb_indicative = compute_cpcb_aqi(rolling, averaging_eligible=True)
    nowcast_pm25 = compute_us_epa_nowcast_pm25(
        [p.pm25_ugm3 for p in sorted(history, key=lambda pt: pt.forecast_for)]
        + ([obs.pm25_ugm3] if obs.pm25_ugm3 is not None else [])
    )
    us_epa = compute_us_epa_aqi(current_pollutants, nowcast_pm25=nowcast_pm25)
    who_exceedances = evaluate_who_exceedances(current_pollutants)
    freshness = evaluate_freshness(obs.observed_at, stale_threshold_minutes=stale_minutes)

    if obs.is_demo:
        cpcb_indicative_label = "Demo fixture, CPCB scale"
        us_epa_label = "Demo fixture, US EPA 2024 scale"
    elif cpcb_official["eligible"]:
        cpcb_indicative_label = "Measured, CPCB India NAQI (24h station)"
        us_epa_label = "Measured, US EPA 2024 scale"
    else:
        cpcb_indicative_label = "Model estimate, CPCB scale equivalent"
        us_epa_label = (
            "Measured, US EPA 2024 scale"
            if obs.data_kind == "station_measurement"
            else "Model estimate, US EPA 2024 scale"
        )

    return {
        "provider": obs.provider,
        "provider_label": obs.provider_label,
        "data_kind": obs.data_kind,
        "is_demo": obs.is_demo,
        "location_label": obs.location_label,
        "station_name": obs.station_name,
        "latitude": obs.latitude,
        "longitude": obs.longitude,
        "observed_at": freshness["observed_at"],
        "fetched_at": obs.fetched_at.astimezone(timezone.utc).isoformat(),
        "freshness": freshness,
        "attribution": obs.attribution,
        "license_name": obs.license_name,
        "averaging_basis": obs.averaging_basis,
        "pollutants": {
            "pm25": {"value": obs.pm25_ugm3, "unit": "ug/m3", "label": "PM2.5"},
            "pm10": {"value": obs.pm10_ugm3, "unit": "ug/m3", "label": "PM10"},
            "no2": {"value": obs.no2_ugm3, "unit": "ug/m3", "label": "NO2"},
            "o3": {"value": obs.o3_ugm3, "unit": "ug/m3", "label": "O3"},
            "so2": {"value": obs.so2_ugm3, "unit": "ug/m3", "label": "SO2"},
            "co": {"value": obs.co_mgm3, "unit": "mg/m3", "label": "CO"},
            "nh3": {"value": obs.nh3_ugm3, "unit": "ug/m3", "label": "NH3"},
        },
        "indices": {
            "cpcb_official": {
                **cpcb_official,
                "completeness_check": {
                    "eligible": bool(cpcb_official.get("eligible")),
                    "pollutants_present": sum(1 for v in rolling.values() if isinstance(v, (int, float)) and v is not None) - 1,
                    "hours_in_24h_window": int(rolling.get("hours_in_24h_window") or 0),
                    "requirement": "3+ pollutants including PM2.5 or PM10 across 16+ of 24h from a physical monitoring station",
                },
            },
            "cpcb_indicative": {
                **cpcb_indicative,
                "is_official_station_index": cpcb_official["eligible"],
                "averaging_window_basis": "24-hour trailing mean (PM2.5/PM10/NO2/SO2), 8-hour (O3/CO)",
                "label": cpcb_indicative_label,
            },
            "us_epa": {
                **us_epa,
                "averaging_window_basis": (
                    "12-hour NowCast PM2.5 + 1-hour gases (US EPA 2024 breakpoints)"
                    if nowcast_pm25 is not None
                    else "1-hour instantaneous snapshot (US EPA May 2024 breakpoints)"
                ),
                "label": us_epa_label,
            },
            "provider_reported": {
                "us_aqi": obs.provider_us_aqi,
                "us_aqi_category": categorize_us_aqi_value(obs.provider_us_aqi),
                "european_aqi": obs.provider_european_aqi,
            },
        },
        "who_2021_exceedances": who_exceedances,
        "atmospheric_boundary": obs.raw_metadata.get("atmospheric_boundary") if isinstance(obs.raw_metadata, dict) else None,
        "weather": {
            "temperature_c": obs.temperature_c,
            "humidity_pct": obs.humidity_pct,
            "wind_speed_kmh": obs.wind_speed_kmh,
            "wind_direction_deg": obs.wind_direction_deg,
            "summary": obs.weather_summary,
            "atmospheric_boundary": obs.raw_metadata.get("atmospheric_boundary") if isinstance(obs.raw_metadata, dict) else None,
            "relevance_note": (
                "Calm winds and low planetary boundary layer height trap ground-level pollution near the surface during winter nights, "
                "though weather alone does not directly measure pollutant emissions or personal exposure."
            ),
        },
        "limitations": obs.limitations,
    }


def _serialize_series_points(points: list[NormalizedForecastPoint], data_kind: str, provider_label: str) -> list[dict[str, Any]]:
    serialized = []
    for p in points:
        cpcb_pt = compute_cpcb_aqi(
            {"pm25": p.pm25_ugm3, "pm10": p.pm10_ugm3, "no2": p.no2_ugm3, "o3": p.o3_ugm3, "so2": p.so2_ugm3, "co": p.co_mgm3},
            averaging_eligible=True,
        )
        us_pt = compute_us_epa_aqi(
            {"pm25": p.pm25_ugm3, "pm10": p.pm10_ugm3, "no2": p.no2_ugm3, "o3": p.o3_ugm3, "so2": p.so2_ugm3, "co": p.co_mgm3}
        )
        serialized.append(
            {
                "timestamp": p.forecast_for.astimezone(timezone.utc).isoformat(),
                "pm25_ugm3": p.pm25_ugm3,
                "pm10_ugm3": p.pm10_ugm3,
                "no2_ugm3": p.no2_ugm3,
                "o3_ugm3": p.o3_ugm3,
                "so2_ugm3": p.so2_ugm3,
                "co_mgm3": p.co_mgm3,
                "cpcb_indicative_aqi": cpcb_pt.get("aqi"),
                "cpcb_category": categorize_cpcb_value(cpcb_pt.get("aqi")),
                "us_aqi": p.us_aqi_provider or us_pt.get("aqi"),
                "european_aqi": p.european_aqi_provider,
                "temperature_c": p.temperature_c,
                "humidity_pct": p.humidity_pct,
                "wind_speed_kmh": p.wind_speed_kmh,
                "data_kind": data_kind,
                "provider_label": provider_label,
            }
        )
    return serialized


def _serialize_station(st: NormalizedStation) -> dict[str, Any]:
    cpcb_st = compute_cpcb_aqi(
        {"pm25": st.pm25_ugm3, "pm10": st.pm10_ugm3, "no2": st.no2_ugm3, "o3": st.o3_ugm3, "so2": st.so2_ugm3, "co": st.co_mgm3},
        averaging_eligible=True,
    )
    us_st = compute_us_epa_aqi(
        {"pm25": st.pm25_ugm3, "pm10": st.pm10_ugm3, "no2": st.no2_ugm3, "o3": st.o3_ugm3, "so2": st.so2_ugm3, "co": st.co_mgm3}
    )
    return {
        "provider": st.provider,
        "external_station_id": st.external_station_id,
        "name": st.name,
        "city": st.city,
        "country_code": st.country_code,
        "latitude": st.latitude,
        "longitude": st.longitude,
        "data_kind": st.data_kind,
        "attribution": st.attribution,
        "license_name": st.license_name,
        "last_seen_at": st.last_seen_at.astimezone(timezone.utc).isoformat() if st.last_seen_at else None,
        "pm25_ugm3": st.pm25_ugm3,
        "pm10_ugm3": st.pm10_ugm3,
        "no2_ugm3": st.no2_ugm3,
        "o3_ugm3": st.o3_ugm3,
        "so2_ugm3": st.so2_ugm3,
        "co_mgm3": st.co_mgm3,
        "cpcb_indicative_aqi": cpcb_st.get("aqi"),
        "us_aqi": us_st.get("aqi"),
        "note": st.note,
    }


async def get_environmental_bundle(
    latitude: float,
    longitude: float,
    location_label: str,
    demo_mode: bool = False,
    force_refresh: bool = False,
) -> dict[str, Any]:
    """Fetch complete, provenance-preserving environmental bundle for a coordinate."""
    settings = get_settings()
    if demo_mode and not settings.demo_mode_allowed:
        demo_mode = False

    cache_key = (round(latitude, 2), round(longitude, 2), demo_mode)
    now_mono = time.monotonic()
    if not force_refresh and cache_key in _CACHE:
        cached_at, cached_payload = _CACHE[cache_key]
        if (now_mono - cached_at) < CACHE_TTL_SECONDS:
            return cached_payload

    provider_status = {
        "open_meteo": {"configured": True, "role": "modeled_forecast_and_weather", "status": "standby"},
        "openaq": {"configured": is_openaq_configured(), "role": "physical_station_measurements", "status": "unconfigured" if not is_openaq_configured() else "standby"},
        "cpcb_datagovin": {"configured": is_cpcb_configured(), "role": "india_cpcb_caaqms_stations", "status": "unconfigured" if not is_cpcb_configured() else "standby"},
        "purpleair": {"configured": is_purpleair_configured(), "role": "community_sensors", "status": "unconfigured" if not is_purpleair_configured() else "standby"},
        "nasa_firms": {"configured": is_firms_configured(), "role": "satellite_fire_hotspots", "status": "unconfigured" if not is_firms_configured() else "standby"},
    }

    if demo_mode:
        bundle = get_demo_bundle(latitude, longitude, location_label)
        obs = bundle["observation"]
        result = {
            "available": True,
            "mode": "demo",
            "current": _serialize_observation(obs, bundle["history"], settings.stale_data_threshold_minutes),
            "station_observation": None,
            "history": _serialize_series_points(bundle["history"], "demo_fixture", "ClearAir AI Demo Fixture"),
            "forecast": _serialize_series_points(bundle["forecast"], "demo_fixture", "ClearAir AI Demo Fixture"),
            "stations": [_serialize_station(s) for s in bundle["stations"]],
            "provider_status": {**provider_status, "demo_fixture": {"configured": True, "status": "active"}},
            "unavailable_reason": None,
        }
        _CACHE[cache_key] = (now_mono, result)
        return result

    # Live path: Query Open-Meteo (modeled + weather) and any configured station/sensor networks in parallel.
    city_hint = location_label.split(",")[0].strip() if location_label else ""
    om_task = fetch_open_meteo_current_and_series(latitude, longitude, location_label)
    oaq_task = fetch_openaq_nearby_stations(latitude, longitude) if is_openaq_configured() else _empty_list()
    cpcb_task = fetch_cpcb_stations_by_city(city_hint) if (is_cpcb_configured() and city_hint) else _empty_list()
    pa_task = fetch_purpleair_nearby_sensors(latitude, longitude) if is_purpleair_configured() else _empty_list()
    firms_task = fetch_firms_hotspots_nearby(latitude, longitude)

    om_res, oaq_res, cpcb_res, pa_res, firms_res = await asyncio.gather(
        om_task, oaq_task, cpcb_task, pa_task, firms_task, return_exceptions=True
    )
    firms_payload = (
        firms_res
        if not isinstance(firms_res, Exception) and isinstance(firms_res, dict)
        else {
            "configured": is_firms_configured(),
            "env_var": "FIRMS_MAP_KEY",
            "source": "NASA FIRMS (VIIRS SNPP NRT)",
            "count": 0,
            "hotspots": [],
            "disclaimer": "Satellite fire hotspot detections only; not a measure of contribution to local PM2.5.",
            "note": "NASA FIRMS unavailable right now.",
        }
    )
    if is_firms_configured():
        provider_status["nasa_firms"]["status"] = "ok" if not isinstance(firms_res, Exception) else "error"

    stations: list[NormalizedStation] = []
    if not isinstance(cpcb_res, Exception):
        stations.extend(cpcb_res)
        if is_cpcb_configured():
            provider_status["cpcb_datagovin"]["status"] = "ok" if cpcb_res else "no_coverage"
    else:
        provider_status["cpcb_datagovin"]["status"] = "error"

    if not isinstance(oaq_res, Exception):
        stations.extend(oaq_res)
        if is_openaq_configured():
            provider_status["openaq"]["status"] = "ok" if oaq_res else "no_coverage"
    else:
        provider_status["openaq"]["status"] = "error"

    if not isinstance(pa_res, Exception):
        stations.extend(pa_res)
        if is_purpleair_configured():
            provider_status["purpleair"]["status"] = "ok" if pa_res else "no_coverage"
    else:
        provider_status["purpleair"]["status"] = "error"

    station_obs_serialized = None
    physical_stations = [s for s in stations if s.data_kind == "station_measurement" and (s.pm25_ugm3 is not None or s.pm10_ugm3 is not None)]
    if physical_stations:
        st_obs = station_to_observation(physical_stations[0], location_label)
        station_obs_serialized = _serialize_observation(st_obs, [], settings.stale_data_threshold_minutes)

    if isinstance(om_res, Exception):
        logger.warning("Open-Meteo live bundle error for (%.2f, %.2f): %s", latitude, longitude, om_res)
        provider_status["open_meteo"]["status"] = "error"
        provider_status["open_meteo"]["detail"] = f"{type(om_res).__name__}: {str(om_res)[:160]}"
        if station_obs_serialized:
            result = {
                "available": True,
                "mode": "live",
                "current": station_obs_serialized,
                "station_observation": station_obs_serialized,
                "history": [],
                "forecast": [],
                "stations": [_serialize_station(s) for s in stations],
                "provider_status": provider_status,
                "unavailable_reason": None,
            }
            _CACHE[cache_key] = (now_mono, result)
            return result

        last_live = _LAST_GOOD_LIVE.get((round(latitude, 2), round(longitude, 2)))
        if last_live and last_live.get("current"):
            stale_copy = dict(last_live)
            stale_copy["provider_status"] = provider_status
            return stale_copy

        db_fallback = _load_last_db_live_observation(
            latitude, longitude, location_label, settings.stale_data_threshold_minutes
        )
        if db_fallback:
            return {
                "available": True,
                "mode": "live",
                "current": db_fallback,
                "station_observation": None,
                "history": [],
                "forecast": [],
                "stations": [_serialize_station(s) for s in stations],
                "firms": firms_payload,
                "provider_status": provider_status,
                "unavailable_reason": None,
            }

        return {
            "available": False,
            "mode": "live",
            "current": None,
            "station_observation": None,
            "history": [],
            "forecast": [],
            "stations": [],
            "provider_status": provider_status,
            "unavailable_reason": (
                "Live environmental providers could not be reached right now. "
                "You can retry, choose another location, or explicitly switch to Demo Mode to explore sample data."
            ),
        }

    provider_status["open_meteo"]["status"] = "ok"
    obs = om_res["observation"]
    history = om_res["history"]
    forecast = om_res["forecast"]

    # Preserve strict separation: modeled primary card vs separate physical station observation if available.
    current_serialized = _serialize_observation(obs, history, settings.stale_data_threshold_minutes)
    _persist_live_observation(obs, current_serialized)
    result = {
        "available": True,
        "mode": "live",
        "current": current_serialized,
        "station_observation": station_obs_serialized,
        "history": _serialize_series_points(history, "modeled_forecast", "Open-Meteo CAMS (Historical Model)"),
        "forecast": _serialize_series_points(forecast, "modeled_forecast", "Open-Meteo CAMS (Forecast Model)"),
        "stations": [_serialize_station(s) for s in stations],
        "firms": firms_payload,
        "provider_status": provider_status,
        "unavailable_reason": None,
    }
    _CACHE[cache_key] = (now_mono, result)
    _LAST_GOOD_LIVE[(round(latitude, 2), round(longitude, 2))] = result
    return result


def _persist_live_observation(obs: NormalizedObservation, serialized: dict[str, Any]) -> None:
    """Persist live non-demo environmental observations for authentic 7d and 30d history analytics."""
    if obs.is_demo or obs.data_kind == "demo_fixture":
        return
    try:
        from sqlalchemy import select
        obs_utc = obs.observed_at.astimezone(timezone.utc) if obs.observed_at.tzinfo else obs.observed_at.replace(tzinfo=timezone.utc)
        lat_r = round(obs.latitude, 2)
        lon_r = round(obs.longitude, 2)
        cpcb_block = serialized["indices"]["cpcb_official"] if serialized["indices"]["cpcb_official"]["eligible"] else serialized["indices"]["cpcb_indicative"]
        us_block = serialized["indices"]["us_epa"]

        with SessionLocal() as db:
            existing = db.scalar(
                select(AirQualityObservation).where(
                    AirQualityObservation.provider == obs.provider,
                    AirQualityObservation.latitude >= lat_r - 0.02,
                    AirQualityObservation.latitude <= lat_r + 0.02,
                    AirQualityObservation.longitude >= lon_r - 0.02,
                    AirQualityObservation.longitude <= lon_r + 0.02,
                    AirQualityObservation.observed_at == obs_utc,
                )
            )
            if existing:
                return
            db.add(
                AirQualityObservation(
                    provider=obs.provider,
                    data_kind=obs.data_kind,
                    location_label=obs.location_label[:160],
                    latitude=lat_r,
                    longitude=lon_r,
                    observed_at=obs_utc,
                    pm25_ugm3=obs.pm25_ugm3,
                    pm10_ugm3=obs.pm10_ugm3,
                    no2_ugm3=obs.no2_ugm3,
                    o3_ugm3=obs.o3_ugm3,
                    so2_ugm3=obs.so2_ugm3,
                    co_mgm3=obs.co_mgm3,
                    nh3_ugm3=obs.nh3_ugm3,
                    pb_ugm3=obs.pb_ugm3,
                    cpcb_aqi=cpcb_block.get("aqi"),
                    cpcb_category=cpcb_block.get("category"),
                    us_aqi=us_block.get("aqi"),
                    us_category=us_block.get("category"),
                    dominant_pollutant=cpcb_block.get("dominant_pollutant"),
                    temperature_c=obs.temperature_c,
                    humidity_pct=obs.humidity_pct,
                    wind_speed_kmh=obs.wind_speed_kmh,
                    wind_direction_deg=obs.wind_direction_deg,
                    weather_summary=obs.weather_summary,
                )
            )
            db.commit()
    except Exception:
        # Persistence failure must never block returning live telemetry
        pass


def _load_last_db_live_observation(
    latitude: float,
    longitude: float,
    location_label: str,
    stale_threshold_minutes: int,
) -> Optional[dict[str, Any]]:
    """Load the most recent real persisted observation from DB when live upstream blips after a restart."""
    try:
        from sqlalchemy import select
        lat_r = round(latitude, 2)
        lon_r = round(longitude, 2)
        with SessionLocal() as db:
            row = db.scalar(
                select(AirQualityObservation)
                .where(
                    AirQualityObservation.data_kind != "demo_fixture",
                    AirQualityObservation.latitude >= lat_r - 0.15,
                    AirQualityObservation.latitude <= lat_r + 0.15,
                    AirQualityObservation.longitude >= lon_r - 0.15,
                    AirQualityObservation.longitude <= lon_r + 0.15,
                )
                .order_by(AirQualityObservation.observed_at.desc())
                .limit(1)
            )
            if not row:
                return None
            obs_utc = row.observed_at.astimezone(timezone.utc) if row.observed_at.tzinfo else row.observed_at.replace(tzinfo=timezone.utc)
            obs = NormalizedObservation(
                provider=row.provider,
                provider_label="Open-Meteo Air Quality (Cached Live Observation)",
                data_kind=row.data_kind if row.data_kind in ("station_measurement", "community_sensor", "modeled_forecast") else "modeled_forecast",
                is_demo=False,
                location_label=row.location_label or location_label,
                station_name=None,
                latitude=row.latitude,
                longitude=row.longitude,
                observed_at=obs_utc,
                fetched_at=datetime.now(timezone.utc),
                pm25_ugm3=row.pm25_ugm3,
                pm10_ugm3=row.pm10_ugm3,
                no2_ugm3=row.no2_ugm3,
                o3_ugm3=row.o3_ugm3,
                so2_ugm3=row.so2_ugm3,
                co_mgm3=row.co_mgm3,
                nh3_ugm3=row.nh3_ugm3,
                pb_ugm3=row.pb_ugm3,
                temperature_c=row.temperature_c,
                humidity_pct=row.humidity_pct,
                wind_speed_kmh=row.wind_speed_kmh,
                wind_direction_deg=row.wind_direction_deg,
                weather_summary=row.weather_summary,
                source_url="https://open-meteo.com/en/docs/air-quality-api",
                attribution="Air quality and weather data by Open-Meteo.com (CC BY 4.0) - last saved live reading",
                averaging_basis="cached_last_live_observation",
            )
            return _serialize_observation(obs, [], stale_threshold_minutes)
    except Exception:
        return None


async def _empty_list() -> list:
    return []
