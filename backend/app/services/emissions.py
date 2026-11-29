"""Emissions calculation service using cited DESNZ/DEFRA GHG conversion factors.

Strictly separates:
1. Environmental Impact: estimated greenhouse gas emissions avoided (kg CO2e).
2. Exposure Management: actions taken to reduce personal pollutant inhalation.
3. Ambient Air Quality: measured or modeled outdoor pollutant concentrations.
"""

from __future__ import annotations

from dataclasses import dataclass
from typing import Optional


@dataclass(frozen=True)
class ModeFactor:
    mode_key: str
    label: str
    kg_co2e_per_pkm: float
    unit_basis: str
    source_name: str
    source_url: str
    methodology_notes: str
    year: int
    active_outdoor_exposure: bool


DEFAULT_EMISSION_FACTORS: dict[str, ModeFactor] = {
    "private_car": ModeFactor(
        mode_key="private_car",
        label="Average Passenger Car (1 occupant)",
        kg_co2e_per_pkm=0.16591,
        unit_basis="kg CO2e per passenger-km",
        source_name="UK DESNZ / DEFRA GHG Conversion Factors",
        source_url="https://www.gov.uk/government/collections/government-conversion-factors-for-company-reporting",
        methodology_notes=(
            "Average passenger car (unknown fuel) per vehicle-km assuming single occupancy. "
            "Actual emissions vary with fuel type, engine efficiency, traffic congestion, and occupancy."
        ),
        year=2024,
        active_outdoor_exposure=False,
    ),
    "carpool_2": ModeFactor(
        mode_key="carpool_2",
        label="Carpool (2 occupants in average car)",
        kg_co2e_per_pkm=0.08296,
        unit_basis="kg CO2e per passenger-km",
        source_name="UK DESNZ / DEFRA GHG Conversion Factors (occupancy adjusted)",
        source_url="https://www.gov.uk/government/collections/government-conversion-factors-for-company-reporting",
        methodology_notes="Average car vehicle-km factor (0.16591) divided equally between 2 occupants.",
        year=2024,
        active_outdoor_exposure=False,
    ),
    "carpool_3": ModeFactor(
        mode_key="carpool_3",
        label="Carpool (3 occupants in average car)",
        kg_co2e_per_pkm=0.05530,
        unit_basis="kg CO2e per passenger-km",
        source_name="UK DESNZ / DEFRA GHG Conversion Factors (occupancy adjusted)",
        source_url="https://www.gov.uk/government/collections/government-conversion-factors-for-company-reporting",
        methodology_notes="Average car vehicle-km factor (0.16591) divided equally among 3 occupants.",
        year=2024,
        active_outdoor_exposure=False,
    ),
    "bus_local": ModeFactor(
        mode_key="bus_local",
        label="Average Local Bus",
        kg_co2e_per_pkm=0.10151,
        unit_basis="kg CO2e per passenger-km",
        source_name="UK DESNZ / DEFRA GHG Conversion Factors",
        source_url="https://www.gov.uk/government/collections/government-conversion-factors-for-company-reporting",
        methodology_notes="Average local bus factor per passenger-km incorporating national average occupancy.",
        year=2024,
        active_outdoor_exposure=False,
    ),
    "metro_rail": ModeFactor(
        mode_key="metro_rail",
        label="Urban Metro / Underground Rail",
        kg_co2e_per_pkm=0.00728,
        unit_basis="kg CO2e per passenger-km",
        source_name="UK DESNZ / DEFRA GHG Conversion Factors (Underground rail benchmark)",
        source_url="https://www.gov.uk/government/collections/government-conversion-factors-for-company-reporting",
        methodology_notes=(
            "Underground metro benchmark. Regional electricity grid intensity varies (for example, "
            "coal-heavy grids yield higher indirect electricity emissions per passenger-km)."
        ),
        year=2024,
        active_outdoor_exposure=False,
    ),
    "light_rail": ModeFactor(
        mode_key="light_rail",
        label="Light Rail / Suburban Train",
        kg_co2e_per_pkm=0.02093,
        unit_basis="kg CO2e per passenger-km",
        source_name="UK DESNZ / DEFRA GHG Conversion Factors",
        source_url="https://www.gov.uk/government/collections/government-conversion-factors-for-company-reporting",
        methodology_notes="Light rail and tram average per passenger-km.",
        year=2024,
        active_outdoor_exposure=False,
    ),
    "ev_car": ModeFactor(
        mode_key="ev_car",
        label="Battery Electric Car (1 occupant)",
        kg_co2e_per_pkm=0.04400,
        unit_basis="kg CO2e per passenger-km",
        source_name="UK DESNZ / DEFRA BEV Conversion Factors benchmark",
        source_url="https://www.gov.uk/government/collections/government-conversion-factors-for-company-reporting",
        methodology_notes="Zero tailpipe emissions; indirect upstream electricity generation emissions depend on grid mix.",
        year=2024,
        active_outdoor_exposure=False,
    ),
    "walking": ModeFactor(
        mode_key="walking",
        label="Walking",
        kg_co2e_per_pkm=0.0,
        unit_basis="kg CO2e per passenger-km",
        source_name="Zero-tailpipe active mobility",
        source_url="https://www.who.int/teams/environment-climate-change-and-health/air-quality-and-health",
        methodology_notes="Zero direct transport emissions. Suitability depends on ambient PM2.5 and AQI conditions.",
        year=2024,
        active_outdoor_exposure=True,
    ),
    "cycling": ModeFactor(
        mode_key="cycling",
        label="Cycling",
        kg_co2e_per_pkm=0.0,
        unit_basis="kg CO2e per passenger-km",
        source_name="Zero-tailpipe active mobility",
        source_url="https://www.who.int/teams/environment-climate-change-and-health/air-quality-and-health",
        methodology_notes="Zero direct transport emissions. Higher breathing rates elevate pollutant dose during smog.",
        year=2024,
        active_outdoor_exposure=True,
    ),
}

AVERAGE_SPEED_KMH: dict[str, float] = {
    "private_car": 26.0,
    "carpool_2": 26.0,
    "carpool_3": 26.0,
    "bus_local": 18.0,
    "metro_rail": 34.0,
    "light_rail": 30.0,
    "ev_car": 26.0,
    "walking": 4.8,
    "cycling": 15.0,
}


def compute_commute_comparison(
    distance_km: float,
    baseline_mode: str = "private_car",
    pm25_ugm3: Optional[float] = None,
    aqi_value: Optional[int] = None,
    aqi_standard: str = "cpcb_india",
    sensitivity_level: str = "standard",
    is_stale: bool = False,
) -> dict:
    """Compare transport modes on emissions AND separately evaluate outdoor exposure suitability.

    Note: Transit routes/schedules are never invented. Travel time uses transparent average
    urban speed assumptions clearly labeled as estimates unless a routing engine is configured.
    """
    baseline = DEFAULT_EMISSION_FACTORS.get(baseline_mode, DEFAULT_EMISSION_FACTORS["private_car"])
    baseline_emissions = round(distance_km * baseline.kg_co2e_per_pkm, 3)

    data_unavailable = pm25_ugm3 is None and aqi_value is None
    high_pollution = False
    moderate_pollution = False
    if not data_unavailable and not is_stale:
        if pm25_ugm3 is not None:
            if pm25_ugm3 > 60.0 or (sensitivity_level != "standard" and pm25_ugm3 > 35.4):
                high_pollution = True
            elif pm25_ugm3 > 30.0:
                moderate_pollution = True
        elif aqi_value is not None:
            if (aqi_standard == "cpcb_india" and aqi_value >= 201) or (aqi_standard == "us_epa" and aqi_value >= 151):
                high_pollution = True
            elif (aqi_standard == "cpcb_india" and aqi_value >= 101) or (aqi_standard == "us_epa" and aqi_value >= 101):
                moderate_pollution = True

    options = []
    for key, factor in DEFAULT_EMISSION_FACTORS.items():
        estimated_kg = round(distance_km * factor.kg_co2e_per_pkm, 3)
        avoided_kg = round(max(0.0, baseline_emissions - estimated_kg), 3)
        speed = AVERAGE_SPEED_KMH.get(key, 20.0)
        est_minutes = round((distance_km / speed) * 60.0)

        exposure_status = "suitable"
        exposure_note = "Lower inhalation exposure inside enclosed transit or cabin when windows remain closed."
        practical_availability = "Availability depends on local city infrastructure; verify local transit routes before departure."

        if factor.active_outdoor_exposure:
            if data_unavailable:
                exposure_status = "environmental_data_unavailable"
                exposure_note = (
                    "Current air-quality information is unavailable. We cannot reliably assess outdoor active travel conditions at this time."
                )
            elif is_stale:
                exposure_status = "stale_environmental_data"
                exposure_note = (
                    "The latest air-quality reading may be outdated. Refresh the information before choosing active outdoor travel."
                )
            elif high_pollution:
                exposure_status = "not_advised_due_to_air_quality"
                exposure_note = (
                    "Active outdoor travel increases breathing rate and particulate inhalation during elevated pollution. "
                    "Do not choose this solely for lower emissions while outdoor air remains poor."
                )
            elif distance_km > 8.0 and key == "walking":
                exposure_status = "impractical_distance"
                exposure_note = "Distance exceeds typical daily walking range; pair walking with metro or bus."
            elif moderate_pollution:
                exposure_status = "caution_elevated_particulates"
                exposure_note = (
                    "Consider shortening duration, avoiding heavy traffic corridors, or choosing enclosed transit if sensitive."
                )
            else:
                exposure_note = "Zero-tailpipe active option while current fresh readings indicate lower particulate levels."
        elif key in ("metro_rail", "light_rail"):
            practical_availability = "Available only in corridors served by metro, suburban rail, or tram lines."
            exposure_note = "Reduced exposure to street-level vehicle exhaust compared with walking or cycling beside traffic."
        elif key in ("bus_local", "carpool_2", "carpool_3"):
            exposure_note = (
                "Enclosed cabin reduces direct exertion-based inhalation; keep recirculation on during severe road-dust or smog."
            )

        options.append(
            {
                "mode_key": key,
                "label": factor.label,
                "distance_km": round(distance_km, 2),
                "estimated_minutes": est_minutes,
                "time_estimate_basis": f"Estimated at {speed:.1f} km/h average urban speed (not live transit schedule)",
                "estimated_kg_co2e": estimated_kg,
                "avoided_vs_baseline_kg_co2e": avoided_kg,
                "emission_factor_kg_per_pkm": factor.kg_co2e_per_pkm,
                "emission_factor_source": factor.source_name,
                "emission_factor_url": factor.source_url,
                "exposure_suitability": exposure_status,
                "exposure_note": exposure_note,
                "practical_availability": practical_availability,
            }
        )

    return {
        "distance_km": round(distance_km, 2),
        "baseline_mode": baseline.mode_key,
        "baseline_kg_co2e": baseline_emissions,
        "air_quality_context": {
            "pm25_ugm3": pm25_ugm3,
            "aqi_value": aqi_value,
            "aqi_standard": aqi_standard,
            "high_pollution_flag": high_pollution,
            "data_unavailable": data_unavailable,
            "is_stale": is_stale,
        },
        "separation_notice": (
            "Emissions estimates (greenhouse gas impact) and exposure management (inhalation risk) are reported separately. "
            "Low-emission active travel is not recommended when ambient particulate pollution makes outdoor exertion unsuitable."
        ),
        "uncertainty_note": (
            "DESNZ/DEFRA 2024 factors represent UK national averages and are used transparently as international reference estimates "
            "(not India-specific ARAI fleet factors). Regional India electricity grid intensity (~0.716 kg CO2/kWh) and occupancy vary."
        ),
        "india_reference_context": (
            "International reference estimate using UK DESNZ/DEFRA 2024 benchmarks because harmonized real-time route/vehicle fleet "
            "factors for Indian fuel grades and regional grids are not configured. Metro and EV indirect emissions depend on local grid share."
        ),
        "options": options,
    }
