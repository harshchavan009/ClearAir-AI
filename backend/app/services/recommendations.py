"""Deterministic environmental recommendation engines:
1. Personalized Daily Routine Planner (Morning, Afternoon, Evening, Night)
2. Smart Exposure Advisor (Activity-specific guidance)
3. Sustainable Lifestyle Recommendations

All logic runs deterministically against verified measurements/forecasts and user household settings
BEFORE any Generative AI explanation is created.
"""

from __future__ import annotations

from datetime import datetime, timezone
from typing import Any, Optional


def _band_bucket_from_risk(risk: str) -> str:
    if risk == "low":
        return "good_satisfactory"
    if risk == "moderate":
        return "moderate"
    return "poor_or_worse"


def _determine_risk_tier(
    pm25: Optional[float],
    aqi_value: Optional[int],
    aqi_standard: str,
    sensitivity_level: str,
    has_children: bool,
    has_older_adults: bool,
) -> str:
    vulnerable = sensitivity_level in ("elevated", "high") or has_children or has_older_adults
    rank = {"unavailable": 0, "low": 1, "moderate": 2, "poor_or_moderate_elevated": 3, "severe_or_very_poor": 4}
    pm_tier = "unavailable"
    if pm25 is not None:
        if pm25 >= 120 or (vulnerable and pm25 >= 90):
            pm_tier = "severe_or_very_poor"
        elif pm25 >= 60 or (vulnerable and pm25 >= 40):
            pm_tier = "poor_or_moderate_elevated"
        elif pm25 >= 25:
            pm_tier = "moderate"
        else:
            pm_tier = "low"

    aqi_tier = "unavailable"
    if aqi_value is not None:
        if aqi_standard == "cpcb_india":
            if aqi_value >= 301 or (vulnerable and aqi_value >= 251):
                aqi_tier = "severe_or_very_poor"
            elif aqi_value >= 201 or (vulnerable and aqi_value >= 120):
                aqi_tier = "poor_or_moderate_elevated"
            elif aqi_value >= 101:
                aqi_tier = "moderate"
            else:
                aqi_tier = "low"
        else:
            if aqi_value >= 201 or (vulnerable and aqi_value >= 175):
                aqi_tier = "severe_or_very_poor"
            elif aqi_value >= 151 or (vulnerable and aqi_value >= 101):
                aqi_tier = "poor_or_moderate_elevated"
            elif aqi_value >= 51:
                aqi_tier = "moderate"
            else:
                aqi_tier = "low"

    # Never downgrade below the active standard's AQI severity OR current PM2.5 risk
    return pm_tier if rank[pm_tier] >= rank[aqi_tier] else aqi_tier


def _matrix_cell_verdict(row_kind: str, bucket: str, sensitivity_level: str) -> tuple[str, str]:
    """Single source of truth mapping (activity_group, aqi_bucket, sensitivity) -> (verdict_key, short_label)."""
    vulnerable = sensitivity_level in ("elevated", "high")
    if row_kind == "vigorous":
        if bucket == "good_satisfactory":
            return ("favorable", "Normal schedule")
        if bucket == "moderate":
            return ("reduce_intensity" if vulnerable else "manageable_traffic", "Cap effort / avoid traffic" if vulnerable else "Monitor & avoid traffic")
        return ("modify_indoors", "Move indoors")
    # light walking / daily transit
    if bucket == "good_satisfactory":
        return ("favorable", "All durations ok")
    if bucket == "moderate":
        return ("proceed_precautions" if vulnerable else "manageable_traffic", "Carry fitted mask" if vulnerable else "Avoid main roads")
    return ("proceed_precautions" if not vulnerable else "modify_indoors", "Under 20 min with N95" if not vulnerable else "Limit outdoor trips")


def generate_daily_routine_plan(
    observation: dict[str, Any],
    forecast: list[dict[str, Any]],
    household: dict[str, Any],
    aqi_standard: str = "cpcb_india",
) -> dict[str, Any]:
    pollutants = observation.get("pollutants", {})
    pm25 = (pollutants.get("pm25") or {}).get("value")
    pm10 = (pollutants.get("pm10") or {}).get("value")
    weather = observation.get("weather", {})
    wind_kmh = weather.get("wind_speed_kmh")

    indices = observation.get("indices", {})
    if aqi_standard == "cpcb_india":
        idx_block = indices.get("cpcb_official") if indices.get("cpcb_official", {}).get("eligible") else indices.get("cpcb_indicative", {})
    else:
        idx_block = indices.get("us_epa", {})

    aqi_val = idx_block.get("aqi")
    aqi_cat = idx_block.get("category") or "Unknown"

    sensitivity = household.get("sensitivity_level", "standard")
    has_children = bool(household.get("has_children", False))
    has_older = bool(household.get("has_older_adults", False))
    has_hepa = bool(household.get("filtration_available", False))
    budget = household.get("budget_tier", "affordable")
    commute_modes = household.get("commute_modes", ["public_transit"])

    risk = _determine_risk_tier(pm25, aqi_val, aqi_standard, sensitivity, has_children, has_older)

    # Find best dispersion forecast hour (lowest PM2.5 in next 24h)
    best_window_label = "Midday (12:00 to 15:30 local time)"
    next_24 = forecast[:24] if forecast else []
    valid_fc = [f for f in next_24 if f.get("pm25_ugm3") is not None]
    if valid_fc:
        best_pt = min(valid_fc, key=lambda x: float(x["pm25_ugm3"]))
        best_ts = best_pt.get("timestamp", "")
        best_pm = best_pt.get("pm25_ugm3")
        best_window_label = f"Forecast lowest PM2.5 around {best_ts[:16].replace('T', ' ')} UTC ({best_pm} ug/m3 modeled)"

    kind_labels = {
        "station_measurement": "station measurement",
        "community_sensor": "community sensor",
        "modeled_forecast": "model estimate",
        "demo_fixture": "illustrative sample",
    }
    raw_kind = str(observation.get("data_kind") or "modeled_forecast")
    human_kind = kind_labels.get(raw_kind, raw_kind.replace("_", " "))
    source_summary = f"{observation.get('provider_label')} ({human_kind})"
    observed_at = observation.get("observed_at")

    if risk == "severe_or_very_poor":
        summary = (
            f"Latest available readings ({source_summary}) show high particulate levels"
            + (f" (PM2.5 {pm25} ug/m3)" if pm25 is not None else "")
            + ". Shift strenuous exercise indoors, keep windows closed during inversion hours, and protect sensitive household members."
        )
    elif risk == "poor_or_moderate_elevated":
        summary = (
            f"Current air quality is elevated ({aqi_cat}"
            + (f", PM2.5 {pm25} ug/m3" if pm25 is not None else "")
            + "). Limit prolonged outdoor exertion, prefer enclosed transit for commutes, and time brief ventilation to dispersion hours."
        )
    elif risk == "moderate":
        summary = (
            f"Conditions are moderate ({aqi_cat}). Most routine travel is manageable, while children, older adults, and sensitive individuals "
            "should avoid intense exertion directly beside heavy traffic roads."
        )
    else:
        summary = (
            f"Current available readings indicate relatively lower pollution ({aqi_cat}). Take advantage of cleaner outdoor hours for walking or "
            "cross-ventilation while continuing low-emission daily habits."
        )

    actions: list[dict[str, Any]] = []

    # MORNING
    if risk in ("severe_or_very_poor", "poor_or_moderate_elevated"):
        actions.append({
            "time_block": "morning",
            "action_title": "Move morning workout indoors and verify school-commute mask fit",
            "why_it_matters": (
                "Cool morning temperatures and low wind speeds trap combustion and dust emissions close to the ground; brisk outdoor exercise multiplies inhaled particle volume."
            ),
            "suggested_time": "06:00 to 09:30 local time",
            "expected_benefit": "Reduces peak morning particulate inhalation during inversion hours.",
            "alternative_action": "Wait for the midday dispersion window before taking any brief outdoor walk.",
            "estimated_cost": "Free (or existing N95/KN95 respirator)",
            "difficulty": "easy",
            "evidence_source": "WHO 2021 Air Quality Guidelines & CPCB Advisory Guidance",
        })
    else:
        actions.append({
            "time_block": "morning",
            "action_title": "Schedule outdoor walk or light exercise away from main arterial roads",
            "why_it_matters": "Vehicle exhaust NO2 and ultrafine particles drop sharply 100 to 200 meters away from busy intersections.",
            "suggested_time": "07:00 to 09:00 local time",
            "expected_benefit": "Supports routine physical activity with lower roadside exhaust exposure.",
            "alternative_action": "Shift activity to an indoor space if wind drops and haze visibly increases.",
            "estimated_cost": "Free",
            "difficulty": "easy",
            "evidence_source": "WHO Ambient Air Quality & Urban Microenvironment Guidance",
        })

    # AFTERNOON
    if risk == "severe_or_very_poor":
        actions.append({
            "time_block": "afternoon",
            "action_title": "Keep outdoor play indoor-based; run HEPA filtration on medium-high",
            "why_it_matters": (
                f"Even during midday ({best_window_label}), regional smog episodes often remain well above WHO 24h limits (15 ug/m3)."
            ),
            "suggested_time": "12:30 to 16:00 local time",
            "expected_benefit": "Maintains cleaner indoor breathing zones for study, remote work, and children.",
            "alternative_action": "If indoor CO2 rises without filtration, open windows only briefly for 5 to 10 minutes during the lowest hourly reading.",
            "estimated_cost": "Electricity for HEPA fan (or Free window management)",
            "difficulty": "easy",
            "evidence_source": "US EPA Indoor Air Quality & Guide to Air Cleaners in the Home",
        })
    else:
        actions.append({
            "time_block": "afternoon",
            "action_title": "Use midday dispersion window for brief cross-ventilation",
            "why_it_matters": f"Solar warming typically deepens the atmospheric mixing layer mid-afternoon ({best_window_label}).",
            "suggested_time": "13:00 to 15:30 local time",
            "expected_benefit": "Dilutes indoor CO2 and cooking emissions while outdoor particulate concentrations dip.",
            "alternative_action": "Keep windows closed and use kitchen exhaust if nearby construction or smoke is visible.",
            "estimated_cost": "Free",
            "difficulty": "easy",
            "evidence_source": "US EPA Indoor Air Quality Ventilation Guidance",
        })

    # EVENING
    commute_alt = "metro/bus transit" if "public_transit" in commute_modes else "carpool or enclosed transit"
    if risk in ("severe_or_very_poor", "poor_or_moderate_elevated"):
        actions.append({
            "time_block": "evening",
            "action_title": f"Choose enclosed {commute_alt} over open walking/cycling in evening traffic",
            "why_it_matters": (
                "Evening rush hour overlaps with falling temperatures, causing rapid re-accumulation of PM2.5 and NO2 along roadways."
            ),
            "suggested_time": "17:30 to 20:30 local time",
            "expected_benefit": "Avoids heavy exertion in traffic plumes while keeping per-trip emissions lower than solo driving.",
            "alternative_action": "Batch errands or shift departure 45 minutes later after peak congestion eases.",
            "estimated_cost": "Standard transit fare",
            "difficulty": "moderate",
            "evidence_source": "UK DESNZ Transport Factors & WHO Urban Exposure Guidance",
        })
    else:
        actions.append({
            "time_block": "evening",
            "action_title": "Take shared transit, carpool, or side-street active commute",
            "why_it_matters": "Replacing solo car trips avoids ~0.166 kg CO2e per km (DESNZ benchmark) while current air readings allow moderate travel.",
            "suggested_time": "17:30 to 19:30 local time",
            "expected_benefit": "Reduces household transport greenhouse emissions without elevated smog dose.",
            "alternative_action": "Use public transit if unexpected local dust or smoke develops.",
            "estimated_cost": "Free or low transit fare",
            "difficulty": "easy",
            "evidence_source": "UK DESNZ / DEFRA 2024 GHG Conversion Factors",
        })

    # NIGHT
    if has_hepa:
        night_title = "Run bedroom HEPA purifier continuously on low/sleep mode with doors closed"
        night_alt = "Inspect pre-filter dust buildup before sleep if airflow sounds muffled."
        night_cost = "Routine electricity (~15-40W)"
    else:
        night_title = "Seal bedroom window gaps, run kitchen exhaust after dinner, and avoid incense/coils"
        night_alt = (
            "Consider prioritizing a single bedroom True HEPA purifier sized for the room volume."
            if budget != "free"
            else "Damp-mop bedroom floor in the evening to limit dust re-suspension overnight."
        )
        night_cost = "Free" if budget == "free" else "Low (weatherstripping tape)"

    actions.append({
        "time_block": "night",
        "action_title": night_title,
        "why_it_matters": (
            "Families spend 7 to 9 continuous hours in bedrooms overnight while nighttime surface inversions often drive outdoor PM2.5 to daily highs."
            + (f" Current wind speed is {wind_kmh} km/h." if wind_kmh is not None else "")
        ),
        "suggested_time": "21:00 to 06:00 local time",
        "expected_benefit": "Reduces overnight fine-particle buildup in sleeping spaces.",
        "alternative_action": night_alt,
        "estimated_cost": night_cost,
        "difficulty": "easy",
        "evidence_source": "US EPA Indoor Air Quality & Guide to Air Cleaners in the Home",
    })

    return {
        "location_label": observation.get("location_label"),
        "aqi_standard": aqi_standard,
        "aqi_value": aqi_val,
        "aqi_category": aqi_cat,
        "pm25_ugm3": pm25,
        "pm10_ugm3": pm10,
        "wind_kmh": wind_kmh,
        "risk_tier": risk,
        "data_kind": observation.get("data_kind"),
        "source_label": source_summary,
        "observed_at": observed_at,
        "is_demo": bool(observation.get("is_demo", False)),
        "summary": summary,
        "summary_i18n": {
            "key": f"serverKeys.planSummary.{risk}",
            "params": {
                "source": observation.get("provider_label") or "Provider",
                "aqiCategory": aqi_cat,
                "pm25": pm25 if pm25 is not None else "N/A",
            },
        },
        "actions": actions,
    }


def evaluate_exposure_advice(
    observation: dict[str, Any],
    activity: str,
    duration_minutes: int,
    sensitivity_level: str,
    aqi_standard: str = "cpcb_india",
) -> dict[str, Any]:
    pollutants = observation.get("pollutants", {})
    pm25 = (pollutants.get("pm25") or {}).get("value")
    pm10 = (pollutants.get("pm10") or {}).get("value")
    o3 = (pollutants.get("o3") or {}).get("value")
    no2 = (pollutants.get("no2") or {}).get("value")

    indices = observation.get("indices", {})
    if aqi_standard == "cpcb_india":
        idx_block = indices.get("cpcb_official") if indices.get("cpcb_official", {}).get("eligible") else indices.get("cpcb_indicative", {})
    else:
        idx_block = indices.get("us_epa", {})

    aqi_val = idx_block.get("aqi")
    aqi_cat = idx_block.get("category") or "Unavailable"

    high_exertion = activity in ("outdoor_exercise", "cycling", "childrens_play", "outdoor_work")
    long_duration = duration_minutes >= 45
    risk = _determine_risk_tier(pm25, aqi_val, aqi_standard, sensitivity_level, activity == "childrens_play", False)
    active_bucket = _band_bucket_from_risk(risk)
    row_kind = "vigorous" if high_exertion else "light"
    matrix_verdict_key, matrix_cell_text = _matrix_cell_verdict(row_kind, active_bucket, sensitivity_level)

    activity_labels = {
        "outdoor_exercise": "Outdoor Exercise / Running",
        "walking": "Brisk Walking",
        "cycling": "Cycling",
        "childrens_play": "Children's Outdoor Play",
        "school_commute": "School Commute",
        "general_travel": "General Travel / Errands",
        "outdoor_work": "Outdoor Work",
    }

    # Single source of truth: active row + band determines verdict so verdict & matrix NEVER contradict.
    if risk == "unavailable":
        verdict_key = "measurement_unavailable"
        verdict = "Air-Quality Data Unavailable"
        recommendation = (
            "Current air-quality information is unavailable. We cannot reliably assess outdoor conditions at this time."
        )
        alternative = "Retry live telemetry fetch or avoid assuming safe outdoor conditions until fresh data loads."
    elif risk == "severe_or_very_poor" or matrix_verdict_key == "modify_indoors":
        verdict_key = "modify_indoors"
        verdict = "Modify or Move Indoors"
        recommendation = (
            f"For {activity_labels.get(activity, activity)} ({duration_minutes} min), current conditions ({aqi_cat}"
            + (f", PM2.5 {pm25} ug/m3" if pm25 is not None else "")
            + ") require moving vigorous activity indoors or shortening any unavoidable trip."
        )
        alternative = "Replace with an indoor session or wait until air quality improves below Poor thresholds."
    elif matrix_verdict_key == "reduce_intensity" or (risk == "poor_or_moderate_elevated" and (high_exertion or long_duration)):
        verdict_key = "reduce_intensity"
        verdict = "Reduce Intensity and Duration"
        recommendation = (
            f"{activity_labels.get(activity, activity)} for {duration_minutes} minutes increases breathing rate during elevated pollution ({aqi_cat}). "
            "Shorten outdoor duration under 25 minutes and avoid roadside traffic corridors."
        )
        alternative = "Substitute low-exertion indoor mobility or delay until midday dispersion."
    elif matrix_verdict_key == "proceed_precautions":
        verdict_key = "proceed_precautions"
        verdict = "Proceed Briefly with Precautions"
        recommendation = (
            f"Brief {activity_labels.get(activity, activity)} ({duration_minutes} min) aligns with reduced-duration limits; "
            "keep effort low, stay under 20 minutes at Poor air, and wear a fitted respirator if sensitive."
        )
        alternative = "Switch to indoor or enclosed transit if respiratory discomfort starts."
    elif matrix_verdict_key == "manageable_traffic":
        verdict_key = "manageable_traffic"
        verdict = "Generally Manageable with Traffic Awareness"
        recommendation = (
            f"Current readings ({aqi_cat}) allow {activity_labels.get(activity, activity)} for most individuals. "
            "Stay clear of congested arterial roads and watch comfort above 45 minutes."
        )
        alternative = "Shift routes to parks set back from vehicle lanes."
    else:
        verdict_key = "favorable"
        verdict = "Favorable Current Conditions"
        recommendation = (
            f"Latest available readings ({aqi_cat}) indicate relatively low ambient particulate concentrations for {activity_labels.get(activity, activity)}."
        )
        alternative = "Re-check updated readings later in the day if wind speed drops sharply."

    activity_matrix = [
        {
            "row_key": "vigorous",
            "label": "Vigorous Sport / Running",
            "good_satisfactory": _matrix_cell_verdict("vigorous", "good_satisfactory", sensitivity_level)[1],
            "moderate": _matrix_cell_verdict("vigorous", "moderate", sensitivity_level)[1],
            "poor_or_worse": _matrix_cell_verdict("vigorous", "poor_or_worse", sensitivity_level)[1],
            "active_bucket": active_bucket if high_exertion else None,
        },
        {
            "row_key": "light",
            "label": "Light Walk / Transit",
            "good_satisfactory": _matrix_cell_verdict("light", "good_satisfactory", sensitivity_level)[1],
            "moderate": _matrix_cell_verdict("light", "moderate", sensitivity_level)[1],
            "poor_or_worse": _matrix_cell_verdict("light", "poor_or_worse", sensitivity_level)[1],
            "active_bucket": active_bucket if not high_exertion else None,
        },
    ]

    return {
        "activity": activity,
        "activity_label": activity_labels.get(activity, activity),
        "duration_minutes": duration_minutes,
        "sensitivity_level": sensitivity_level,
        "risk_tier": risk,
        "active_matrix_bucket": active_bucket,
        "active_matrix_cell": matrix_cell_text,
        "activity_matrix": activity_matrix,
        "verdict_key": verdict_key,
        "verdict": verdict,
        "recommendation": recommendation,
        "reason": (
            f"Evaluated using {observation.get('provider_label')} data (PM2.5: {pm25} ug/m3, PM10: {pm10} ug/m3, "
            f"NO2: {no2} ug/m3, O3: {o3} ug/m3) against WHO 2021 and {aqi_standard.upper()} thresholds."
        ),
        "alternative_activity": alternative,
        "i18n": {
            "verdict_key": f"serverKeys.exposure.{verdict_key}.verdict",
            "recommendation_key": f"serverKeys.exposure.{verdict_key}.recommendation",
            "alternative_key": f"serverKeys.exposure.{verdict_key}.alternative",
            "reason_key": "serverKeys.exposure.reasonTemplate",
            "disclaimer_key": "serverKeys.exposure.disclaimer",
            "params": {
                "activity": activity,
                "duration": duration_minutes,
                "aqiCategory": aqi_cat,
                "pm25": pm25 if pm25 is not None else "N/A",
                "pm10": pm10 if pm10 is not None else "N/A",
                "no2": no2 if no2 is not None else "N/A",
                "o3": o3 if o3 is not None else "N/A",
                "provider": observation.get("provider_label") or "Open-Meteo",
                "standard": aqi_standard.upper(),
            },
        },
        "environmental_context": {
            "location_label": observation.get("location_label"),
            "aqi_value": aqi_val,
            "aqi_category": aqi_cat,
            "aqi_standard": aqi_standard,
            "data_kind": observation.get("data_kind"),
            "source_label": observation.get("provider_label"),
            "observed_at": observation.get("observed_at"),
            "is_demo": bool(observation.get("is_demo", False)),
        },
        "disclaimer": (
            "Environmental exposure guidance does not guarantee safe exposure and is not a medical diagnosis. "
            "Consult a qualified healthcare professional if you have asthma, cardiovascular disease, or acute respiratory symptoms."
        ),
    }


def assess_environmental_safety_state(
    env_bundle: Optional[dict[str, Any]],
    household: Optional[dict[str, Any]] = None,
    aqi_standard: str = "cpcb_india",
    is_stale_override: Optional[bool] = None,
) -> dict[str, Any]:
    """Classify ambient conditions into one of 6 strict safety states.

    Never equates missing, stale, or insufficient data with safe outdoor conditions.
    """
    hh = household or {}
    sensitivity = hh.get("sensitivity_level", "standard")
    has_children = bool(hh.get("has_children", False))
    has_older = bool(hh.get("has_older_adults", False))
    vulnerable = sensitivity in ("elevated", "high") or has_children or has_older

    if not env_bundle or not env_bundle.get("available") or not env_bundle.get("current"):
        return {
            "state": "external_provider_unavailable",
            "outdoor_suitable": False,
            "risk_tier": "unavailable",
            "pm25_ugm3": None,
            "aqi_value": None,
            "aqi_category": None,
            "aqi_standard": aqi_standard,
            "pollutant_count": 0,
            "headline": "External air-quality providers unavailable",
            "message": "Current air-quality information is unavailable. We cannot reliably assess outdoor conditions at this time.",
            "action_guidance": "Retry live data fetch before planning outdoor exercise or active commuting.",
        }

    current = env_bundle["current"]
    pollutants = current.get("pollutants", {}) or {}
    pm25 = (pollutants.get("pm25") or {}).get("value")
    pm10 = (pollutants.get("pm10") or {}).get("value")
    no2 = (pollutants.get("no2") or {}).get("value")
    o3 = (pollutants.get("o3") or {}).get("value")
    so2 = (pollutants.get("so2") or {}).get("value")
    co = (pollutants.get("co") or {}).get("value")
    present_values = [v for v in (pm25, pm10, no2, o3, so2, co) if v is not None]
    pollutant_count = len(present_values)

    indices = current.get("indices", {}) or {}
    if aqi_standard == "cpcb_india":
        official = indices.get("cpcb_official") or {}
        idx_block = official if official.get("eligible") else (indices.get("cpcb_indicative") or {})
    else:
        idx_block = indices.get("us_epa") or {}

    aqi_val = idx_block.get("aqi")
    aqi_cat = idx_block.get("category")
    idx_eligible = bool(idx_block.get("eligible"))

    freshness = current.get("freshness") or {}
    is_stale = bool(is_stale_override if is_stale_override is not None else freshness.get("is_stale"))

    if is_stale:
        return {
            "state": "stale_measurement",
            "outdoor_suitable": False,
            "risk_tier": "unavailable",
            "pm25_ugm3": pm25,
            "aqi_value": aqi_val,
            "aqi_category": aqi_cat,
            "aqi_standard": aqi_standard,
            "pollutant_count": pollutant_count,
            "headline": "Air-quality reading may be outdated",
            "message": "The latest air-quality reading may be outdated. Refresh the information before making outdoor activity decisions.",
            "action_guidance": "Refresh telemetry before relying on active outdoor travel recommendations.",
        }

    if pollutant_count == 0:
        return {
            "state": "measurement_unavailable",
            "outdoor_suitable": False,
            "risk_tier": "unavailable",
            "pm25_ugm3": pm25,
            "aqi_value": aqi_val,
            "aqi_category": aqi_cat,
            "aqi_standard": aqi_standard,
            "pollutant_count": pollutant_count,
            "headline": "Air-quality measurement unavailable",
            "message": "Current air-quality information is unavailable. We cannot reliably assess outdoor conditions at this time.",
            "action_guidance": "Keep focus on indoor source control and trip reduction until valid readings arrive.",
        }

    if pollutant_count < 3 and (not idx_eligible or aqi_val is None):
        return {
            "state": "insufficient_coverage",
            "outdoor_suitable": False,
            "risk_tier": "unavailable",
            "pm25_ugm3": pm25,
            "aqi_value": aqi_val,
            "aqi_category": aqi_cat,
            "aqi_standard": aqi_standard,
            "pollutant_count": pollutant_count,
            "headline": "Insufficient pollutant coverage",
            "message": "Current air-quality information is incomplete (fewer than 3 measured pollutants). We cannot reliably assess safe outdoor exertion at this time.",
            "action_guidance": "Do not treat partial readings as clean air; prefer indoor-safe or enclosed options.",
        }

    if pm25 is None and aqi_val is None:
        return {
            "state": "measurement_unavailable",
            "outdoor_suitable": False,
            "risk_tier": "unavailable",
            "pm25_ugm3": None,
            "aqi_value": None,
            "aqi_category": aqi_cat,
            "aqi_standard": aqi_standard,
            "pollutant_count": pollutant_count,
            "headline": "Air-quality measurement unavailable",
            "message": "Current air-quality information is unavailable. We cannot reliably assess outdoor conditions at this time.",
            "action_guidance": "Keep focus on indoor source control and trip reduction until valid readings arrive.",
        }

    risk = _determine_risk_tier(pm25, aqi_val, aqi_standard, sensitivity, has_children, has_older)

    if pm25 is None and aqi_val is not None and not idx_eligible:
        return {
            "state": "insufficient_coverage",
            "outdoor_suitable": False,
            "risk_tier": "unavailable",
            "pm25_ugm3": None,
            "aqi_value": aqi_val,
            "aqi_category": aqi_cat,
            "aqi_standard": aqi_standard,
            "pollutant_count": pollutant_count,
            "headline": "Insufficient PM2.5 and index eligibility",
            "message": "Current PM2.5 reading and index completeness criteria are not met. We cannot reliably assess outdoor conditions at this time.",
            "action_guidance": "Prefer indoor sustainability actions until complete station or modeled PM2.5 readings return.",
        }

    if risk != "low":
        return {
            "state": "verified_elevated_pollution",
            "outdoor_suitable": False,
            "risk_tier": risk,
            "pm25_ugm3": pm25,
            "aqi_value": aqi_val,
            "aqi_category": aqi_cat,
            "aqi_standard": aqi_standard,
            "pollutant_count": pollutant_count,
            "headline": f"Elevated ambient pollution ({aqi_cat or 'Elevated'})",
            "message": (
                f"Verified conditions exceed your household threshold ({aqi_cat or 'Elevated'}"
                + (f", PM2.5 {pm25} ug/m3" if pm25 is not None else "")
                + "). Prioritize indoor protection and enclosed transit over strenuous outdoor commuting."
            ),
            "action_guidance": "Favor indoor air protection, zero burning, and enclosed metro/bus/carpool shifts.",
        }

    return {
        "state": "within_threshold",
        "outdoor_suitable": True,
        "risk_tier": "low",
        "pm25_ugm3": pm25,
        "aqi_value": aqi_val,
        "aqi_category": aqi_cat,
        "aqi_standard": aqi_standard,
        "pollutant_count": pollutant_count,
        "headline": f"Conditions below threshold ({aqi_cat or 'Low'})",
        "message": (
            f"Fresh readings ({aqi_cat or 'Low'}"
            + (f", PM2.5 {pm25} ug/m3" if pm25 is not None else "")
            + ") fall below elevated-risk thresholds"
            + (" for sensitive household profiles." if vulnerable else ".")
        ),
        "action_guidance": "Both enclosed low-emission transit and moderate active mobility along low-traffic streets are viable.",
    }


def generate_sustainable_recommendations(
    env_bundle: Optional[dict[str, Any]],
    forecast: list[dict[str, Any]],
    household: Optional[dict[str, Any]] = None,
    aqi_standard: str = "cpcb_india",
    category_filter: str = "all",
    is_stale_override: Optional[bool] = None,
) -> dict[str, Any]:
    """Build deterministic personalized recommendations across all 4 lifestyle domains."""
    hh = household or {}
    assessment = assess_environmental_safety_state(
        env_bundle, household=hh, aqi_standard=aqi_standard, is_stale_override=is_stale_override
    )
    current = (env_bundle or {}).get("current") or {}
    location_label = current.get("location_label") or "your city"
    budget = hh.get("budget_tier", "affordable")
    has_hepa = bool(hh.get("filtration_available", False))
    work_schedule = hh.get("work_schedule", "standard_day")
    commute_modes = hh.get("commute_modes") or ["public_transit"]
    outdoor_ok = bool(assessment["outdoor_suitable"])

    best_hour_note = "Midday (11:00 to 15:30 local time)"
    valid_fc = [pt for pt in (forecast or [])[:24] if pt.get("pm25_ugm3") is not None]
    if valid_fc:
        best_pt = min(valid_fc, key=lambda x: float(x["pm25_ugm3"]))
        best_hour_note = f"Forecast lowest PM2.5 around {best_pt['timestamp']} ({best_pt['pm25_ugm3']} ug/m3)"

    active_timing = (
        "Schedule off-main-road walking or cycling during cleaner hours."
        if outdoor_ok
        else f"Defer active outdoor trips until verified air quality improves ({best_hour_note})."
    )
    active_cost = "Free"

    items: list[dict[str, Any]] = [
        # --- Transportation ---
        {
            "key": "shift_public_metro",
            "category": "transportation",
            "recommended_action": f"Shift single-occupant car/two-wheeler commutes in {location_label} to metro rail or enclosed bus",
            "explanation": "Urban metro rail cuts tailpipe emissions per passenger-km sharply while avoiding street-level breathing exertion during poor air.",
            "environmental_relevance": "Reduces tailpipe NOx and urban congestion emissions relative to private petrol/diesel cars (DESNZ 2024 benchmark: 0.00728 vs 0.16591 kg CO2e/pkm).",
            "expected_benefit": "Saves roughly 1.59 kg CO2e per 10 km car trip replaced by metro without increasing inhaled PM2.5.",
            "suitable_timing": "All commuter hours; strongly favored when ambient pollution is elevated.",
            "estimated_cost": "Standard daily metro/bus fare",
            "difficulty": "easy" if "public_transit" in commute_modes else "moderate",
            "alternative": "Form a 2-to-3 person carpool with cabin air set to recirculate.",
            "source_or_assumptions": "UK DESNZ / DEFRA 2024 GHG Conversion Factors (international reference benchmark; India grid intensity varies).",
        },
        {
            "key": "carpool_shared_commute",
            "category": "transportation",
            "recommended_action": "Consolidate regular work/school rides into a 2-to-3 occupant carpool with closed cabin recirculation",
            "explanation": "Splitting one daily vehicle across multiple passengers lowers per-person fuel burn when rail corridors are unavailable.",
            "environmental_relevance": "Sharing 1 car among 3 commuters reduces per-passenger-km emissions by two-thirds compared with solo driving.",
            "expected_benefit": "Saves ~1.11 kg CO2e per 10 km solo car trip while keeping windows sealed in traffic.",
            "suitable_timing": f"Morning and evening peak runs aligned with {work_schedule.replace('_', ' ')} schedule.",
            "estimated_cost": "Reduces fuel cost per passenger",
            "difficulty": "moderate",
            "alternative": "Park-and-ride to the nearest metro or suburban rail station.",
            "source_or_assumptions": "DESNZ 2024 passenger-km occupancy model assuming 1 vehicle replaces 2 to 3 single-occupancy trips.",
        },
        {
            "key": "electric_mobility_shift",
            "category": "transportation",
            "recommended_action": "Choose electric e-rickshaw, electric bus, or EV shared ride for short feeder legs",
            "explanation": "Zero-tailpipe drivetrain removes direct curbside NO2 and brake-adjacent combustion exhaust along neighborhood roads.",
            "environmental_relevance": "Eliminates street-level exhaust pollutants; lifecycle CO2 depends on regional power generation mix.",
            "expected_benefit": "Reference estimate ~0.044 kg CO2e/pkm vs 0.166 kg CO2e/pkm petrol car (DESNZ BEV benchmark).",
            "suitable_timing": "Year-round first/last-mile feeder legs; prefer enclosed electric bus when outdoor AQI is elevated.",
            "estimated_cost": "Comparable shared-ride fare" if budget in ("free", "affordable") else "Low-to-medium transit/lease cost",
            "difficulty": "easy",
            "alternative": "Combine weekly trips into one shared cab or bus errand loop.",
            "source_or_assumptions": "UK DESNZ BEV reference benchmark; Indian grid emission intensity (~0.716 kg CO2/kWh) narrows lifecycle CO2 savings unless charged cleanly.",
        },
        {
            "key": "active_mobility_safe_window",
            "category": "transportation",
            "recommended_action": (
                "Walk or cycle short neighborhood errands on side streets away from arterial traffic"
                if outdoor_ok
                else "Hold active walking/cycling until air-quality telemetry confirms fresh, below-threshold conditions"
            ),
            "explanation": (
                "Current fresh telemetry is below decision thresholds, making short zero-emission neighborhood walks practical."
                if outdoor_ok
                else assessment["message"]
            ),
            "environmental_relevance": "Walking and cycling have zero direct tailpipe emissions, but heavy breathing in smog or unverified air increases inhaled particle dose.",
            "expected_benefit": (
                "Eliminates short cold-start car emissions (~0.83 kg CO2e per 5 km trip) safely."
                if outdoor_ok
                else "Prevents unverified respiratory particle exposure while still avoiding cold-start car trips via trip batching."
            ),
            "suitable_timing": active_timing,
            "estimated_cost": active_cost,
            "difficulty": "easy",
            "alternative": "Use enclosed bus, metro, or batch non-urgent errands cleanly indoors.",
            "source_or_assumptions": "ClearAir AI safety gate combining WHO 2021, CPCB NAQI / US EPA breakpoints, and freshness validation.",
        },
        # --- Household ---
        {
            "key": "clean_cooking_exhaust",
            "category": "household",
            "recommended_action": "Cook with electric induction or vented LPG, run chimney/exhaust on every stove session, and keep combustion zeroed",
            "explanation": "US EPA notes indoor pollutant concentrations can reach 2 to 5x outdoor air during unvented cooking and indoor smoke.",
            "environmental_relevance": "Curbs acute indoor PM2.5 and NO2 spikes while cutting solid-fuel or LPG demand over time.",
            "expected_benefit": "Sharply reduces peak kitchen PM2.5 and NO2 exposure for everyone indoors.",
            "suitable_timing": "Every cooking period, especially mornings and evenings when outdoor dispersion is low.",
            "estimated_cost": "Free (exhaust usage)" if budget == "free" else "Low (~single induction cooktop Rs 1,800-3,500)",
            "difficulty": "easy",
            "alternative": "Open kitchen exhaust window and close doors to bedrooms during frying if hood exhaust is missing.",
            "source_or_assumptions": "US EPA Indoor Air Quality & WHO Household Air Pollution guidance.",
        },
        {
            "key": "hepa_efficiency_appliances",
            "category": "household",
            "recommended_action": (
                "Run your bedroom True HEPA unit in Low/Auto sleep mode with sealed doors and maintain 5-star AC recirculation settings"
                if has_hepa
                else "Run AC on indoor recirculation rather than fresh-air intake during smog and seal window sashes with draft tape"
            ),
            "explanation": "Keeping envelope leakage low prevents outdoor PM2.5 infiltration while keeping purifier/cooling wattage modest.",
            "environmental_relevance": "Right-sized runtime cuts unnecessary kWh draw on regional coal/gas thermal grids.",
            "expected_benefit": "Maintains cleaner bedroom air (~15-40W continuous HEPA draw) without cooling losses.",
            "suitable_timing": "Overnight 21:00 to 07:00 and traffic rush hours.",
            "estimated_cost": "Routine electricity (~Rs 4-8/day)" if has_hepa else "Low (weatherstripping Rs 150-400)",
            "difficulty": "easy",
            "alternative": "Damp-mop bedroom surfaces twice weekly instead of dry sweeping.",
            "source_or_assumptions": "US EPA CADR / 4.8 ACH guidance and residential infiltration control studies.",
        },
        {
            "key": "responsible_electricity_solar",
            "category": "household",
            "recommended_action": "Shift high-draw appliances (laundry, water heating) away from evening grid peaks and check rooftop solar feasibility",
            "explanation": "Evening grid peaks rely disproportionately on thermal fossil dispatch across Indian grids.",
            "environmental_relevance": "Lower peak grid demand directly trims power-sector SO2, NOx, and PM2.5 emissions upwind of cities.",
            "expected_benefit": "Lowers monthly kWh bills and upstream grid emissions intensity without sacrificing indoor filtration.",
            "suitable_timing": "Run heavy appliances between 11:00 and 16:00 rather than 18:30 to 22:30.",
            "estimated_cost": "Free (load shifting); medium/planned for rooftop solar",
            "difficulty": "easy" if budget in ("free", "affordable") else "planned",
            "alternative": "Unplug standby electronics and set refrigerator/geyser timers cleanly.",
            "source_or_assumptions": "IEA / CEA India grid peak load & rooftop solar benchmark assumptions.",
        },
        # --- Waste ---
        {
            "key": "zero_open_burning",
            "category": "waste",
            "recommended_action": "Keep yard trimmings, garden leaves, and packaging out of open burning piles and report local waste fires to municipal helplines",
            "explanation": "Open low-temperature burning releases dense toxic PM2.5, PAHs, and dioxins right at neighborhood breathing height.",
            "environmental_relevance": "Directly prevents hyper-local evening smoke pockets during low-wind winter inversions.",
            "expected_benefit": "Avoids acute neighborhood smoke spikes for children, older adults, and nearby homes.",
            "suitable_timing": "Year-round neighborhood practice, critical from October through February.",
            "estimated_cost": "Free",
            "difficulty": "easy",
            "alternative": "Mulch dry garden leaves around planters or drop at ward composting bins.",
            "source_or_assumptions": "CPCB municipal solid waste guidelines & WHO open-burning health advisory.",
        },
        {
            "key": "waste_segregation_compost",
            "category": "waste",
            "recommended_action": "Separate wet kitchen organics, dry clean recyclables, and household hazardous e-waste/batteries daily",
            "explanation": "Dry uncontaminated plastics/paper go to recyclers instead of landfills or informal burning.",
            "environmental_relevance": "Cuts landfill methane emissions and removes chlorinated plastics from accidental waste fires.",
            "expected_benefit": "Improves municipal recycling recovery rates cleanly inside your apartment or home.",
            "suitable_timing": "Daily 5-minute kitchen sorting before morning collection.",
            "estimated_cost": "Free (reused bins)",
            "difficulty": "easy",
            "alternative": "Start with 2-bin wet/dry separation if building lacks 3-stream pickup.",
            "source_or_assumptions": "Solid Waste Management Rules (MoEFCC India) household source-segregation protocol.",
        },
        # --- Everyday lifestyle ---
        {
            "key": "trip_chaining_window",
            "category": "everyday_lifestyle",
            "recommended_action": "Batch grocery, pharmacy, and banking errands into one single consolidated loop",
            "explanation": "Combining 3 short single-purpose vehicle trips into 1 loop eliminates cold-engine catalytic lag.",
            "environmental_relevance": "Cold-start vehicle trips emit disproportionately high CO, VOCs, and particulates per kilometer.",
            "expected_benefit": "Cuts vehicle-km and local congestion emissions proportionally while saving household time.",
            "suitable_timing": best_hour_note if outdoor_ok else "Consolidate into one enclosed transit or combined errand trip.",
            "estimated_cost": "Saves fuel and transit fare",
            "difficulty": "easy",
            "alternative": "Coordinate combined apartment bulk deliveries instead of multiple single-item rider trips.",
            "source_or_assumptions": "Standard urban cold-start tailpipe emission & trip-chaining assumptions.",
        },
        {
            "key": "low_voc_home_care",
            "category": "everyday_lifestyle",
            "recommended_action": "Swap aerosol sprays, synthetic air fresheners, and incense for unscented liquid cleaners and damp microfiber cloths",
            "explanation": "Sprays and fragrances emit indoor VOCs that form secondary fine particulates without masking actual sources.",
            "environmental_relevance": "Eliminates everyday indoor chemical emissions across closed winter living rooms.",
            "expected_benefit": "Lowers chronic indoor irritating gases and keeps True HEPA carbon filters lasting longer.",
            "suitable_timing": "Ongoing household purchasing switch on next refill.",
            "estimated_cost": "Neutral / often saves money",
            "difficulty": "easy",
            "alternative": "Diluted mild soap and wet wiping remove settled dust effectively.",
            "source_or_assumptions": "US EPA Safer Choice & Indoor Air Source Control guidance.",
        },
    ]

    if category_filter and category_filter != "all":
        filtered = [it for it in items if it["category"] == category_filter]
    else:
        filtered = items

    return {
        "assessment": assessment,
        "location_label": location_label,
        "aqi_standard": aqi_standard,
        "cleanest_window": best_hour_note,
        "recommendations": filtered,
        "methodology": {
            "air_quality_gate": "Evaluated against CPCB NAQI (2014) or US EPA (May 2024) + WHO 2021 limits with explicit stale/missing-data safety blocks.",
            "emissions_reference": "Transport emission comparisons use UK DESNZ / DEFRA 2024 factors as international reference benchmarks cleanly separated from personal exposure risk.",
            "personalization_inputs": [
                f"aqi_standard={aqi_standard}",
                f"sensitivity={hh.get('sensitivity_level', 'standard')}",
                f"budget={budget}",
                f"filtration_available={has_hepa}",
                f"work_schedule={work_schedule}",
            ],
        },
    }
