"""OpenAQ v3 API adapter for physical monitoring station measurements.

Reference: https://docs.openaq.org/
Requires OPENAQ_API_KEY sent via `X-API-Key` HTTP header.
When unconfigured, reports disabled status transparently and never fabricates stations.
"""

from __future__ import annotations

from datetime import datetime, timezone
from typing import Any, Optional

import httpx

from app.config import get_settings
from app.providers.base import NormalizedObservation, NormalizedStation

OPENAQ_BASE_URL = "https://api.openaq.org/v3"


def is_openaq_configured() -> bool:
    return bool(get_settings().openaq_api_key.strip())


async def fetch_openaq_nearby_stations(
    latitude: float,
    longitude: float,
    radius_meters: int = 25000,
    limit: int = 12,
) -> list[NormalizedStation]:
    settings = get_settings()
    api_key = settings.openaq_api_key.strip()
    if not api_key:
        return []

    headers = {"X-API-Key": api_key, "Accept": "application/json"}
    params = {
        "coordinates": f"{latitude},{longitude}",
        "radius": min(max(radius_meters, 1000), 25000),
        "limit": limit,
    }
    async with httpx.AsyncClient(timeout=12.0) as client:
        resp = await client.get(f"{OPENAQ_BASE_URL}/locations", params=params, headers=headers)
        resp.raise_for_status()
        data = resp.json()

        stations: list[NormalizedStation] = []
        for loc in data.get("results", []) or []:
            coords = loc.get("coordinates") or {}
            lat = coords.get("latitude")
            lon = coords.get("longitude")
            if lat is None or lon is None:
                continue

            loc_id = str(loc.get("id"))
            latest_vals: dict[str, float] = {}
            sensor_map: dict[int, str] = {}
            for s in loc.get("sensors", []) or []:
                param = (s.get("parameter") or {}).get("name")
                if s.get("id") and param:
                    sensor_map[int(s["id"])] = str(param).lower()

            last_seen = None
            try:
                l_resp = await client.get(f"{OPENAQ_BASE_URL}/locations/{loc_id}/latest", headers=headers)
                if l_resp.status_code == 200:
                    for m in l_resp.json().get("results", []) or []:
                        sid = m.get("sensorsId")
                        val = m.get("value")
                        pname = sensor_map.get(int(sid)) if sid else None
                        if pname and val is not None:
                            latest_vals[pname] = float(val)
                        dt_utc = (m.get("datetime") or {}).get("utc")
                        if dt_utc:
                            parsed = datetime.fromisoformat(dt_utc.replace("Z", "+00:00"))
                            if last_seen is None or parsed > last_seen:
                                last_seen = parsed
            except Exception:
                pass

            country_info = loc.get("country") or {}
            provider_info = loc.get("provider") or {}
            stations.append(
                NormalizedStation(
                    provider="openaq",
                    external_station_id=loc_id,
                    name=loc.get("name") or f"OpenAQ Station {loc_id}",
                    city=loc.get("locality"),
                    country_code=country_info.get("code"),
                    latitude=float(lat),
                    longitude=float(lon),
                    data_kind="station_measurement",
                    attribution=f"OpenAQ v3 ({provider_info.get('name', 'Upstream network')})",
                    license_name="OpenAQ / Upstream station licenses",
                    last_seen_at=last_seen,
                    pm25_ugm3=latest_vals.get("pm25"),
                    pm10_ugm3=latest_vals.get("pm10"),
                    no2_ugm3=latest_vals.get("no2"),
                    o3_ugm3=latest_vals.get("o3"),
                    so2_ugm3=latest_vals.get("so2"),
                    co_mgm3=round(latest_vals["co"] / 1000.0, 3) if "co" in latest_vals else None,
                )
            )
    return stations


def station_to_observation(station: NormalizedStation, location_label: str) -> NormalizedObservation:
    return NormalizedObservation(
        provider=station.provider,
        provider_label=f"{station.provider.upper()} Station ({station.name})",
        data_kind=station.data_kind,
        is_demo=False,
        location_label=location_label,
        latitude=station.latitude,
        longitude=station.longitude,
        observed_at=station.last_seen_at or datetime.now(timezone.utc),
        fetched_at=datetime.now(timezone.utc),
        attribution=station.attribution,
        license_name=station.license_name,
        station_name=station.name,
        averaging_basis="latest_station_reporting",
        pm25_ugm3=station.pm25_ugm3,
        pm10_ugm3=station.pm10_ugm3,
        no2_ugm3=station.no2_ugm3,
        o3_ugm3=station.o3_ugm3,
        so2_ugm3=station.so2_ugm3,
        co_mgm3=station.co_mgm3,
        limitations=[
            "Latest station reporting reflects the station's most recent sensor interval; official CPCB daily AQI requires verified 24-hour / 8-hour averages."
        ],
    )
