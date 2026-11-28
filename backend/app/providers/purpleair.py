"""PurpleAir v1 community sensor adapter with US EPA Barkjohn (2021) PM2.5 RH correction.

Reference: https://api.purpleair.com/ and Barkjohn et al. (2021) US EPA national correction:
PM2.5_corrected = 0.524 * PA_cf1 - 0.0862 * RH + 5.75 (clamped >= 0).
"""

from __future__ import annotations

from datetime import datetime, timezone
from typing import Optional

import httpx

from app.config import get_settings
from app.providers.base import NormalizedStation

PURPLEAIR_SENSORS_URL = "https://api.purpleair.com/v1/sensors"


def is_purpleair_configured() -> bool:
    return bool(get_settings().purpleair_api_key.strip())


def apply_epa_purpleair_correction(pm25_cf1: float, relative_humidity_pct: float) -> float:
    """Apply US EPA national correction equation (Barkjohn et al., 2021) to PurpleAir CF=1 PM2.5."""
    corrected = (0.524 * pm25_cf1) - (0.0862 * relative_humidity_pct) + 5.75
    return round(max(0.0, corrected), 2)


async def fetch_purpleair_nearby_sensors(
    latitude: float,
    longitude: float,
    delta_deg: float = 0.25,
) -> list[NormalizedStation]:
    api_key = get_settings().purpleair_api_key.strip()
    if not api_key:
        return []

    params = {
        "fields": "sensor_index,name,latitude,longitude,last_seen,humidity,pm2.5_cf_1,location_type",
        "location_type": 0,  # outdoor sensors only
        "nwlat": latitude + delta_deg,
        "nwlng": longitude - delta_deg,
        "selat": latitude - delta_deg,
        "selng": longitude + delta_deg,
    }
    headers = {"X-API-Key": api_key}
    async with httpx.AsyncClient(timeout=12.0) as client:
        resp = await client.get(PURPLEAIR_SENSORS_URL, params=params, headers=headers)
        resp.raise_for_status()
        payload = resp.json()

    fields = payload.get("fields", [])
    rows = payload.get("data", [])
    idx_map = {name: i for i, name in enumerate(fields)}

    stations: list[NormalizedStation] = []
    for row in rows[:20]:
        sid = row[idx_map["sensor_index"]]
        name = row[idx_map["name"]] or f"PurpleAir #{sid}"
        lat = row[idx_map["latitude"]]
        lon = row[idx_map["longitude"]]
        pm_raw = row[idx_map["pm2.5_cf_1"]]
        rh = row[idx_map["humidity"]]
        last_seen_unix = row[idx_map["last_seen"]]
        if lat is None or lon is None:
            continue

        corrected_pm25: Optional[float] = None
        note = "Community optical sensor."
        if pm_raw is not None:
            rh_val = float(rh) if rh is not None else 50.0
            corrected_pm25 = apply_epa_purpleair_correction(float(pm_raw), rh_val)
            note = f"Community sensor; US EPA Barkjohn (2021) RH correction applied (raw CF=1: {pm_raw} ug/m3, RH: {rh_val}%)."

        stations.append(
            NormalizedStation(
                provider="purpleair",
                external_station_id=str(sid),
                name=str(name),
                city=None,
                country_code=None,
                latitude=float(lat),
                longitude=float(lon),
                data_kind="community_sensor",
                attribution="PurpleAir Community Sensor Network (US EPA RH correction applied)",
                license_name="PurpleAir API Terms",
                last_seen_at=datetime.fromtimestamp(last_seen_unix, tz=timezone.utc) if last_seen_unix else None,
                pm25_ugm3=corrected_pm25,
                note=note,
            )
        )
    return stations
