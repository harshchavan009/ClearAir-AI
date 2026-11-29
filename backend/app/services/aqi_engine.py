"""Deterministic Air Quality Index (AQI) & WHO Exceedance Engine.

Implements:
1. Official India CPCB National Air Quality Index (NAQI) (Oct 2014 specification).
   Reference: Central Pollution Control Board (CPCB), "National Air Quality Index" (2014)
   and https://app.cpcbccr.com/AQIIndia
2. Official US EPA Air Quality Index including May 6, 2024 PM2.5 update.
   Reference: US EPA Technical Assistance Document for the Reporting of Daily Air Quality (AirNow).
3. WHO 2021 Global Air Quality Guideline exceedance comparison.
   Reference: https://www.who.int/teams/environment-climate-change-and-health/air-quality-and-health

Important rules enforced by this module:
- Never compute an official CPCB AQI if fewer than 3 pollutants are available, or if neither
  PM2.5 nor PM10 is present, or if averaging period eligibility is not satisfied.
- Never confuse CPCB AQI, US AQI, European AQI, and raw PM2.5 concentrations.
"""

from __future__ import annotations

import math
from dataclasses import dataclass
from typing import Any, Optional


@dataclass(frozen=True)
class BreakpointBand:
    category: str
    aqi_low: int
    aqi_high: int
    conc_low: float
    conc_high: float
    color_hex: str


# CPCB National Air Quality Index Breakpoints (PM10, PM2.5, NO2, O3, SO2, NH3, Pb in ug/m3; CO in mg/m3)
# Continuous upper/lower boundaries preserve exact CPCB table endpoints (e.g. 30->50, 60->100, 90->200,
# 120->300, 250->400) while preventing undefined gaps for decimal readings such as 30.5 ug/m3.
CPCB_COLORS = {
    "Good": "#167A4B",
    "Satisfactory": "#6B9F36",
    "Moderately Polluted": "#C68B17",
    "Poor": "#D96A27",
    "Very Poor": "#B94740",
    "Severe": "#7A1F28",
}

CPCB_BREAKPOINTS: dict[str, list[BreakpointBand]] = {
    "pm10": [
        BreakpointBand("Good", 0, 50, 0.0, 50.0, CPCB_COLORS["Good"]),
        BreakpointBand("Satisfactory", 51, 100, 50.0, 100.0, CPCB_COLORS["Satisfactory"]),
        BreakpointBand("Moderately Polluted", 101, 200, 100.0, 250.0, CPCB_COLORS["Moderately Polluted"]),
        BreakpointBand("Poor", 201, 300, 250.0, 350.0, CPCB_COLORS["Poor"]),
        BreakpointBand("Very Poor", 301, 400, 350.0, 430.0, CPCB_COLORS["Very Poor"]),
        BreakpointBand("Severe", 401, 500, 430.0, 510.0, CPCB_COLORS["Severe"]),
    ],
    "pm25": [
        BreakpointBand("Good", 0, 50, 0.0, 30.0, CPCB_COLORS["Good"]),
        BreakpointBand("Satisfactory", 51, 100, 30.0, 60.0, CPCB_COLORS["Satisfactory"]),
        BreakpointBand("Moderately Polluted", 101, 200, 60.0, 90.0, CPCB_COLORS["Moderately Polluted"]),
        BreakpointBand("Poor", 201, 300, 90.0, 120.0, CPCB_COLORS["Poor"]),
        BreakpointBand("Very Poor", 301, 400, 120.0, 250.0, CPCB_COLORS["Very Poor"]),
        BreakpointBand("Severe", 401, 500, 250.0, 350.0, CPCB_COLORS["Severe"]),
    ],
    "no2": [
        BreakpointBand("Good", 0, 50, 0.0, 40.0, CPCB_COLORS["Good"]),
        BreakpointBand("Satisfactory", 51, 100, 40.0, 80.0, CPCB_COLORS["Satisfactory"]),
        BreakpointBand("Moderately Polluted", 101, 200, 80.0, 180.0, CPCB_COLORS["Moderately Polluted"]),
        BreakpointBand("Poor", 201, 300, 180.0, 280.0, CPCB_COLORS["Poor"]),
        BreakpointBand("Very Poor", 301, 400, 280.0, 400.0, CPCB_COLORS["Very Poor"]),
        BreakpointBand("Severe", 401, 500, 400.0, 520.0, CPCB_COLORS["Severe"]),
    ],
    "o3": [
        BreakpointBand("Good", 0, 50, 0.0, 50.0, CPCB_COLORS["Good"]),
        BreakpointBand("Satisfactory", 51, 100, 50.0, 100.0, CPCB_COLORS["Satisfactory"]),
        BreakpointBand("Moderately Polluted", 101, 200, 100.0, 168.0, CPCB_COLORS["Moderately Polluted"]),
        BreakpointBand("Poor", 201, 300, 168.0, 208.0, CPCB_COLORS["Poor"]),
        BreakpointBand("Very Poor", 301, 400, 208.0, 748.0, CPCB_COLORS["Very Poor"]),
        BreakpointBand("Severe", 401, 500, 748.0, 900.0, CPCB_COLORS["Severe"]),
    ],
    "co": [
        BreakpointBand("Good", 0, 50, 0.0, 1.0, CPCB_COLORS["Good"]),
        BreakpointBand("Satisfactory", 51, 100, 1.0, 2.0, CPCB_COLORS["Satisfactory"]),
        BreakpointBand("Moderately Polluted", 101, 200, 2.0, 10.0, CPCB_COLORS["Moderately Polluted"]),
        BreakpointBand("Poor", 201, 300, 10.0, 17.0, CPCB_COLORS["Poor"]),
        BreakpointBand("Very Poor", 301, 400, 17.0, 34.0, CPCB_COLORS["Very Poor"]),
        BreakpointBand("Severe", 401, 500, 34.0, 46.0, CPCB_COLORS["Severe"]),
    ],
    "so2": [
        BreakpointBand("Good", 0, 50, 0.0, 40.0, CPCB_COLORS["Good"]),
        BreakpointBand("Satisfactory", 51, 100, 40.0, 80.0, CPCB_COLORS["Satisfactory"]),
        BreakpointBand("Moderately Polluted", 101, 200, 80.0, 380.0, CPCB_COLORS["Moderately Polluted"]),
        BreakpointBand("Poor", 201, 300, 380.0, 800.0, CPCB_COLORS["Poor"]),
        BreakpointBand("Very Poor", 301, 400, 800.0, 1600.0, CPCB_COLORS["Very Poor"]),
        BreakpointBand("Severe", 401, 500, 1600.0, 2100.0, CPCB_COLORS["Severe"]),
    ],
    "nh3": [
        BreakpointBand("Good", 0, 50, 0.0, 200.0, CPCB_COLORS["Good"]),
        BreakpointBand("Satisfactory", 51, 100, 200.0, 400.0, CPCB_COLORS["Satisfactory"]),
        BreakpointBand("Moderately Polluted", 101, 200, 400.0, 800.0, CPCB_COLORS["Moderately Polluted"]),
        BreakpointBand("Poor", 201, 300, 800.0, 1200.0, CPCB_COLORS["Poor"]),
        BreakpointBand("Very Poor", 301, 400, 1200.0, 1800.0, CPCB_COLORS["Very Poor"]),
        BreakpointBand("Severe", 401, 500, 1800.0, 2400.0, CPCB_COLORS["Severe"]),
    ],
    "pb": [
        BreakpointBand("Good", 0, 50, 0.0, 0.5, CPCB_COLORS["Good"]),
        BreakpointBand("Satisfactory", 51, 100, 0.5, 1.0, CPCB_COLORS["Satisfactory"]),
        BreakpointBand("Moderately Polluted", 101, 200, 1.0, 2.0, CPCB_COLORS["Moderately Polluted"]),
        BreakpointBand("Poor", 201, 300, 2.0, 3.0, CPCB_COLORS["Poor"]),
        BreakpointBand("Very Poor", 301, 400, 3.0, 3.5, CPCB_COLORS["Very Poor"]),
        BreakpointBand("Severe", 401, 500, 3.5, 4.5, CPCB_COLORS["Severe"]),
    ],
}

CPCB_AVERAGING_PERIODS: dict[str, str] = {
    "pm10": "24-hour",
    "pm25": "24-hour",
    "no2": "24-hour",
    "o3": "8-hour",
    "co": "8-hour",
    "so2": "24-hour",
    "nh3": "24-hour",
    "pb": "24-hour",
}

US_EPA_COLORS = {
    "Good": "#167A4B",
    "Moderate": "#C68B17",
    "Unhealthy for Sensitive Groups": "#D96A27",
    "Unhealthy": "#B94740",
    "Very Unhealthy": "#7A3461",
    "Hazardous": "#6E1824",
}

# US EPA 2024 PM2.5 & standard pollutant breakpoints (PM in ug/m3; O3/CO in ppm; SO2/NO2 in ppb)
US_EPA_BREAKPOINTS: dict[str, list[BreakpointBand]] = {
    "pm25": [
        BreakpointBand("Good", 0, 50, 0.0, 9.0, US_EPA_COLORS["Good"]),
        BreakpointBand("Moderate", 51, 100, 9.1, 35.4, US_EPA_COLORS["Moderate"]),
        BreakpointBand("Unhealthy for Sensitive Groups", 101, 150, 35.5, 55.4, US_EPA_COLORS["Unhealthy for Sensitive Groups"]),
        BreakpointBand("Unhealthy", 151, 200, 55.5, 125.4, US_EPA_COLORS["Unhealthy"]),
        BreakpointBand("Very Unhealthy", 201, 300, 125.5, 225.4, US_EPA_COLORS["Very Unhealthy"]),
        BreakpointBand("Hazardous", 301, 400, 225.5, 325.4, US_EPA_COLORS["Hazardous"]),
        BreakpointBand("Hazardous", 401, 500, 325.5, 500.4, US_EPA_COLORS["Hazardous"]),
    ],
    "pm10": [
        BreakpointBand("Good", 0, 50, 0, 54, US_EPA_COLORS["Good"]),
        BreakpointBand("Moderate", 51, 100, 55, 154, US_EPA_COLORS["Moderate"]),
        BreakpointBand("Unhealthy for Sensitive Groups", 101, 150, 155, 254, US_EPA_COLORS["Unhealthy for Sensitive Groups"]),
        BreakpointBand("Unhealthy", 151, 200, 255, 354, US_EPA_COLORS["Unhealthy"]),
        BreakpointBand("Very Unhealthy", 201, 300, 355, 424, US_EPA_COLORS["Very Unhealthy"]),
        BreakpointBand("Hazardous", 301, 400, 425, 504, US_EPA_COLORS["Hazardous"]),
        BreakpointBand("Hazardous", 401, 500, 505, 604, US_EPA_COLORS["Hazardous"]),
    ],
    "o3_ppm": [
        BreakpointBand("Good", 0, 50, 0.000, 0.054, US_EPA_COLORS["Good"]),
        BreakpointBand("Moderate", 51, 100, 0.055, 0.070, US_EPA_COLORS["Moderate"]),
        BreakpointBand("Unhealthy for Sensitive Groups", 101, 150, 0.071, 0.085, US_EPA_COLORS["Unhealthy for Sensitive Groups"]),
        BreakpointBand("Unhealthy", 151, 200, 0.086, 0.105, US_EPA_COLORS["Unhealthy"]),
        BreakpointBand("Very Unhealthy", 201, 300, 0.106, 0.200, US_EPA_COLORS["Very Unhealthy"]),
    ],
    "co_ppm": [
        BreakpointBand("Good", 0, 50, 0.0, 4.4, US_EPA_COLORS["Good"]),
        BreakpointBand("Moderate", 51, 100, 4.5, 9.4, US_EPA_COLORS["Moderate"]),
        BreakpointBand("Unhealthy for Sensitive Groups", 101, 150, 9.5, 12.4, US_EPA_COLORS["Unhealthy for Sensitive Groups"]),
        BreakpointBand("Unhealthy", 151, 200, 12.5, 15.4, US_EPA_COLORS["Unhealthy"]),
        BreakpointBand("Very Unhealthy", 201, 300, 15.5, 30.4, US_EPA_COLORS["Very Unhealthy"]),
        BreakpointBand("Hazardous", 301, 400, 30.5, 40.4, US_EPA_COLORS["Hazardous"]),
        BreakpointBand("Hazardous", 401, 500, 40.5, 50.4, US_EPA_COLORS["Hazardous"]),
    ],
    "so2_ppb": [
        BreakpointBand("Good", 0, 50, 0, 35, US_EPA_COLORS["Good"]),
        BreakpointBand("Moderate", 51, 100, 36, 75, US_EPA_COLORS["Moderate"]),
        BreakpointBand("Unhealthy for Sensitive Groups", 101, 150, 76, 185, US_EPA_COLORS["Unhealthy for Sensitive Groups"]),
        BreakpointBand("Unhealthy", 151, 200, 186, 304, US_EPA_COLORS["Unhealthy"]),
        BreakpointBand("Very Unhealthy", 201, 300, 305, 604, US_EPA_COLORS["Very Unhealthy"]),
        BreakpointBand("Hazardous", 301, 400, 605, 804, US_EPA_COLORS["Hazardous"]),
        BreakpointBand("Hazardous", 401, 500, 805, 1004, US_EPA_COLORS["Hazardous"]),
    ],
    "no2_ppb": [
        BreakpointBand("Good", 0, 50, 0, 53, US_EPA_COLORS["Good"]),
        BreakpointBand("Moderate", 51, 100, 54, 100, US_EPA_COLORS["Moderate"]),
        BreakpointBand("Unhealthy for Sensitive Groups", 101, 150, 101, 360, US_EPA_COLORS["Unhealthy for Sensitive Groups"]),
        BreakpointBand("Unhealthy", 151, 200, 361, 649, US_EPA_COLORS["Unhealthy"]),
        BreakpointBand("Very Unhealthy", 201, 300, 650, 1249, US_EPA_COLORS["Very Unhealthy"]),
        BreakpointBand("Hazardous", 301, 400, 1250, 1649, US_EPA_COLORS["Hazardous"]),
        BreakpointBand("Hazardous", 401, 500, 1650, 2049, US_EPA_COLORS["Hazardous"]),
    ],
}

# Molecular weights at 25C, 1 atm (molar volume = 24.45 L/mol) for ug/m3 <-> ppb/ppm conversions
MOLECULAR_WEIGHTS = {
    "o3": 48.0,
    "no2": 46.0055,
    "so2": 64.066,
    "co": 28.01,
}

WHO_2021_LIMITS = {
    "pm25": {"limit": 15.0, "unit": "ug/m3", "averaging": "24-hour"},
    "pm10": {"limit": 45.0, "unit": "ug/m3", "averaging": "24-hour"},
    "no2": {"limit": 25.0, "unit": "ug/m3", "averaging": "24-hour"},
    "o3": {"limit": 100.0, "unit": "ug/m3", "averaging": "8-hour"},
    "so2": {"limit": 40.0, "unit": "ug/m3", "averaging": "24-hour"},
    "co": {"limit": 4.0, "unit": "mg/m3", "averaging": "24-hour"},
}


def _truncate(val: float, decimals: int) -> float:
    factor = 10 ** decimals
    return math.floor(val * factor + 1e-9) / factor


def _interpolate_band(conc: float, bands: list[BreakpointBand]) -> tuple[int, BreakpointBand]:
    if conc <= bands[0].conc_low:
        return bands[0].aqi_low, bands[0]
    for band in bands:
        if conc <= band.conc_high:
            if band.conc_high == band.conc_low:
                return band.aqi_high, band
            val = ((band.aqi_high - band.aqi_low) / (band.conc_high - band.conc_low)) * (conc - band.conc_low) + band.aqi_low
            return int(round(val)), band
    last = bands[-1]
    return 500, last


def compute_cpcb_aqi(
    pollutants: dict[str, Optional[float]],
    averaging_eligible: bool = True,
) -> dict[str, Any]:
    """Compute official India CPCB NAQI if data-completeness rules hold.

    pollutants keys accepted: pm25, pm10, no2, o3, so2, nh3, pb (ug/m3) and co (mg/m3).
    """
    valid: dict[str, float] = {
        k: float(v)
        for k, v in pollutants.items()
        if k in CPCB_BREAKPOINTS and v is not None and not math.isnan(float(v)) and float(v) >= 0.0
    }

    has_pm = ("pm25" in valid) or ("pm10" in valid)
    pollutant_count = len(valid)

    if not averaging_eligible:
        return {
            "eligible": False,
            "methodology": "CPCB India NAQI (2014)",
            "aqi": None,
            "category": None,
            "color_hex": None,
            "dominant_pollutant": None,
            "sub_indices": {},
            "reason": (
                "Official CPCB NAQI requires 24-hour averages (PM2.5, PM10, NO2, SO2, NH3, Pb) and 8-hour averages "
                "(O3, CO). Current snapshot does not satisfy CPCB averaging-period completeness."
            ),
        }

    if pollutant_count < 3 or not has_pm:
        missing_parts = []
        if pollutant_count < 3:
            missing_parts.append(f"requires at least 3 pollutants (only {pollutant_count} available)")
        if not has_pm:
            missing_parts.append("requires at least one of PM2.5 or PM10")
        return {
            "eligible": False,
            "methodology": "CPCB India NAQI (2014)",
            "aqi": None,
            "category": None,
            "color_hex": None,
            "dominant_pollutant": None,
            "sub_indices": {},
            "reason": "Official CPCB NAQI not computed: " + "; ".join(missing_parts) + ".",
        }

    sub_indices: dict[str, dict[str, Any]] = {}
    max_aqi = -1
    dominant: Optional[str] = None
    dominant_band: Optional[BreakpointBand] = None

    for key, conc in valid.items():
        idx, band = _interpolate_band(conc, CPCB_BREAKPOINTS[key])
        sub_indices[key] = {
            "sub_index": idx,
            "category": band.category,
            "concentration": round(conc, 3),
            "unit": "mg/m3" if key == "co" else "ug/m3",
            "averaging_period": CPCB_AVERAGING_PERIODS[key],
        }
        if idx > max_aqi:
            max_aqi = idx
            dominant = key
            dominant_band = band

    return {
        "eligible": True,
        "methodology": "CPCB India NAQI (2014)",
        "aqi": max_aqi,
        "category": dominant_band.category if dominant_band else None,
        "color_hex": dominant_band.color_hex if dominant_band else None,
        "dominant_pollutant": dominant,
        "sub_indices": sub_indices,
        "reason": None,
    }


def compute_us_epa_nowcast_pm25(hourly_pm25_oldest_to_newest: list[Optional[float]]) -> Optional[float]:
    """Compute US EPA NowCast PM2.5 concentration from trailing up to 12 hourly readings.

    Uses the documented US EPA scaled-rate-of-change weight factor clamped to [0.5, 1.0].
    Requires at least 2 valid values among the most recent 3 hours to produce NowCast.
    """
    recent = [v for v in hourly_pm25_oldest_to_newest[-12:]]
    if not recent:
        return None
    most_recent_3 = [v for v in recent[-3:] if v is not None and not math.isnan(float(v)) and float(v) >= 0.0]
    if len(most_recent_3) < 2:
        return None

    valid_vals = [float(v) for v in recent if v is not None and not math.isnan(float(v)) and float(v) >= 0.0]
    if len(valid_vals) < 3:
        return None

    c_max = max(valid_vals)
    c_min = min(valid_vals)
    if c_max <= 0:
        return 0.0
    rate = (c_max - c_min) / c_max
    w_star = max(0.5, 1.0 - rate)

    num = 0.0
    den = 0.0
    # Reversed so i = 0 corresponds to the most recent hour
    for i, val in enumerate(reversed(recent)):
        if val is None or math.isnan(float(val)) or float(val) < 0.0:
            continue
        weight = w_star ** i
        num += weight * float(val)
        den += weight
    if den <= 0:
        return None
    return round(num / den, 1)


def compute_us_epa_aqi(
    pollutants: dict[str, Optional[float]],
    nowcast_pm25: Optional[float] = None,
) -> dict[str, Any]:
    """Compute US EPA 2024 AQI from standard concentrations (ug/m3, CO in mg/m3).

    When nowcast_pm25 is provided from trailing 12h hourly history, PM2.5 sub-index uses NowCast;
    otherwise it falls back to the 1-hour concentration and records that basis explicitly.
    """
    sub_indices: dict[str, dict[str, Any]] = {}
    max_aqi = -1
    dominant: Optional[str] = None
    dominant_band: Optional[BreakpointBand] = None

    def _eval(key: str, band_key: str, conc: float, unit_label: str, basis: str) -> None:
        nonlocal max_aqi, dominant, dominant_band
        idx, band = _interpolate_band(conc, US_EPA_BREAKPOINTS[band_key])
        sub_indices[key] = {
            "sub_index": idx,
            "category": band.category,
            "concentration_converted": conc,
            "unit": unit_label,
            "averaging_basis": basis,
        }
        if idx > max_aqi:
            max_aqi = idx
            dominant = key
            dominant_band = band

    pm25_input = nowcast_pm25 if nowcast_pm25 is not None else pollutants.get("pm25")
    pm25_basis = "12h NowCast" if nowcast_pm25 is not None else "1h instantaneous"
    if pm25_input is not None and pm25_input >= 0:
        _eval("pm25", "pm25", _truncate(float(pm25_input), 1), "ug/m3", pm25_basis)

    pm10 = pollutants.get("pm10")
    if pm10 is not None and pm10 >= 0:
        _eval("pm10", "pm10", float(int(float(pm10))), "ug/m3", "24h / 1h snapshot")

    o3 = pollutants.get("o3")
    if o3 is not None and o3 >= 0:
        o3_ppm = _truncate((float(o3) * 24.45 / MOLECULAR_WEIGHTS["o3"]) / 1000.0, 3)
        if o3_ppm <= 0.200:
            _eval("o3", "o3_ppm", o3_ppm, "ppm", "8h / 1h snapshot")

    co = pollutants.get("co")
    if co is not None and co >= 0:
        co_ppm = _truncate((float(co) * 1000.0 * 24.45 / MOLECULAR_WEIGHTS["co"]) / 1000.0, 1)
        _eval("co", "co_ppm", co_ppm, "ppm", "8h / 1h snapshot")

    so2 = pollutants.get("so2")
    if so2 is not None and so2 >= 0:
        so2_ppb = float(int(float(so2) * 24.45 / MOLECULAR_WEIGHTS["so2"]))
        _eval("so2", "so2_ppb", so2_ppb, "ppb", "1h")

    no2 = pollutants.get("no2")
    if no2 is not None and no2 >= 0:
        no2_ppb = float(int(float(no2) * 24.45 / MOLECULAR_WEIGHTS["no2"]))
        _eval("no2", "no2_ppb", no2_ppb, "ppb", "1h")

    if not sub_indices:
        return {
            "eligible": False,
            "methodology": "US EPA AQI (May 2024 PM2.5 update)",
            "pm25_averaging_basis": None,
            "aqi": None,
            "category": None,
            "color_hex": None,
            "dominant_pollutant": None,
            "sub_indices": {},
            "reason": "No supported pollutants available to calculate US EPA AQI.",
        }

    return {
        "eligible": True,
        "methodology": "US EPA AQI (May 2024 PM2.5 update)",
        "pm25_averaging_basis": pm25_basis if "pm25" in sub_indices else "gas_only",
        "aqi": max_aqi,
        "category": dominant_band.category if dominant_band else None,
        "color_hex": dominant_band.color_hex if dominant_band else None,
        "dominant_pollutant": dominant,
        "sub_indices": sub_indices,
        "reason": None,
    }


def evaluate_who_exceedances(pollutants: dict[str, Optional[float]]) -> list[dict[str, Any]]:
    """Compare available pollutant concentrations against WHO 2021 short-term guideline limits."""
    results: list[dict[str, Any]] = []
    for key, spec in WHO_2021_LIMITS.items():
        val = pollutants.get(key)
        if val is None or val < 0:
            continue
        ratio = round(float(val) / spec["limit"], 2)
        results.append(
            {
                "pollutant": key,
                "measured": round(float(val), 2),
                "who_guideline": spec["limit"],
                "unit": spec["unit"],
                "averaging_period": spec["averaging"],
                "exceeds": float(val) > spec["limit"],
                "multiple_of_guideline": ratio,
            }
        )
    return results


def categorize_cpcb_value(aqi: Optional[int]) -> Optional[str]:
    if aqi is None:
        return None
    if aqi <= 50:
        return "Good"
    if aqi <= 100:
        return "Satisfactory"
    if aqi <= 200:
        return "Moderately Polluted"
    if aqi <= 300:
        return "Poor"
    if aqi <= 400:
        return "Very Poor"
    return "Severe"


def categorize_us_aqi_value(aqi: Optional[int]) -> Optional[str]:
    if aqi is None:
        return None
    if aqi <= 50:
        return "Good"
    if aqi <= 100:
        return "Moderate"
    if aqi <= 150:
        return "Unhealthy for Sensitive Groups"
    if aqi <= 200:
        return "Unhealthy"
    if aqi <= 300:
        return "Very Unhealthy"
    return "Hazardous"
