"""Indoor Clean-Air Coach assessment and CADR sizing engine.

Implements US EPA Guide to Air Cleaners in the Home sizing principles:
- Base guideline: minimum particulate CADR of ~0.65 CFM per sq ft (assuming 8 ft ceiling, ~4.875 ACH).
- Volume-scaled formula for rooms with custom ceiling heights: CADR (CFM) = (Area * Height * Target_ACH) / 60
  where target ACH = 4.875 (equivalent to EPA's 0.65 CFM/sq ft at 8 ft).
- Never treats an estimate as a measured indoor reading.
- Never recommends houseplants, scented candles, fragrances, or unsafe DIY filters as particle filtration.
"""

from __future__ import annotations

from typing import Any, Optional

ROOM_LABELS = {
    "bedroom": "Bedroom",
    "living_room": "Living Room",
    "kitchen": "Kitchen",
    "childrens_room": "Children's Room",
    "study_room": "Study Room",
}

TARGET_ACH = 4.875  # Matches US EPA 0.65 CFM/sq ft baseline at 8 ft ceiling: (1 * 8 * 4.875)/60 = 0.65


def compute_recommended_cadr_cfm(area_sqft: float, ceiling_height_ft: float) -> dict[str, float]:
    volume_cuft = area_sqft * ceiling_height_ft
    recommended_cadr = round((volume_cuft * TARGET_ACH) / 60.0)
    epa_8ft_rule = round(area_sqft * 0.65)
    return {
        "area_sqft": round(area_sqft, 1),
        "ceiling_height_ft": round(ceiling_height_ft, 1),
        "room_volume_cuft": round(volume_cuft, 1),
        "recommended_cadr_cfm": float(recommended_cadr),
        "epa_8ft_baseline_cfm": float(epa_8ft_rule),
        "target_ach": TARGET_ACH,
    }


def evaluate_indoor_assessment(
    room_name: str,
    area_sqft: float,
    ceiling_height_ft: float,
    has_indoor_sensor: bool,
    has_hepa_purifier: bool,
    purifier_cadr_cfm: Optional[float],
    ventilation_type: str,
    cooking_fuel: str,
    has_kitchen_exhaust: bool,
    smoke_or_incense_present: bool,
    budget_tier: str,
    measured_pm25_ugm3: Optional[float],
    measured_co2_ppm: Optional[float],
    measured_humidity_pct: Optional[float],
    outdoor_pm25_ugm3: Optional[float],
) -> dict[str, Any]:
    sizing = compute_recommended_cadr_cfm(area_sqft, ceiling_height_ft)
    rec_cadr = sizing["recommended_cadr_cfm"]

    # Indoor data provenance status: never present unmeasured estimates as actual readings.
    if measured_pm25_ugm3 is not None or measured_co2_ppm is not None or measured_humidity_pct is not None:
        indoor_reading_status = {
            "source_kind": "user_entered",
            "label": "User-Entered Indoor Sensor Reading",
            "pm25_ugm3": measured_pm25_ugm3,
            "co2_ppm": measured_co2_ppm,
            "humidity_pct": measured_humidity_pct,
        }
    else:
        indoor_reading_status = {
            "source_kind": "unmeasured_questionnaire_only",
            "label": "No Indoor Sensor Reading Entered (Guidance derived from room questionnaire and outdoor context)",
            "pm25_ugm3": None,
            "co2_ppm": None,
            "humidity_pct": None,
        }

    # Evaluate HEPA coverage adequacy
    purifier_status = "No HEPA purifier configured"
    if has_hepa_purifier:
        if purifier_cadr_cfm is None or purifier_cadr_cfm <= 0:
            purifier_status = "Purifier present, CADR rating not specified; verify label meets recommended CFM."
        elif purifier_cadr_cfm >= rec_cadr:
            purifier_status = f"Adequately sized ({purifier_cadr_cfm:.0f} CFM vs {rec_cadr:.0f} CFM recommended for volume)."
        else:
            deficit = rec_cadr - purifier_cadr_cfm
            purifier_status = (
                f"Undersized for room volume ({purifier_cadr_cfm:.0f} CFM vs {rec_cadr:.0f} CFM recommended; "
                f"shortfall of {deficit:.0f} CFM at full speed)."
            )

    # Ventilation timing guidance based on outdoor PM2.5
    outdoor_high = outdoor_pm25_ugm3 is not None and outdoor_pm25_ugm3 > 60.0
    outdoor_moderate = outdoor_pm25_ugm3 is not None and 30.0 < outdoor_pm25_ugm3 <= 60.0

    if outdoor_high:
        ventilation_guidance = (
            f"Outdoor PM2.5 is elevated ({outdoor_pm25_ugm3:.1f} ug/m3). Keep windows sealed during peak morning/evening "
            "smog and rely on indoor HEPA filtration and exhaust fans only during active cooking."
        )
    elif outdoor_moderate:
        ventilation_guidance = (
            f"Outdoor PM2.5 is moderate ({outdoor_pm25_ugm3:.1f} ug/m3). Open windows briefly during midday dispersion "
            "windows when wind speed rises, and avoid cross-ventilation during rush-hour traffic."
        )
    else:
        ventilation_guidance = (
            "Check your latest local outdoor PM2.5 reading before opening windows; short cross-ventilation windows help "
            "dilute indoor CO2 when outdoor particulate levels are low."
        )

    recommendations: list[dict[str, Any]] = []

    # 1. Source reduction (free)
    if smoke_or_incense_present:
        recommendations.append({
            "item_key": f"{room_name}_stop_indoor_smoke",
            "title": "Eliminate indoor incense, mosquito coils, and smoke sources",
            "tier": "free",
            "priority": "high",
            "why": "Combustion of incense, candles, and coils releases concentrated fine particles (PM2.5) and VOCs directly into breathing zones.",
            "action": "Stop burning incense or scented candles indoors; switch to electric/liquid vaporizers or physical mesh screens for mosquitoes.",
            "evidence_source": "US EPA Indoor Air Quality (Sources of Indoor Pollution)",
        })

    if room_name == "kitchen" or cooking_fuel in ("lpg_gas", "piped_gas", "solid_biomass"):
        exhaust_note = (
            "Run your kitchen exhaust chimney/fan every time you cook and keep it on for 10 minutes afterward."
            if has_kitchen_exhaust
            else "Open a nearby kitchen window with an outward fan during cooking if outdoor air permits, or install a ducted exhaust hood."
        )
        recommendations.append({
            "item_key": f"{room_name}_cooking_exhaust",
            "title": "Capture cooking emissions at the stove",
            "tier": "free" if has_kitchen_exhaust else "affordable",
            "priority": "high",
            "why": "High-heat frying and gas combustion generate sharp indoor PM2.5 and NO2 spikes that disperse into bedrooms.",
            "action": f"{exhaust_note} Cover pots with lids and keep bedroom doors closed while cooking.",
            "evidence_source": "US EPA Indoor Air Quality & WHO Household Air Pollution Guidance",
        })

    # 2. Dust & cleaning (free / affordable)
    recommendations.append({
        "item_key": f"{room_name}_wet_mopping",
        "title": "Switch from dry sweeping to damp mopping and microfiber wiping",
        "tier": "free",
        "priority": "medium",
        "why": "Dry brooms and feather dusters re-suspend settled PM10 and coarse dust back into indoor air.",
        "action": "Wipe hard surfaces and mop floors with damp microfiber cloths twice weekly without strong synthetic fragrances.",
        "evidence_source": "US EPA Guide to Indoor Air Quality",
    })

    if outdoor_high or ventilation_type == "natural_windows":
        recommendations.append({
            "item_key": f"{room_name}_door_window_seals",
            "title": "Seal window gaps and door thresholds during winter smog episodes",
            "tier": "affordable",
            "priority": "high" if outdoor_high else "medium",
            "why": "Drafts around loose window frames allow outdoor PM2.5 to infiltrate steadily even when windows are closed.",
            "action": "Apply inexpensive foam/silicone weatherstripping tape along window sashes and place a draft stopper under exterior doors.",
            "evidence_source": "US EPA Wildfire & Particulate Smoke Indoor Guidance",
        })

    # 3. Filtration sizing (medium / premium, tailored to budget)
    if not has_hepa_purifier or (purifier_cadr_cfm is not None and purifier_cadr_cfm < rec_cadr):
        tier = "medium" if budget_tier in ("free", "affordable", "medium") else "premium"
        recommendations.append({
            "item_key": f"{room_name}_hepa_sizing",
            "title": f"Target True HEPA filtration rated >= {rec_cadr:.0f} CFM CADR for this {ROOM_LABELS.get(room_name, room_name)}",
            "tier": tier,
            "priority": "high" if outdoor_high else "medium",
            "why": (
                f"EPA sizing uses 0.65 CFM per sq ft at an 8 ft ceiling. For {area_sqft:.0f} sq ft at {ceiling_height_ft:.1f} ft "
                f"({sizing['room_volume_cuft']:.0f} cu ft), {rec_cadr:.0f} CFM delivers ~4.9 air changes per hour."
            ),
            "action": (
                "Select a True HEPA (H13) portable cleaner with verified CADR (avoid ionizers or ozone generators). "
                "If upgrading later, prioritize bedrooms first because families spend 7-9 continuous hours sleeping there."
            ),
            "evidence_source": "US EPA Guide to Air Cleaners in the Home (CADR & ACH sizing)",
        })
    else:
        recommendations.append({
            "item_key": f"{room_name}_filter_maintenance",
            "title": "Inspect and clean HEPA pre-filter; schedule main HEPA replacement",
            "tier": "affordable",
            "priority": "medium",
            "why": "A clogged pre-filter drops real-world airflow and reduces effective CADR during heavy smog weeks.",
            "action": "Vacuum the washable mesh pre-filter every 2 weeks (do not wash pleated HEPA paper media unless manufacturer states washable).",
            "evidence_source": "US EPA Guide to Air Cleaners in the Home",
        })

    if measured_co2_ppm is not None and measured_co2_ppm > 1000:
        recommendations.append({
            "item_key": f"{room_name}_co2_dilution",
            "title": "Address elevated indoor CO2 accumulation safely",
            "tier": "free",
            "priority": "high",
            "why": f"User-entered CO2 ({measured_co2_ppm:.0f} ppm) indicates limited fresh air exchange. HEPA purifiers remove particles, not CO2.",
            "action": "Open windows briefly during the lowest outdoor pollution hour (typically midday) while keeping HEPA running afterward.",
            "evidence_source": "ASHRAE / US EPA Ventilation & Indoor Air Quality Guidance",
        })

    return {
        "room_name": room_name,
        "room_label": ROOM_LABELS.get(room_name, room_name),
        "sizing": sizing,
        "purifier_status": purifier_status,
        "purifier_status_key": (
            "unspecified"
            if (has_hepa_purifier and (purifier_cadr_cfm is None or purifier_cadr_cfm <= 0))
            else "adequate"
            if (has_hepa_purifier and purifier_cadr_cfm is not None and purifier_cadr_cfm >= rec_cadr)
            else "undersized"
            if has_hepa_purifier
            else "none"
        ),
        "indoor_reading_status": indoor_reading_status,
        "ventilation_guidance": ventilation_guidance,
        "budget_tier": budget_tier,
        "recommendations": recommendations,
        "safety_note_key": "serverKeys.indoor.safetyNotice",
        "safety_note": (
            "Evidence-based filtration notice: Houseplants, essential oil diffusers, scented candles, and ordinary circulation fans "
            "do not measurably filter fine PM2.5 particles. Avoid ozone-producing air cleaners."
        ),
    }
