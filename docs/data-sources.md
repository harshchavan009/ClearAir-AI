# ClearAir AI Environmental Data Sources & License Audit

Last verified: 2026-11-28

## 1. Open-Meteo Air Quality and Weather APIs
- **Endpoint:** `https://air-quality-api.open-meteo.com/v1/air-quality`, `https://api.open-meteo.com/v1/forecast`, `https://geocoding-api.open-meteo.com/v1/search`
- **Role in ClearAir AI:** Primary Live-mode atmospheric composition model (PM2.5, PM10, NO2, O3, SO2, CO, NH3) based on Copernicus CAMS (~11 km grid), hourly past/forecast trajectories, and current surface weather (temperature, humidity, wind speed and direction).
- **Provenance Labeling:** Always labeled `Model estimate` (`CPCB-scale equivalent (model estimate)` or `US EPA 2024 scale (model estimate)`). Never labeled `"Official"`.
- **License Audit:**
  - Free tier runs under **Creative Commons Attribution 4.0 International (CC BY 4.0)** strictly for **non-commercial use** (`<= 10,000` calls/day, no API key required), requiring visible attribution: *"Air quality and weather data by Open-Meteo.com"*.
  - **Commercial Launch Requirement:** If ClearAir AI charges subscriptions, shows paid advertising, or deploys commercially, you MUST subscribe to a paid Open-Meteo commercial license (`https://open-meteo.com/en/pricing`) and set `OPEN_METEO_COMMERCIAL_API_KEY`.

## 2. Central Pollution Control Board (CPCB), India / data.gov.in
- **Resource ID:** `3b01bcb8-0b14-4abf-b6f2-c1bfd384ba69`
- **Role:** Official physical CAAQMS station readings when `DATA_GOV_IN_API_KEY` is provided, plus India NAQI Oct 2014 breakpoint computation (`cpcb_india`) when >= 3 criteria pollutants (including PM2.5 or PM10) satisfy 24h/8h averaging completeness.
- **License:** Government Open Data License, India (GODL). Attribution required.

## 3. OpenAQ v3 API
- **Role:** Global ground monitoring station measurements (`station_measurement`) when `OPENAQ_API_KEY` is configured.
- **License:** Upstream monitoring agency open-data licenses preserved per station record.

## 4. PurpleAir v1 API
- **Role:** Community PM2.5 optical sensors when `PURPLEAIR_API_KEY` is configured, automatically applying the US EPA Barkjohn et al. (2021) national relative-humidity correction formula (`PM2.5 = 0.524 * PA_cf1 - 0.0862 * RH + 5.75`).

## 5. Scientific & Factor Standards
- **WHO (2021):** Global Air Quality Guidelines (24h limits: PM2.5 `15 ug/m3`, PM10 `45 ug/m3`, NO2 `25 ug/m3`, SO2 `40 ug/m3`; 8h O3 `100 ug/m3`).
- **US EPA (May 2024):** Updated PM2.5 AQI breakpoints + Home Air Cleaners CADR sizing (`4.875 ACH` room-volume multiplier).
- **UK DESNZ / DEFRA (2024):** Greenhouse Gas Reporting Conversion Factors (Open Government Licence v3.0) for commute CO2e comparisons (`kg CO2e/passenger-km`).
