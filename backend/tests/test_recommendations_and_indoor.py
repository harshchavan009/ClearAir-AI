from app.services.emissions import compute_commute_comparison
from app.services.indoor_coach import compute_recommended_cadr_cfm, evaluate_indoor_assessment


def test_epa_cadr_room_sizing_and_indoor_safety():
    # EPA baseline: 200 sq ft at 8 ft ceiling => 130 CFM
    sizing_8ft = compute_recommended_cadr_cfm(200.0, 8.0)
    assert sizing_8ft["recommended_cadr_cfm"] == 130.0

    # Higher 12 ft ceiling scales volume proportionally => 195 CFM
    sizing_12ft = compute_recommended_cadr_cfm(200.0, 12.0)
    assert sizing_12ft["recommended_cadr_cfm"] == 195.0

    eval_res = evaluate_indoor_assessment(
        room_name="bedroom",
        area_sqft=200.0,
        ceiling_height_ft=10.0,
        has_indoor_sensor=False,
        has_hepa_purifier=False,
        purifier_cadr_cfm=None,
        ventilation_type="natural_windows",
        cooking_fuel="lpg_gas",
        has_kitchen_exhaust=False,
        smoke_or_incense_present=True,
        budget_tier="affordable",
        measured_pm25_ugm3=None,
        measured_co2_ppm=None,
        measured_humidity_pct=None,
        outdoor_pm25_ugm3=145.0,
    )
    assert eval_res["indoor_reading_status"]["source_kind"] == "unmeasured_questionnaire_only"
    assert "Houseplants" in eval_res["safety_note"]
    assert any(r["item_key"] == "bedroom_stop_indoor_smoke" for r in eval_res["recommendations"])


def test_commute_emissions_separated_from_pollution_exposure():
    # High PM2.5 (150 ug/m3): cycling & walking must NOT be recommended despite zero tailpipe emissions
    comp = compute_commute_comparison(distance_km=6.0, baseline_mode="private_car", pm25_ugm3=150.0)
    by_mode = {o["mode_key"]: o for o in comp["options"]}
    assert by_mode["cycling"]["estimated_kg_co2e"] == 0.0
    assert by_mode["cycling"]["exposure_suitability"] == "not_advised_due_to_air_quality"
    assert by_mode["metro_rail"]["avoided_vs_baseline_kg_co2e"] > 0.9
    assert by_mode["metro_rail"]["exposure_suitability"] == "suitable"


def test_exposure_verdict_matches_matrix_across_all_bands():
    from app.services.recommendations import evaluate_exposure_advice

    activities = [
        "outdoor_exercise",
        "walking",
        "cycling",
        "childrens_play",
        "school_commute",
        "general_travel",
        "outdoor_work",
    ]
    # Include the reported edge case: Very Poor (331) with moderate 1h PM2.5 + every other band
    band_cases = [
        ("cpcb_india", 35, "Good", 12.0),
        ("cpcb_india", 85, "Satisfactory", 22.0),
        ("cpcb_india", 150, "Moderately Polluted", 52.0),
        ("cpcb_india", 240, "Poor", 95.0),
        ("cpcb_india", 331, "Very Poor", 110.0),
        ("cpcb_india", 420, "Severe", 280.0),
        ("us_epa", 35, "Good", 8.0),
        ("us_epa", 80, "Moderate", 25.0),
        ("us_epa", 165, "Unhealthy", 82.0),
        ("us_epa", 250, "Very Unhealthy", 180.0),
    ]

    for std, aqi_val, cat, pm25 in band_cases:
        obs = {
            "provider_label": "Open-Meteo",
            "data_kind": "modeled_forecast",
            "location_label": "New Delhi, India",
            "observed_at": "2026-11-29T06:00:00+00:00",
            "pollutants": {
                "pm25": {"value": pm25},
                "pm10": {"value": pm25 * 1.2},
                "no2": {"value": 30.0},
                "o3": {"value": 40.0},
            },
            "indices": {
                "cpcb_official": {"eligible": False},
                "cpcb_indicative": {"eligible": True, "aqi": aqi_val, "category": cat},
                "us_epa": {"eligible": True, "aqi": aqi_val, "category": cat},
            },
        }
        for act in activities:
            for sens in ("standard", "high"):
                adv = evaluate_exposure_advice(obs, act, 45, sens, aqi_standard=std)
                matrix_rows = adv["activity_matrix"]
                assert len(matrix_rows) == 2
                vigorous = act in ("outdoor_exercise", "cycling", "childrens_play", "outdoor_work")
                active_rows = [r for r in matrix_rows if r["active_bucket"] is not None]
                assert len(active_rows) == 1
                assert active_rows[0]["row_key"] == ("vigorous" if vigorous else "light")
                if std == "cpcb_india" and aqi_val == 331 and act == "outdoor_exercise":
                    assert adv["verdict_key"] == "modify_indoors"
                    assert "Move indoors" in active_rows[0]["poor_or_worse"]


def test_media_manifest_verified_metadata_consistency():
    import json
    from pathlib import Path

    manifest_path = Path(__file__).resolve().parents[2] / "frontend" / "lib" / "media-manifest.json"
    data = json.loads(manifest_path.read_text(encoding="utf-8"))
    for slug, entry in data.items():
        assert entry.get("sourceUrl"), f"{slug} missing sourceUrl"
        assert entry.get("license"), f"{slug} missing license"
        assert entry.get("creator"), f"{slug} missing creator"
        assert entry.get("depicts"), f"{slug} missing depicts"
        assert isinstance(entry.get("location_verified"), bool), f"{slug} missing location_verified bool"
        if not entry["location_verified"]:
            assert "new delhi" not in entry["depicts"].lower(), f"{slug} claims New Delhi without verification"
