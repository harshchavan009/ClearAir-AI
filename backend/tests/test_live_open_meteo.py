import asyncio


def test_live_open_meteo_fetch_and_provenance(client):
    # Test live Open-Meteo location search + current data without demo mode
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
    # Official CPCB AQI must NOT be emitted from hourly modeled Open-Meteo snapshots
    assert body["current"]["indices"]["cpcb_official"]["eligible"] is False
