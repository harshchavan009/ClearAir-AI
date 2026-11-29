"""Open-Meteo live provider (Air Quality CAMS + Weather + Geocoding).

Free for non-commercial use under CC BY 4.0 license (attribution required:
"Air quality and weather data by Open-Meteo.com").
All air quality values from Open-Meteo are modeled atmospheric estimates/forecasts,
never direct ground monitoring station measurements.
"""

from __future__ import annotations

import asyncio
import logging
from datetime import datetime, timezone
from typing import Any, Optional

import httpx

from app.providers.base import NormalizedForecastPoint, NormalizedObservation

logger = logging.getLogger("clearair.open_meteo")

OPEN_METEO_AQ_URL = "https://air-quality-api.open-meteo.com/v1/air-quality"
OPEN_METEO_WEATHER_URL = "https://api.open-meteo.com/v1/forecast"
OPEN_METEO_GEOCODE_URL = "https://geocoding-api.open-meteo.com/v1/search"
OPEN_METEO_HEADERS = {"User-Agent": "ClearAirAI/1.0 (+https://github.com/harshchavan009/ClearAir-AI)"}

WMO_WEATHER_CODES: dict[int, str] = {
    0: "Clear sky",
    1: "Mainly clear",
    2: "Partly cloudy",
    3: "Overcast",
    45: "Fog",
    48: "Depositing rime fog",
    51: "Light drizzle",
    53: "Moderate drizzle",
    55: "Dense drizzle",
    61: "Slight rain",
    63: "Moderate rain",
    65: "Heavy rain",
    71: "Slight snow",
    80: "Rain showers",
    95: "Thunderstorm",
}


async def search_locations_open_meteo(query: str, count: int = 8, language: str = "en") -> list[dict[str, Any]]:
    """Search global cities and towns using Open-Meteo Geocoding API with requested locale fallback."""
    safe_lang = language.split("-")[0].lower() if language else "en"
    params = {"name": query.strip(), "count": count, "language": safe_lang, "format": "json"}
    async with httpx.AsyncClient(timeout=10.0) as client:
        resp = await client.get(OPEN_METEO_GEOCODE_URL, params=params)
        if resp.status_code != 200 and safe_lang != "en":
            params["language"] = "en"
            resp = await client.get(OPEN_METEO_GEOCODE_URL, params=params)
        resp.raise_for_status()
        payload = resp.json()

    results = []
    for item in payload.get("results", []) or []:
        admin = item.get("admin1") or ""
        country = item.get("country") or ""
        label_parts = [item.get("name", ""), admin, country]
        display = ", ".join([p for p in label_parts if p])
        results.append(
            {
                "name": item.get("name"),
                "city": item.get("name"),
                "state_region": admin or None,
                "country": country,
                "country_code": (item.get("country_code") or "XX").upper(),
                "latitude": float(item["latitude"]),
                "longitude": float(item["longitude"]),
                "timezone": item.get("timezone") or "UTC",
                "display_label": display,
                "source": "Open-Meteo Geocoding API",
            }
        )
    return results


def _parse_iso_utc(raw: str) -> datetime:
    if raw.endswith("Z"):
        raw = raw[:-1] + "+00:00"
    dt = datetime.fromisoformat(raw)
    if dt.tzinfo is None:
        return dt.replace(tzinfo=timezone.utc)
    return dt.astimezone(timezone.utc)


async def fetch_open_meteo_current_and_series(
    latitude: float,
    longitude: float,
    location_label: str,
    past_days: int = 2,
    forecast_days: int = 4,
) -> dict[str, Any]:
    """Fetch live modeled air quality + current/hourly weather from Open-Meteo."""
    aq_params = {
        "latitude": latitude,
        "longitude": longitude,
        "current": "pm10,pm2_5,carbon_monoxide,nitrogen_dioxide,sulphur_dioxide,ozone,ammonia,dust,aerosol_optical_depth,uv_index,us_aqi,european_aqi",
        "hourly": "pm10,pm2_5,carbon_monoxide,nitrogen_dioxide,sulphur_dioxide,ozone,us_aqi,european_aqi",
        "past_days": past_days,
        "forecast_days": forecast_days,
        "timezone": "UTC",
    }
    weather_params = {
        "latitude": latitude,
        "longitude": longitude,
        "current": "temperature_2m,relative_humidity_2m,wind_speed_10m,wind_direction_10m,weather_code",
        "hourly": "temperature_2m,relative_humidity_2m,wind_speed_10m,boundary_layer_height,temperature_850hPa",
        "past_days": past_days,
        "forecast_days": forecast_days,
        "timezone": "UTC",
    }

    async with httpx.AsyncClient(timeout=20.0, headers=OPEN_METEO_HEADERS) as client:
        aq_data: Optional[dict[str, Any]] = None
        last_exc: Optional[Exception] = None
        for attempt, params_variant in enumerate(
            (
                aq_params,
                {
                    "latitude": latitude,
                    "longitude": longitude,
                    "current": "pm10,pm2_5,carbon_monoxide,nitrogen_dioxide,sulphur_dioxide,ozone,us_aqi,european_aqi",
                    "hourly": "pm10,pm2_5,carbon_monoxide,nitrogen_dioxide,sulphur_dioxide,ozone,us_aqi,european_aqi",
                    "forecast_days": 2,
                    "timezone": "UTC",
                },
            )
        ):
            try:
                aq_resp = await client.get(OPEN_METEO_AQ_URL, params=params_variant)
                aq_resp.raise_for_status()
                aq_data = aq_resp.json()
                break
            except Exception as exc:
                last_exc = exc
                logger.warning("Open-Meteo AQ attempt %d failed: %s", attempt + 1, exc)
                if attempt == 0:
                    await asyncio.sleep(0.5)

        if aq_data is None:
            assert last_exc is not None
            raise last_exc

        w_data: dict[str, Any] = {}
        try:
            w_resp = await client.get(OPEN_METEO_WEATHER_URL, params=weather_params)
            w_resp.raise_for_status()
            w_data = w_resp.json()
        except Exception as w_exc:
            # Weather / boundary-layer enrichment is optional; never drop live AQI on weather 429/timeout.
            logger.warning("Open-Meteo weather optional fetch failed: %s", w_exc)

    cur_aq = aq_data.get("current", {}) or {}
    cur_w = w_data.get("current", {}) or {}

    observed_raw = cur_aq.get("time") or cur_w.get("time")
    observed_at = _parse_iso_utc(observed_raw) if observed_raw else datetime.now(timezone.utc)

    # Open-Meteo carbon_monoxide is returned in ug/m3; convert to mg/m3 (divide by 1000).
    co_ugm3 = cur_aq.get("carbon_monoxide")
    co_mgm3 = round(float(co_ugm3) / 1000.0, 3) if co_ugm3 is not None else None

    w_code = cur_w.get("weather_code")
    w_summary = WMO_WEATHER_CODES.get(int(w_code), "Atmospheric conditions") if w_code is not None else None

    aq_hourly = aq_data.get("hourly", {}) or {}
    w_hourly = w_data.get("hourly", {}) or {}
    times = aq_hourly.get("time", []) or []

    # Resolve nearest-hour boundary-layer height & temperature_850hPa for real thermal inversion indicator
    blh_m: Optional[float] = None
    t850_c: Optional[float] = None
    w_times_list = w_hourly.get("time", []) or []
    cur_hour_prefix = (cur_w.get("time") or cur_aq.get("time") or "")[:13]
    match_idx = next((i for i, wt in enumerate(w_times_list) if str(wt).startswith(cur_hour_prefix)), None)
    if match_idx is None and w_times_list:
        match_idx = len(w_times_list) // 2
    if match_idx is not None:
        blh_m = _opt_float(_idx(w_hourly, "boundary_layer_height", match_idx))
        t850_c = _opt_float(_idx(w_hourly, "temperature_850hPa", match_idx))

    temp_2m_c = _opt_float(cur_w.get("temperature_2m"))
    inv_delta = round(t850_c - temp_2m_c, 2) if (t850_c is not None and temp_2m_c is not None) else None
    if blh_m is not None:
        if blh_m < 250 or (inv_delta is not None and inv_delta >= 0):
            inv_risk = "high"
        elif blh_m < 650:
            inv_risk = "moderate"
        else:
            inv_risk = "low"
    else:
        inv_risk = "unknown"

    obs = NormalizedObservation(
        provider="open_meteo",
        provider_label="Open-Meteo Air Quality (Copernicus CAMS)",
        data_kind="modeled_forecast",
        is_demo=False,
        location_label=location_label,
        latitude=float(aq_data.get("latitude", latitude)),
        longitude=float(aq_data.get("longitude", longitude)),
        observed_at=observed_at,
        fetched_at=datetime.now(timezone.utc),
        attribution="Air quality and weather data by Open-Meteo.com (Copernicus CAMS)",
        license_name="CC BY 4.0 (Non-commercial free tier)",
        station_name=None,
        averaging_basis="hourly_modeled_grid_estimate",
        pm25_ugm3=_opt_float(cur_aq.get("pm2_5")),
        pm10_ugm3=_opt_float(cur_aq.get("pm10")),
        no2_ugm3=_opt_float(cur_aq.get("nitrogen_dioxide")),
        o3_ugm3=_opt_float(cur_aq.get("ozone")),
        so2_ugm3=_opt_float(cur_aq.get("sulphur_dioxide")),
        co_mgm3=co_mgm3,
        nh3_ugm3=_opt_float(cur_aq.get("ammonia")),
        temperature_c=temp_2m_c,
        humidity_pct=_opt_float(cur_w.get("relative_humidity_2m")),
        wind_speed_kmh=_opt_float(cur_w.get("wind_speed_10m")),
        wind_direction_deg=_opt_float(cur_w.get("wind_direction_10m")),
        weather_summary=w_summary,
        provider_us_aqi=_opt_int(cur_aq.get("us_aqi")),
        provider_european_aqi=_opt_int(cur_aq.get("european_aqi")),
        limitations=[
            "Values come from Copernicus CAMS atmospheric grid modeling (~10-40 km spatial resolution), not a physical ground monitor.",
            "Hourly modeled snapshots do not meet CPCB 24-hour station averaging requirements for an official CPCB NAQI.",
        ],
        raw_metadata={
            "elevation": aq_data.get("elevation"),
            "generationtime_ms": aq_data.get("generationtime_ms"),
            "atmospheric_boundary": {
                "boundary_layer_height_m": blh_m,
                "temperature_2m_c": temp_2m_c,
                "temperature_850hpa_c": t850_c,
                "inversion_delta_c": inv_delta,
                "inversion_risk": inv_risk,
                "dust_ugm3": _opt_float(cur_aq.get("dust")),
                "aerosol_optical_depth": _opt_float(cur_aq.get("aerosol_optical_depth")),
                "uv_index": _opt_float(cur_aq.get("uv_index")),
                "source": "Open-Meteo Weather & CAMS (Model estimate)",
            },
        },
    )

    w_by_time: dict[str, tuple[Optional[float], Optional[float], Optional[float]]] = {}
    w_times = w_hourly.get("time", []) or []
    temps = w_hourly.get("temperature_2m", []) or []
    hums = w_hourly.get("relative_humidity_2m", []) or []
    winds = w_hourly.get("wind_speed_10m", []) or []
    for idx, t in enumerate(w_times):
        w_by_time[t] = (
            _opt_float(temps[idx] if idx < len(temps) else None),
            _opt_float(hums[idx] if idx < len(hums) else None),
            _opt_float(winds[idx] if idx < len(winds) else None),
        )

    now_utc = datetime.now(timezone.utc)
    history_points: list[NormalizedForecastPoint] = []
    forecast_points: list[NormalizedForecastPoint] = []

    for idx, t in enumerate(times):
        dt = _parse_iso_utc(t)
        co_raw = _idx(aq_hourly, "carbon_monoxide", idx)
        temp, hum, wind = w_by_time.get(t, (None, None, None))
        pt = NormalizedForecastPoint(
            forecast_for=dt,
            pm25_ugm3=_opt_float(_idx(aq_hourly, "pm2_5", idx)),
            pm10_ugm3=_opt_float(_idx(aq_hourly, "pm10", idx)),
            no2_ugm3=_opt_float(_idx(aq_hourly, "nitrogen_dioxide", idx)),
            o3_ugm3=_opt_float(_idx(aq_hourly, "ozone", idx)),
            so2_ugm3=_opt_float(_idx(aq_hourly, "sulphur_dioxide", idx)),
            co_mgm3=round(float(co_raw) / 1000.0, 3) if co_raw is not None else None,
            us_aqi_provider=_opt_int(_idx(aq_hourly, "us_aqi", idx)),
            european_aqi_provider=_opt_int(_idx(aq_hourly, "european_aqi", idx)),
            temperature_c=temp,
            humidity_pct=hum,
            wind_speed_kmh=wind,
        )
        if dt <= now_utc:
            history_points.append(pt)
        else:
            forecast_points.append(pt)

    return {
        "observation": obs,
        "history": history_points,
        "forecast": forecast_points,
    }


async def _gather_two(coro_a, coro_b):
    import asyncio
    return await asyncio.gather(coro_a, coro_b)


def _idx(mapping: dict[str, Any], key: str, idx: int) -> Any:
    arr = mapping.get(key)
    if not isinstance(arr, list) or idx >= len(arr):
        return None
    return arr[idx]


def _opt_float(val: Any) -> Optional[float]:
    if val is None:
        return None
    try:
        return round(float(val), 2)
    except (TypeError, ValueError):
        return None


def _opt_int(val: Any) -> Optional[int]:
    if val is None:
        return None
    try:
        return int(round(float(val)))
    except (TypeError, ValueError):
        return None
