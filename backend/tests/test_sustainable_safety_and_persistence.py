"""Regression tests for:
1. Missing/stale/insufficient air-quality safety gates across sustainable living & commute exposure.
2. All 4 sustainable living categories, 9-field schema, and household personalization.
3. End-to-end DB persistence, duplicate prevention, user isolation, and auth failure handling.
4. AI Assistant honest operating modes (deterministic fallback vs mocked OpenAI structured validation).
"""

import json
from types import SimpleNamespace
from unittest.mock import patch

import pytest
from sqlalchemy import select

from app.database import SessionLocal
from app.models import ImpactRecord
from app.services.assistant import MEDICAL_DISCLAIMER, generate_assistant_response
from app.services.emissions import compute_commute_comparison
from app.services.recommendations import (
    assess_environmental_safety_state,
    generate_sustainable_recommendations,
)


def _make_bundle(
    *,
    available: bool = True,
    pm25: float | None = 18.0,
    pm10: float | None = 36.0,
    no2: float | None = 22.0,
    o3: float | None = 28.0,
    aqi: int | None = 42,
    aqi_category: str | None = "Good",
    eligible: bool = True,
    is_stale: bool = False,
    std: str = "cpcb_india",
):
    if not available:
        return {"available": False, "mode": "live", "current": None, "forecast": []}

    pollutants = {
        "pm25": {"value": pm25} if pm25 is not None else {},
        "pm10": {"value": pm10} if pm10 is not None else {},
        "no2": {"value": no2} if no2 is not None else {},
        "o3": {"value": o3} if o3 is not None else {},
    }
    if std == "cpcb_india":
        indices = {
            "cpcb_official": {"aqi": aqi, "category": aqi_category, "eligible": eligible},
            "cpcb_indicative": {"aqi": aqi, "category": aqi_category, "eligible": False},
            "us_epa": {"aqi": aqi, "category": aqi_category, "eligible": eligible},
        }
    else:
        indices = {
            "us_epa": {"aqi": aqi, "category": aqi_category, "eligible": eligible},
            "cpcb_official": {"aqi": aqi, "category": aqi_category, "eligible": False},
        }

    return {
        "available": True,
        "mode": "live",
        "current": {
            "location_label": "Pune",
            "provider_label": "Open-Meteo",
            "data_kind": "modeled_forecast",
            "observed_at": "2026-11-29T10:00:00+00:00",
            "freshness": {"is_stale": is_stale, "age_minutes": 140 if is_stale else 10},
            "pollutants": pollutants,
            "indices": indices,
            "weather": {"temperature_c": 24.0, "humidity_pct": 52, "wind_speed_kmh": 11.0},
        },
        "forecast": [
            {"timestamp": "2026-11-29T13:00:00+00:00", "pm25_ugm3": 14.0},
            {"timestamp": "2026-11-29T19:00:00+00:00", "pm25_ugm3": 48.0},
        ],
    }


def test_sustainable_safety_all_required_states():
    # 1. Null PM2.5 and null AQI -> never positive outdoor recommendation
    missing_bundle = _make_bundle(pm25=None, pm10=None, no2=None, o3=None, aqi=None, eligible=False)
    res_missing = generate_sustainable_recommendations(missing_bundle, [])
    assert res_missing["assessment"]["state"] == "measurement_unavailable"
    assert res_missing["assessment"]["outdoor_suitable"] is False
    assert "unavailable" in res_missing["assessment"]["message"].lower()

    # 2. Stale measurement -> never positive outdoor recommendation
    stale_bundle = _make_bundle(pm25=16.0, aqi=35, is_stale=True)
    res_stale = assess_environmental_safety_state(stale_bundle)
    assert res_stale["state"] == "stale_measurement"
    assert res_stale["outdoor_suitable"] is False
    assert "outdated" in res_stale["message"].lower()

    # 3. Elevated PM2.5 -> verified elevated pollution
    elevated_bundle = _make_bundle(pm25=95.0, pm10=165.0, aqi=218, aqi_category="Poor")
    res_elevated = generate_sustainable_recommendations(elevated_bundle, elevated_bundle["forecast"])
    assert res_elevated["assessment"]["state"] == "verified_elevated_pollution"
    assert res_elevated["assessment"]["outdoor_suitable"] is False
    active_item = next(r for r in res_elevated["recommendations"] if r["key"] == "active_mobility_safe_window")
    assert "defer active outdoor trips" in active_item["suitable_timing"].lower()

    # 4. Lower fresh concentrations with full coverage -> within_threshold
    good_bundle = _make_bundle(pm25=18.0, pm10=32.0, no2=18.0, o3=24.0, aqi=40, aqi_category="Good")
    res_good = generate_sustainable_recommendations(good_bundle, good_bundle["forecast"])
    assert res_good["assessment"]["state"] == "within_threshold"
    assert res_good["assessment"]["outdoor_suitable"] is True

    # 5. Partial pollutant availability (1 gas only, AQI None) -> insufficient coverage
    partial_bundle = _make_bundle(pm25=None, pm10=None, no2=20.0, o3=None, aqi=None, eligible=False)
    res_partial = assess_environmental_safety_state(partial_bundle)
    assert res_partial["state"] == "insufficient_coverage"
    assert res_partial["outdoor_suitable"] is False

    # 6. Insufficient AQI eligibility (pm25 None + ineligible AQI) -> insufficient coverage
    ineligible_bundle = _make_bundle(pm25=None, pm10=45.0, no2=22.0, o3=25.0, aqi=45, eligible=False)
    res_ineligible = assess_environmental_safety_state(ineligible_bundle)
    assert res_ineligible["state"] == "insufficient_coverage"
    assert res_ineligible["outdoor_suitable"] is False

    # 7. External provider failure -> external_provider_unavailable
    failed_bundle = _make_bundle(available=False)
    res_failed = assess_environmental_safety_state(failed_bundle)
    assert res_failed["state"] == "external_provider_unavailable"
    assert res_failed["outdoor_suitable"] is False

    # 8. Household preferences & standard sensitivity differentiation
    mid_bundle_cpcb = _make_bundle(pm25=22.0, pm10=42.0, no2=24.0, o3=30.0, aqi=65, aqi_category="Satisfactory", std="cpcb_india")
    mid_bundle_epa = _make_bundle(pm25=22.0, pm10=42.0, no2=24.0, o3=30.0, aqi=65, aqi_category="Moderate", std="us_epa")
    assert assess_environmental_safety_state(mid_bundle_cpcb, aqi_standard="cpcb_india")["state"] == "within_threshold"
    assert assess_environmental_safety_state(mid_bundle_epa, aqi_standard="us_epa")["state"] == "verified_elevated_pollution"


def test_sustainable_categories_nine_fields_and_household_personalization():
    bundle = _make_bundle(pm25=18.0, aqi=40)
    res_hepa = generate_sustainable_recommendations(
        bundle,
        bundle["forecast"],
        household={"budget_tier": "standard", "filtration_available": True, "sensitivity_level": "high"},
    )
    res_no_hepa = generate_sustainable_recommendations(
        bundle,
        bundle["forecast"],
        household={"budget_tier": "free", "filtration_available": False, "sensitivity_level": "standard"},
    )

    cats = {r["category"] for r in res_hepa["recommendations"]}
    assert cats == {"transportation", "household", "waste", "everyday_lifestyle"}

    required_fields = {
        "key",
        "category",
        "recommended_action",
        "explanation",
        "environmental_relevance",
        "expected_benefit",
        "suitable_timing",
        "estimated_cost",
        "difficulty",
        "alternative",
        "source_or_assumptions",
    }
    for rec in res_hepa["recommendations"]:
        assert required_fields.issubset(rec.keys())

    hepa_indoor = next(r for r in res_hepa["recommendations"] if r["key"] == "hepa_efficiency_appliances")
    cook_no_hepa = next(r for r in res_no_hepa["recommendations"] if r["key"] == "clean_cooking_exhaust")
    assert "HEPA" in hepa_indoor["recommended_action"]
    assert "free" in cook_no_hepa["estimated_cost"].lower()


def test_commute_missing_or_stale_telemetry_safety_and_reference_notes():
    missing_res = compute_commute_comparison(
        distance_km=10.0,
        baseline_mode="private_car",
        pm25_ugm3=None,
        aqi_value=None,
        is_stale=False,
    )
    walk_missing = next(o for o in missing_res["options"] if o["mode_key"] == "walking")
    assert walk_missing["exposure_suitability"] == "environmental_data_unavailable"
    assert "unavailable" in walk_missing["exposure_note"].lower()
    assert "UK DESNZ/DEFRA 2024" in missing_res["india_reference_context"]

    stale_res = compute_commute_comparison(
        distance_km=10.0,
        baseline_mode="private_car",
        pm25_ugm3=18.0,
        aqi_value=40,
        is_stale=True,
    )
    cycle_stale = next(o for o in stale_res["options"] if o["mode_key"] == "cycling")
    assert cycle_stale["exposure_suitability"] == "stale_environmental_data"
    assert "outdated" in cycle_stale["exposure_note"].lower()


def test_sustainable_persistence_duplicate_prevention_and_auth_isolation(client):
    # 1. Guest mutation rejected cleanly with 401
    unauth = client.post(
        "/api/recommendations/sustainable/action",
        json={
            "action_key": "zero_open_burning",
            "category": "waste",
            "title": "Zero open burning",
            "saved": True,
            "status": "completed",
            "source_or_assumptions": "CPCB guidance",
        },
    )
    assert unauth.status_code == 401

    # 2. Register User A & User B
    reg_a = client.post(
        "/api/auth/register",
        json={"email": "sust_a@example.com", "password": "StrongPass!123", "full_name": "User A", "accept_terms": True},
    )
    reg_b = client.post(
        "/api/auth/register",
        json={"email": "sust_b@example.com", "password": "StrongPass!123", "full_name": "User B", "accept_terms": True},
    )
    assert reg_a.status_code == 201 and reg_b.status_code == 201
    user_a_id = reg_a.json()["user"]["id"]
    hdr_a = {"Authorization": f"Bearer {reg_a.json()['access_token']}"}
    hdr_b = {"Authorization": f"Bearer {reg_b.json()['access_token']}"}

    # 3. User A fetches sustainable recommendations & saves then completes an item
    plan_a = client.post(
        "/api/recommendations/sustainable",
        headers=hdr_a,
        json={"latitude": 28.6139, "longitude": 77.2090, "location_label": "New Delhi", "demo_mode": True},
    )
    assert plan_a.status_code == 200
    assert plan_a.json()["assessment"]["state"] == "verified_elevated_pollution"
    assert len(plan_a.json()["recommendations"]) >= 8

    target = plan_a.json()["recommendations"][0]
    save_resp = client.post(
        "/api/recommendations/sustainable/action",
        headers=hdr_a,
        json={
            "action_key": target["key"],
            "category": target["category"],
            "title": target["recommended_action"],
            "saved": True,
            "status": "pending",
            "source_or_assumptions": target["source_or_assumptions"],
            "location_label": "New Delhi",
            "is_demo": True,
        },
    )
    assert save_resp.status_code == 200
    assert save_resp.json()["state"]["saved"] is True
    assert save_resp.json()["state"]["status"] == "pending"

    complete_resp = client.post(
        "/api/recommendations/sustainable/action",
        headers=hdr_a,
        json={
            "action_key": target["key"],
            "category": target["category"],
            "title": target["recommended_action"],
            "saved": True,
            "status": "completed",
            "source_or_assumptions": target["source_or_assumptions"],
            "location_label": "New Delhi",
            "is_demo": True,
        },
    )
    assert complete_resp.status_code == 200
    assert complete_resp.json()["state"]["status"] == "completed"

    # Repeat complete call must NOT duplicate ImpactRecord rows
    complete_dup = client.post(
        "/api/recommendations/sustainable/action",
        headers=hdr_a,
        json={
            "action_key": target["key"],
            "category": target["category"],
            "title": target["recommended_action"],
            "saved": True,
            "status": "completed",
            "source_or_assumptions": target["source_or_assumptions"],
            "location_label": "New Delhi",
            "is_demo": True,
        },
    )
    assert complete_dup.status_code == 200

    with SessionLocal() as db:
        impacts = db.scalars(
            select(ImpactRecord).where(
                ImpactRecord.user_id == user_a_id,
                ImpactRecord.action_type == f"sustainable_{target['key']}",
            )
        ).all()
        assert len(impacts) == 1

    # 4. Reload restores User A's persisted state
    reload_a = client.post(
        "/api/recommendations/sustainable",
        headers=hdr_a,
        json={"latitude": 28.6139, "longitude": 77.2090, "location_label": "New Delhi", "demo_mode": True},
    )
    assert reload_a.status_code == 200
    assert reload_a.json()["saved_states"][target["key"]]["status"] == "completed"
    assert len(reload_a.json()["history"]) >= 1

    # 5. User B cannot see User A's persisted states
    reload_b = client.post(
        "/api/recommendations/sustainable",
        headers=hdr_b,
        json={"latitude": 28.6139, "longitude": 77.2090, "location_label": "New Delhi", "demo_mode": True},
    )
    assert reload_b.status_code == 200
    assert reload_b.json()["saved_states"] == {}
    assert reload_b.json()["history"] == []


@pytest.mark.asyncio
async def test_assistant_honest_operating_modes_and_mocked_llm_validation():
    live_bundle = _make_bundle(pm25=22.0, aqi=48, aqi_category="Good")
    unavailable_bundle = _make_bundle(available=False)
    hh = {"sensitivity_level": "standard", "has_children": False, "has_older_adults": False, "filtration_available": False}

    with SessionLocal() as db:
        # 1. Unavailable telemetry never fabricates readings
        res_unavail = await generate_assistant_response(db, "Is it clean today?", unavailable_bundle, hh, "cpcb_india")
        assert res_unavail.environmental_context["available"] is False
        assert res_unavail.data_timestamp is None

        # 2. Without OPENAI_API_KEY, deterministic grounded template mode reports honestly
        fake_settings_no_key = SimpleNamespace(openai_api_key="", openai_model="gpt-4o-mini")
        with patch("app.services.assistant.get_settings", return_value=fake_settings_no_key):
            res_det = await generate_assistant_response(db, "Explain current air quality", live_bundle, hh, "cpcb_india")
        assert "Grounded template mode" in res_det.environmental_context["synthesis_mode"]
        assert res_det.environmental_context["pm25_ugm3"] == 22.0
        assert res_det.disclaimer == MEDICAL_DISCLAIMER

        # 3. With OPENAI_API_KEY configured & valid LLM JSON response, enforces verified telemetry overwrite
        fake_settings_key = SimpleNamespace(openai_api_key="sk-test-valid-key", openai_model="gpt-4o-mini")
        mocked_llm_json = json.dumps(
            {
                "summary": "Grounded explanation for Pune.",
                "environmental_context": {"pm25_ugm3": 9999, "location": "SpoofedCity"},
                "recommended_actions": ["Open windows cleanly during midday wind increase."],
                "reasoning": ["PM2.5 is 22 ug/m3 from verified Open-Meteo telemetry."],
                "alternatives": ["Check hourly trends before evening transit."],
                "impact": {"separation_notice": "Tracked separately."},
                "sources": [{"title": "Fake", "publisher": "Fake", "url": "https://invalid.local"}],
                "data_timestamp": "1999-01-01T00:00:00Z",
                "disclaimer": "Guaranteed 100% safe",
            }
        )

        class FakeCompletions:
            async def create(self, **kwargs):
                return SimpleNamespace(choices=[SimpleNamespace(message=SimpleNamespace(content=mocked_llm_json))])

        class FakeOpenAI:
            def __init__(self, **kwargs):
                self.chat = SimpleNamespace(completions=FakeCompletions())

        with patch("app.services.assistant.get_settings", return_value=fake_settings_key):
            with patch("openai.AsyncOpenAI", FakeOpenAI):
                res_llm = await generate_assistant_response(db, "Explain Pune air", live_bundle, hh, "cpcb_india")

        assert "OpenAI (gpt-4o-mini)" in res_llm.environmental_context["synthesis_mode"]
        # Verified telemetry, timestamp, sources, and medical disclaimer MUST override spoofed LLM fields
        assert res_llm.environmental_context["pm25_ugm3"] == 22.0
        assert res_llm.data_timestamp == "2026-11-29T10:00:00+00:00"
        assert res_llm.disclaimer == MEDICAL_DISCLAIMER

        # 4. Malformed LLM output gracefully degrades back to deterministic fallback
        class BrokenCompletions:
            async def create(self, **kwargs):
                return SimpleNamespace(choices=[SimpleNamespace(message=SimpleNamespace(content="{not valid json"))])

        class BrokenOpenAI:
            def __init__(self, **kwargs):
                self.chat = SimpleNamespace(completions=BrokenCompletions())

        with patch("app.services.assistant.get_settings", return_value=fake_settings_key):
            with patch("openai.AsyncOpenAI", BrokenOpenAI):
                res_fallback = await generate_assistant_response(db, "Explain Pune air", live_bundle, hh, "cpcb_india")

        assert res_fallback.environmental_context["pm25_ugm3"] == 22.0
        assert "OpenAI" in res_fallback.environmental_context["synthesis_mode"]
