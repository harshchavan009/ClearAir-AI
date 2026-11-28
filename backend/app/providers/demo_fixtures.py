"""Isolated, explicitly labeled Demo Mode fixtures.

CRITICAL INTEGRITY RULE:
- Never present demo values as live measurements.
- Never silently mix demo fixture values with live Open-Meteo, OpenAQ, CPCB, or PurpleAir data.
- Activated ONLY when `demo_mode=True` is explicitly selected by the user or client.
"""

from __future__ import annotations

from datetime import datetime, timedelta, timezone
from typing import Any

from app.providers.base import NormalizedForecastPoint, NormalizedObservation, NormalizedStation

DEMO_PRESETS: dict[str, dict[str, Any]] = {
    "delhi_winter_smog": {
        "label": "New Delhi, Delhi, India (Demo Winter Smog Fixture)",
        "city": "New Delhi",
        "country_code": "IN",
        "latitude": 28.6139,
        "longitude": 77.2090,
        "timezone": "Asia/Kolkata",
        "station_name": "Demo Fixture Station - Mandir Marg Corridor",
        "pm25_ugm3": 168.4,
        "pm10_ugm3": 292.0,
        "no2_ugm3": 74.2,
        "o3_ugm3": 36.5,
        "so2_ugm3": 18.4,
        "co_mgm3": 2.35,
        "nh3_ugm3": 42.0,
        "temperature_c": 14.2,
        "humidity_pct": 76.0,
        "wind_speed_kmh": 4.8,
        "wind_direction_deg": 295.0,
        "weather_summary": "Calm winter haze / shallow boundary layer (Demo Fixture)",
    },
    "mumbai_coastal": {
        "label": "Mumbai, Maharashtra, India (Demo Coastal Fixture)",
        "city": "Mumbai",
        "country_code": "IN",
        "latitude": 19.0760,
        "longitude": 72.8777,
        "timezone": "Asia/Kolkata",
        "station_name": "Demo Fixture Station - Bandra Sea Breeze",
        "pm25_ugm3": 44.0,
        "pm10_ugm3": 92.0,
        "no2_ugm3": 38.0,
        "o3_ugm3": 48.0,
        "so2_ugm3": 12.0,
        "co_mgm3": 0.95,
        "nh3_ugm3": 24.0,
        "temperature_c": 27.6,
        "humidity_pct": 64.0,
        "wind_speed_kmh": 16.4,
        "wind_direction_deg": 255.0,
        "weather_summary": "Light coastal breeze (Demo Fixture)",
    },
    "bengaluru_moderate": {
        "label": "Bengaluru, Karnataka, India (Demo Moderate Fixture)",
        "city": "Bengaluru",
        "country_code": "IN",
        "latitude": 12.9716,
        "longitude": 77.5946,
        "timezone": "Asia/Kolkata",
        "station_name": "Demo Fixture Station - BTM Layout",
        "pm25_ugm3": 34.2,
        "pm10_ugm3": 68.5,
        "no2_ugm3": 29.0,
        "o3_ugm3": 54.0,
        "so2_ugm3": 9.2,
        "co_mgm3": 0.78,
        "nh3_ugm3": 19.0,
        "temperature_c": 23.8,
        "humidity_pct": 58.0,
        "wind_speed_kmh": 11.2,
        "wind_direction_deg": 110.0,
        "weather_summary": "Partly cloudy (Demo Fixture)",
    },
    "london_clean": {
        "label": "London, United Kingdom (Demo Reference Fixture)",
        "city": "London",
        "country_code": "GB",
        "latitude": 51.5072,
        "longitude": -0.1276,
        "timezone": "Europe/London",
        "station_name": "Demo Fixture Station - Bloomsbury",
        "pm25_ugm3": 8.4,
        "pm10_ugm3": 15.2,
        "no2_ugm3": 21.5,
        "o3_ugm3": 46.0,
        "so2_ugm3": 3.4,
        "co_mgm3": 0.32,
        "nh3_ugm3": 4.0,
        "temperature_c": 9.4,
        "humidity_pct": 71.0,
        "wind_speed_kmh": 18.6,
        "wind_direction_deg": 230.0,
        "weather_summary": "Brisk westerly wind (Demo Fixture)",
    },
}


def _match_nearest_demo_preset(latitude: float, longitude: float) -> dict[str, Any]:
    best = DEMO_PRESETS["delhi_winter_smog"]
    best_dist = float("inf")
    for preset in DEMO_PRESETS.values():
        d = ((preset["latitude"] - latitude) ** 2) + ((preset["longitude"] - longitude) ** 2)
        if d < best_dist:
            best_dist = d
            best = preset
    return best


def get_demo_bundle(latitude: float, longitude: float, location_label: str) -> dict[str, Any]:
    preset = _match_nearest_demo_preset(latitude, longitude)
    now_utc = datetime.now(timezone.utc).replace(minute=0, second=0, microsecond=0)

    obs = NormalizedObservation(
        provider="demo_fixture",
        provider_label="DEMO MODE FIXTURE (Simulated Data)",
        data_kind="demo_fixture",
        is_demo=True,
        location_label=location_label or preset["label"],
        latitude=preset["latitude"],
        longitude=preset["longitude"],
        observed_at=now_utc,
        fetched_at=datetime.now(timezone.utc),
        attribution="ClearAir AI Controlled Demo Fixture (Not Live Monitoring Data)",
        license_name="Internal Demo Fixture",
        station_name=preset["station_name"],
        averaging_basis="24h_rolling_demo_fixture",
        pm25_ugm3=preset["pm25_ugm3"],
        pm10_ugm3=preset["pm10_ugm3"],
        no2_ugm3=preset["no2_ugm3"],
        o3_ugm3=preset["o3_ugm3"],
        so2_ugm3=preset["so2_ugm3"],
        co_mgm3=preset["co_mgm3"],
        nh3_ugm3=preset["nh3_ugm3"],
        temperature_c=preset["temperature_c"],
        humidity_pct=preset["humidity_pct"],
        wind_speed_kmh=preset["wind_speed_kmh"],
        wind_direction_deg=preset["wind_direction_deg"],
        weather_summary=preset["weather_summary"],
        limitations=[
            "DEMO MODE ACTIVE: These numbers are simulated fixtures for offline/keyless walkthroughs and do NOT represent current real-world conditions.",
        ],
    )

    # Deterministic 24-hour diurnal curve around the demo fixture baseline (morning & evening inversion peaks).
    diurnal_multipliers = [
        1.14, 1.18, 1.15, 1.10, 1.08, 1.12, 1.22, 1.28,
        1.18, 1.02, 0.88, 0.78, 0.72, 0.70, 0.74, 0.82,
        0.94, 1.08, 1.20, 1.26, 1.24, 1.20, 1.16, 1.14,
    ]
    history: list[NormalizedForecastPoint] = []
    for h_back in range(24, 0, -1):
        ts = now_utc - timedelta(hours=h_back)
        mult = diurnal_multipliers[ts.hour % 24]
        history.append(
            NormalizedForecastPoint(
                forecast_for=ts,
                pm25_ugm3=round(preset["pm25_ugm3"] * mult, 1),
                pm10_ugm3=round(preset["pm10_ugm3"] * mult, 1),
                no2_ugm3=round(preset["no2_ugm3"] * (0.9 + 0.2 * mult), 1),
                o3_ugm3=round(preset["o3_ugm3"] * (1.3 - 0.3 * mult), 1),
                so2_ugm3=preset["so2_ugm3"],
                co_mgm3=round(preset["co_mgm3"] * mult, 2),
                temperature_c=round(preset["temperature_c"] + (3.5 if 12 <= ts.hour <= 16 else -1.5), 1),
                humidity_pct=preset["humidity_pct"],
                wind_speed_kmh=preset["wind_speed_kmh"],
            )
        )

    forecast: list[NormalizedForecastPoint] = []
    for h_ahead in range(1, 73):
        ts = now_utc + timedelta(hours=h_ahead)
        mult = diurnal_multipliers[ts.hour % 24] * (0.95 if h_ahead > 24 else 1.0)
        forecast.append(
            NormalizedForecastPoint(
                forecast_for=ts,
                pm25_ugm3=round(preset["pm25_ugm3"] * mult, 1),
                pm10_ugm3=round(preset["pm10_ugm3"] * mult, 1),
                no2_ugm3=round(preset["no2_ugm3"] * (0.9 + 0.2 * mult), 1),
                o3_ugm3=round(preset["o3_ugm3"] * (1.3 - 0.3 * mult), 1),
                so2_ugm3=preset["so2_ugm3"],
                co_mgm3=round(preset["co_mgm3"] * mult, 2),
                temperature_c=round(preset["temperature_c"] + (3.5 if 12 <= ts.hour <= 16 else -1.5), 1),
                humidity_pct=preset["humidity_pct"],
                wind_speed_kmh=preset["wind_speed_kmh"],
            )
        )

    stations = [
        NormalizedStation(
            provider="demo_fixture",
            external_station_id=f"demo-{preset['city'].lower().replace(' ', '-')}-1",
            name=preset["station_name"],
            city=preset["city"],
            country_code=preset["country_code"],
            latitude=preset["latitude"],
            longitude=preset["longitude"],
            data_kind="demo_fixture",
            attribution="ClearAir AI Demo Fixture",
            license_name="Internal Demo Fixture",
            last_seen_at=now_utc,
            pm25_ugm3=preset["pm25_ugm3"],
            pm10_ugm3=preset["pm10_ugm3"],
            no2_ugm3=preset["no2_ugm3"],
            o3_ugm3=preset["o3_ugm3"],
            so2_ugm3=preset["so2_ugm3"],
            co_mgm3=preset["co_mgm3"],
            note="Simulated station fixture for demo mode.",
        ),
        NormalizedStation(
            provider="demo_fixture",
            external_station_id=f"demo-{preset['city'].lower().replace(' ', '-')}-2",
            name=f"{preset['city']} Secondary Demo Node",
            city=preset["city"],
            country_code=preset["country_code"],
            latitude=round(preset["latitude"] + 0.042, 4),
            longitude=round(preset["longitude"] + 0.038, 4),
            data_kind="demo_fixture",
            attribution="ClearAir AI Demo Fixture",
            license_name="Internal Demo Fixture",
            last_seen_at=now_utc,
            pm25_ugm3=round(preset["pm25_ugm3"] * 0.88, 1),
            pm10_ugm3=round(preset["pm10_ugm3"] * 0.90, 1),
            no2_ugm3=round(preset["no2_ugm3"] * 0.92, 1),
            note="Simulated neighborhood fixture for demo mode.",
        ),
    ]

    return {
        "observation": obs,
        "history": history,
        "forecast": forecast,
        "stations": stations,
    }
