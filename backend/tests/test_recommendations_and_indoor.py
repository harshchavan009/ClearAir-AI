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
