import os

import httpx


class _FakeResponse:
    def __init__(self, status_code: int, payload: dict):
        self.status_code = status_code
        self._payload = payload

    def raise_for_status(self) -> None:
        if self.status_code >= 400:
            raise httpx.HTTPStatusError("upstream error", request=httpx.Request("GET", "https://example.com"), response=httpx.Response(self.status_code))

    def json(self) -> dict:
        return self._payload


def _recorded_open_meteo_payload(url: str) -> _FakeResponse:
    if "geocoding-api.open-meteo.com" in url:
        return _FakeResponse(
            200,
            {
                "results": [
                    {
                        "name": "New Delhi",
                        "admin1": "Delhi",
                        "country": "India",
                        "country_code": "IN",
                        "latitude": 28.6139,
                        "longitude": 77.209,
                        "timezone": "Asia/Kolkata",
                    }
                ]
            },
        )
    if "air-quality-api.open-meteo.com" in url:
        return _FakeResponse(
            200,
            {
                "current": {
                    "time": "2026-11-29T06:00",
                    "pm10": 148.2,
                    "pm2_5": 96.4,
                    "carbon_monoxide": 920.0,
                    "nitrogen_dioxide": 34.5,
                    "sulphur_dioxide": 14.2,
                    "ozone": 48.0,
                    "ammonia": 12.1,
                    "dust": 38.0,
                    "aerosol_optical_depth": 0.62,
                    "uv_index": 3.8,
                    "us_aqi": 172,
                    "european_aqi": 82,
                },
                "hourly": {
                    "time": ["2026-11-29T05:00", "2026-11-29T06:00", "2026-11-29T07:00"],
                    "pm10": [140.0, 148.2, 132.0],
                    "pm2_5": [91.0, 96.4, 88.5],
                    "carbon_monoxide": [880.0, 920.0, 840.0],
                    "nitrogen_dioxide": [32.0, 34.5, 31.0],
                    "sulphur_dioxide": [13.5, 14.2, 12.9],
                    "ozone": [44.0, 48.0, 52.0],
                    "us_aqi": [169, 172, 168],
                    "european_aqi": [79, 82, 76],
                },
            },
        )
    return _FakeResponse(
        200,
        {
            "current": {
                "time": "2026-11-29T06:00",
                "temperature_2m": 18.5,
                "relative_humidity_2m": 62.0,
                "wind_speed_10m": 6.4,
                "wind_direction_10m": 295,
                "weather_code": 45,
            },
            "hourly": {
                "time": ["2026-11-29T05:00", "2026-11-29T06:00", "2026-11-29T07:00"],
                "temperature_2m": [17.8, 18.5, 19.6],
                "relative_humidity_2m": [65.0, 62.0, 58.0],
                "wind_speed_10m": [5.8, 6.4, 7.2],
                "boundary_layer_height": [210.0, 240.0, 420.0],
                "temperature_850hPa": [19.0, 19.1, 18.8],
            },
        },
    )


def test_live_open_meteo_fetch_and_provenance(client, monkeypatch):
    if os.getenv("RUN_LIVE_NETWORK_TESTS") != "1":
        async def _fake_get(self, url, *args, **kwargs):
            return _recorded_open_meteo_payload(str(url))

        monkeypatch.setattr(httpx.AsyncClient, "get", _fake_get)

    loc = client.get("/api/air-quality/locations?q=Delhi")
    assert loc.status_code == 200
    assert len(loc.json()["results"]) >= 1

    aq = client.get("/api/air-quality/current?lat=28.6139&lon=77.2090&label=New+Delhi&demo=false")
    assert aq.status_code == 200
    body = aq.json()
    assert body["mode"] == "live"
    assert body["available"] is True
    assert body["current"]["is_demo"] is False
    assert body["current"]["data_kind"] == "modeled_forecast"
    assert "Open-Meteo" in body["current"]["attribution"]
    # Official CPCB AQI must NOT be emitted from incomplete/modeled hourly snapshots
    assert body["current"]["indices"]["cpcb_official"]["eligible"] is False
