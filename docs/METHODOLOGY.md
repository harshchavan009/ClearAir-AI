# ClearAir AI Environmental & Mathematical Methodology

## 1. India CPCB National Air Quality Index (NAQI, Oct 2014)

Implemented in `backend/app/services/aqi_engine.py`:
- **Piecewise linear sub-index interpolation** across CPCB breakpoint bands (`0-50` Good, `51-100` Satisfactory, `101-200` Moderately Polluted, `201-300` Poor, `301-400` Very Poor, `401-500` Severe) for `PM2.5`, `PM10`, `NO2`, `SO2`, `NH3`, `Pb`, `O3`, and `CO`.
- **Averaging Basis:** 24-hour trailing mean for `PM2.5`, `PM10`, `NO2`, `SO2`, `NH3`, `Pb`, and 8-hour trailing mean for `O3`, `CO`.
- **Completeness Rule:** Official `cpcb_official` eligibility is strictly refused unless at least 3 pollutants are available, at least one is `PM2.5` or `PM10`, and `>= 16/24` hours of physical station observations exist (non-demo). Modeled grid values are surfaced separately under `cpcb_indicative` ("Model estimate, CPCB scale equivalent").

## 2. US EPA AQI (May 2024 PM2.5 Revision & NowCast)

- Incorporates the updated US EPA PM2.5 Good threshold (`0.0-9.0 ug/m3` for AQI `0-50`) and truncated pollutant rules (`PM2.5` 1 decimal, `PM10`/`NO2`/`SO2` integer, `O3` 3 decimals ppm, `CO` 1 decimal ppm).
- **12-Hour NowCast PM2.5 (`compute_us_epa_nowcast_pm25`):** When `>= 3` trailing hourly values exist (with `>= 2` in the most recent 3 hours), computes scaled rate of change `w* = max(0.5, 1 - (C_max - C_min)/C_max)` and weights each trailing hour `i` by `w*^i`. When trailing history is insufficient, falls back explicitly labeled as `1h instantaneous` on gauges and lineage popovers.

## 3. WHO 2021 Short-Term Guidelines

Monitors pollutant exceedance multiples against WHO 2021 24h / 8h benchmarks: `PM2.5` (`15 ug/m3`), `PM10` (`45 ug/m3`), `NO2` (`25 ug/m3`), `O3` (`100 ug/m3`, 8h), `SO2` (`40 ug/m3`), and `CO` (`4 mg/m3`).

## 4. Boundary Layer & Thermal Inversion Indicator

Retrieved live from Open-Meteo Forecast API (`boundary_layer_height`, `temperature_2m`, `temperature_850hPa`):
- **Inversion delta:** `T_850hPa - T_2m`.
- Low planetary boundary layer heights (`<= 280 m`) or warm aloft layers increase near-surface trapping potential (`inversion_risk`), controlling whether the 3D atmospheric scene draws a warm thermal cap or deep convective mixing.

## 5. Indoor HEPA Sizing & Transport Emissions

- **Indoor Coach (`indoor_coach.py`):** Targets ~4.875 Air Changes per Hour (`CADR_CFM = (volume_cu_ft / 60) * 4.875`, matching the US EPA `130 CFM` benchmark for a `200 sq ft x 8 ft` room). Explicitly warns that houseplants do not meaningfully clean wildfire or urban winter smog indoors.
- **Commute Comparison (`emissions.py`):** Applies documented **UK DESNZ/DEFRA 2024** `kg CO2e/passenger-km` factors while independently evaluating exposure suitability (`PM2.5 > 90 ug/m3` flags walking/cycling `not_advised_due_to_air_quality` despite `0.0 kg CO2e` tailpipe emissions).
