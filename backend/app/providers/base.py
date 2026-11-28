"""Normalized data structures and freshness helpers for environmental providers."""

from __future__ import annotations

from dataclasses import dataclass, field
from datetime import datetime, timezone
from typing import Any, Literal, Optional

DataKind = Literal["station_measurement", "community_sensor", "modeled_forecast", "demo_fixture"]


@dataclass
class NormalizedStation:
    provider: str
    external_station_id: str
    name: str
    city: Optional[str]
    country_code: Optional[str]
    latitude: float
    longitude: float
    data_kind: DataKind
    attribution: str
    license_name: str
    last_seen_at: Optional[datetime] = None
    pm25_ugm3: Optional[float] = None
    pm10_ugm3: Optional[float] = None
    no2_ugm3: Optional[float] = None
    o3_ugm3: Optional[float] = None
    so2_ugm3: Optional[float] = None
    co_mgm3: Optional[float] = None
    cpcb_aqi: Optional[int] = None
    us_aqi: Optional[int] = None
    note: Optional[str] = None


@dataclass
class NormalizedObservation:
    provider: str
    provider_label: str
    data_kind: DataKind
    is_demo: bool
    location_label: str
    latitude: float
    longitude: float
    observed_at: datetime
    fetched_at: datetime
    attribution: str
    license_name: str
    station_name: Optional[str] = None
    averaging_basis: str = "hourly_model_estimate"
    pm25_ugm3: Optional[float] = None
    pm10_ugm3: Optional[float] = None
    no2_ugm3: Optional[float] = None
    o3_ugm3: Optional[float] = None
    so2_ugm3: Optional[float] = None
    co_mgm3: Optional[float] = None
    nh3_ugm3: Optional[float] = None
    pb_ugm3: Optional[float] = None
    temperature_c: Optional[float] = None
    humidity_pct: Optional[float] = None
    wind_speed_kmh: Optional[float] = None
    wind_direction_deg: Optional[float] = None
    weather_summary: Optional[str] = None
    provider_us_aqi: Optional[int] = None
    provider_european_aqi: Optional[int] = None
    limitations: list[str] = field(default_factory=list)
    raw_metadata: dict[str, Any] = field(default_factory=dict)


@dataclass
class NormalizedForecastPoint:
    forecast_for: datetime
    pm25_ugm3: Optional[float] = None
    pm10_ugm3: Optional[float] = None
    no2_ugm3: Optional[float] = None
    o3_ugm3: Optional[float] = None
    so2_ugm3: Optional[float] = None
    co_mgm3: Optional[float] = None
    us_aqi_provider: Optional[int] = None
    european_aqi_provider: Optional[int] = None
    temperature_c: Optional[float] = None
    humidity_pct: Optional[float] = None
    wind_speed_kmh: Optional[float] = None


def evaluate_freshness(observed_at: datetime, stale_threshold_minutes: int = 90) -> dict[str, Any]:
    now = datetime.now(timezone.utc)
    obs_utc = observed_at.astimezone(timezone.utc) if observed_at.tzinfo else observed_at.replace(tzinfo=timezone.utc)
    age_minutes = max(0, int((now - obs_utc).total_seconds() // 60))
    is_stale = age_minutes > stale_threshold_minutes
    return {
        "observed_at": obs_utc.isoformat(),
        "age_minutes": age_minutes,
        "stale_threshold_minutes": stale_threshold_minutes,
        "is_stale": is_stale,
        "freshness_status": "stale" if is_stale else "fresh",
    }
