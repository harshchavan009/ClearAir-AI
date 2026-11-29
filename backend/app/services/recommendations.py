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


def _determine_risk_tier(
    pm25: Optional[float],
    aqi_value: Optional[int],
    aqi_standard: str,
    sensitivity_level: str,
    has_children: bool,
    has_older_adults: bool,
) -> str:
    vulnerable = sensitivity_level in ("elevated", "high") or has_children or has_older_adults
    if pm25 is not None:
        if pm25 >= 120 or (vulnerable and pm25 >= 90):
            return "severe_or_very_poor"
        if pm25 >= 60 or (vulnerable and pm25 >= 40):
            return "poor_or_moderate_elevated"
        if pm25 >= 25:
            return "moderate"
        return "low"
    if aqi_value is not None:
        if aqi_standard == "cpcb_india":
            if aqi_value >= 301:
                return "severe_or_very_poor"
            if aqi_value >= 201 or (vulnerable and aqi_value >= 120):
                return "poor_or_moderate_elevated"
            if aqi_value >= 101:
                return "moderate"
            return "low"
        else:
            if aqi_value >= 201:
                return "severe_or_very_poor"
            if aqi_value >= 151 or (vulnerable and aqi_value >= 101):
                return "poor_or_moderate_elevated"
            if aqi_value >= 51:
                return "moderate"
            return "low"
    return "unavailable"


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

    high_exertion = activity in ("outdoor_exercise", "cycling", "childrens_play")
    long_duration = duration_minutes >= 45
    risk = _determine_risk_tier(pm25, aqi_val, aqi_standard, sensitivity_level, activity == "childrens_play", False)

    activity_labels = {
        "outdoor_exercise": "Outdoor Exercise / Running",
        "walking": "Brisk Walking",
        "cycling": "Cycling",
        "childrens_play": "Children's Outdoor Play",
        "school_commute": "School Commute",
        "general_travel": "General Travel / Errands",
        "outdoor_work": "Outdoor Work",
    }

    if risk == "severe_or_very_poor":
        verdict_key = "modify_indoors"
        verdict = "Modify or Move Indoors"
        recommendation = (
            f"For {activity_labels.get(activity, activity)} ({duration_minutes} min), current conditions indicate elevated particulate levels"
            + (f" (PM2.5 {pm25} ug/m3)" if pm25 is not None else "")
            + ". Moving strenuous activity indoors or shortening outdoor time substantially lowers cumulative dose."
        )
        alternative = "Replace with an indoor workout/play session or postpone until modeled dispersion improves."
    elif risk == "poor_or_moderate_elevated":
        if high_exertion or long_duration:
            verdict_key = "reduce_intensity"
            verdict = "Reduce Intensity and Duration"
            recommendation = (
                f"{activity_labels.get(activity, activity)} for {duration_minutes} minutes increases breathing rate during elevated pollution ({aqi_cat}). "
                "Shorten duration under 25 to 30 minutes, lower intensity, and avoid roadside corridors."
            )
            alternative = "Substitute low-exertion indoor mobility or wait for the midday dispersion trough."
        else:
            verdict_key = "proceed_precautions"
            verdict = "Proceed Briefly with Precautions"
            recommendation = (
                f"Short {activity_labels.get(activity, activity)} ({duration_minutes} min) carries lower dose than vigorous sport, "
                "though sensitive individuals should carry a properly fitted respirator and take shaded, low-traffic paths."
            )
            alternative = "Use enclosed public transport if symptoms like throat irritation appear."
    elif risk == "moderate":
        verdict_key = "manageable_traffic"
        verdict = "Generally Manageable with Traffic Awareness"
        recommendation = (
            f"Current readings ({aqi_cat}) allow {activity_labels.get(activity, activity)} for most individuals. "
            "Sensitive groups should monitor comfort during durations over 45 minutes and stay clear of congested roads."
        )
        alternative = "Move activity to parks set back from vehicle lanes."
    else:
        verdict_key = "favorable"
        verdict = "Favorable Current Conditions"
        recommendation = (
            f"Latest available readings ({aqi_cat}) indicate relatively low ambient particulate concentrations for {activity_labels.get(activity, activity)}."
        )
        alternative = "Re-check updated readings later in the day if wind speed drops sharply."

    return {
        "activity": activity,
        "activity_label": activity_labels.get(activity, activity),
        "duration_minutes": duration_minutes,
        "sensitivity_level": sensitivity_level,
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
