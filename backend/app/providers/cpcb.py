"""Official India CPCB CAAQMS integration via data.gov.in Open Government Data API.

Resource ID: 3b01bcb8-0b14-4abf-b6f2-c1bfd384ba69
Reference: https://data.gov.in/resource/real-time-air-quality-index-various-locations
Never scrapes CPCB HTML pages or bypasses CAPTCHA/auth walls.
"""

from __future__ import annotations

from datetime import datetime, timezone
from typing import Any, Optional

import httpx

from app.config import get_settings
from app.providers.base import NormalizedStation

DATA_GOV_IN_RESOURCE_URL = "https://api.data.gov.in/resource/3b01bcb8-0b14-4abf-b6f2-c1bfd384ba69"


def is_cpcb_configured() -> bool:
    return bool(get_settings().data_gov_in_api_key.strip())


async def fetch_cpcb_stations_by_city(city: str, limit: int = 40) -> list[NormalizedStation]:
    api_key = get_settings().data_gov_in_api_key.strip()
    if not api_key or not city.strip():
        return []

    params = {
        "api-key": api_key,
        "format": "json",
        "limit": limit,
        "filters[city]": city.strip(),
    }
    async with httpx.AsyncClient(timeout=12.0) as client:
        resp = await client.get(DATA_GOV_IN_RESOURCE_URL, params=params)
        resp.raise_for_status()
        payload = resp.json()

    grouped: dict[str, dict[str, Any]] = {}
    for rec in payload.get("records", []) or []:
        station_name = rec.get("station") or "Unknown CPCB Station"
        lat = _to_float(rec.get("latitude"))
        lon = _to_float(rec.get("longitude"))
        if lat is None or lon is None:
            continue

        entry = grouped.setdefault(
            station_name,
            {
                "name": station_name,
                "city": rec.get("city"),
                "lat": lat,
                "lon": lon,
                "last_update": rec.get("last_update"),
                "pollutants": {},
            },
        )
        pid = (rec.get("pollutant_id") or "").upper()
        avg_val = _to_float(rec.get("pollutant_avg"))
        if pid and avg_val is not None:
            entry["pollutants"][pid] = avg_val

    stations: list[NormalizedStation] = []
    for sname, entry in grouped.items():
        p = entry["pollutants"]
        observed = _parse_cpcb_ts(entry.get("last_update"))
        stations.append(
            NormalizedStation(
                provider="cpcb_datagovin",
                external_station_id=f"cpcb:{sname}",
                name=sname,
                city=entry.get("city"),
                country_code="IN",
                latitude=entry["lat"],
                longitude=entry["lon"],
                data_kind="station_measurement",
                attribution="Central Pollution Control Board (CPCB) via data.gov.in OGD API",
                license_name="Government Open Data License - India (GODL)",
                last_seen_at=observed,
                pm25_ugm3=p.get("PM2.5"),
                pm10_ugm3=p.get("PM10"),
                no2_ugm3=p.get("NO2"),
                o3_ugm3=p.get("OZONE"),
                so2_ugm3=p.get("SO2"),
                co_mgm3=p.get("CO"),
            )
        )
    return stations


def _to_float(val: Any) -> Optional[float]:
    if val in (None, "", "NA", "na"):
        return None
    try:
        return float(val)
    except (TypeError, ValueError):
        return None


def _parse_cpcb_ts(raw: Optional[str]) -> datetime:
    if not raw:
        return datetime.now(timezone.utc)
    for fmt in ("%d-%m-%Y %H:%M:%S", "%Y-%m-%d %H:%M:%S"):
        try:
            # CPCB timestamps reflect IST (+05:30); convert cleanly to UTC.
            from datetime import timedelta
            dt = datetime.strptime(raw.strip(), fmt)
            ist = timezone(timedelta(hours=5, minutes=30))
            return dt.replace(tzinfo=ist).astimezone(timezone.utc)
        except ValueError:
            continue
    return datetime.now(timezone.utc)
