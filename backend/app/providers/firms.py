"""NASA FIRMS active fire / thermal anomaly hotspot connector (optional FIRMS_MAP_KEY).

Hotspots identify active agricultural burning or thermal anomalies in the surrounding region.
They do NOT directly measure local ambient PM2.5 at ground level.
"""

from __future__ import annotations

import csv
import io
from typing import Any

import httpx

from app.config import get_settings


def is_firms_configured() -> bool:
    return bool(get_settings().firms_map_key.strip())


async def fetch_firms_hotspots_nearby(
    latitude: float,
    longitude: float,
    radius_deg: float = 1.5,
    day_range: int = 2,
) -> dict[str, Any]:
    """Fetch recent VIIRS NRT fire hotspots within bounding box around coordinates."""
    settings = get_settings()
    api_key = settings.firms_map_key.strip()
    if not api_key:
        return {
            "configured": False,
            "env_var": "FIRMS_MAP_KEY",
            "source": "NASA FIRMS (VIIRS SNPP NRT)",
            "count": 0,
            "hotspots": [],
            "day_range": day_range,
            "disclaimer": "Satellite thermal anomaly detections only; not a direct measure of local PM2.5 contribution.",
            "note": "Connect NASA FIRMS via FIRMS_MAP_KEY to view active agricultural/fire hotspots within ~150 km.",
        }

    west = max(-180.0, round(longitude - radius_deg, 3))
    south = max(-90.0, round(latitude - radius_deg, 3))
    east = min(180.0, round(longitude + radius_deg, 3))
    north = min(90.0, round(latitude + radius_deg, 3))
    url = f"https://firms.modaps.eosdis.nasa.gov/api/area/csv/{api_key}/VIIRS_SNPP_NRT/{west},{south},{east},{north}/{day_range}"

    async with httpx.AsyncClient(timeout=10.0) as client:
        resp = await client.get(url)
        resp.raise_for_status()
        text = resp.text

    reader = csv.DictReader(io.StringIO(text))
    hotspots = []
    for row in reader:
        try:
            hotspots.append(
                {
                    "latitude": float(row["latitude"]),
                    "longitude": float(row["longitude"]),
                    "acq_date": row.get("acq_date"),
                    "acq_time": row.get("acq_time"),
                    "frp_mw": float(row["frp"]) if row.get("frp") else None,
                    "confidence": row.get("confidence"),
                    "satellite": row.get("satellite") or "VIIRS",
                }
            )
        except (KeyError, ValueError, TypeError):
            continue

    return {
        "configured": True,
        "env_var": "FIRMS_MAP_KEY",
        "source": "NASA FIRMS (VIIRS SNPP NRT)",
        "count": len(hotspots),
        "hotspots": hotspots[:120],
        "day_range": day_range,
        "disclaimer": "Satellite fire hotspot detections over 48 hours (~150 km box); not a measure of contribution to local PM2.5.",
        "note": f"{len(hotspots)} thermal anomaly detections in surrounding ~150 km corridor (last {day_range * 24}h).",
    }
