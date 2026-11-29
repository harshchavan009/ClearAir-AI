# ClearAir AI Data, Media, Map, and Software Attributions

Retrieved and verified on 2026-11-28.

## 1. Environmental and Meteorological Data Providers

1. **Open-Meteo Air Quality and Weather APIs (Copernicus CAMS)**
   - **Usage:** Live modeled atmospheric pollutant forecasts and historical series (PM2.5, PM10, NO2, O3, SO2, CO, NH3) plus current and hourly meteorological variables (temperature, humidity, wind speed, wind direction).
   - **License:** Creative Commons Attribution 4.0 International (CC BY 4.0). Non-commercial free tier (`<= 10,000` calls/day, no API key required); commercial deployment requires a commercial Open-Meteo plan.
   - **Attribution:** Air quality and weather data by Open-Meteo.com.
   - **URL:** https://open-meteo.com/en/docs/air-quality-api

2. **Central Pollution Control Board (CPCB), India / data.gov.in Open Government Data Platform**
   - **Usage:** Indian NAQI breakpoint methodology (Oct 2014) and optional live CAAQMS station readings via data.gov.in resource `3b01bcb8-0b14-4abf-b6f2-c1bfd384ba69` when `DATA_GOV_IN_API_KEY` is configured.
   - **License:** Government Open Data License, India (GODL).
   - **URL:** https://app.cpcbccr.com/AQIIndia and https://data.gov.in/resource/real-time-air-quality-index-various-locations

3. **OpenAQ v3 API**
   - **Usage:** Optional physical monitoring station measurements via `X-API-Key` when `OPENAQ_API_KEY` is configured.
   - **License:** Upstream monitoring network licenses surfaced per station.
   - **URL:** https://docs.openaq.org/

4. **PurpleAir v1 Sensor API**
   - **Usage:** Optional community optical sensor adapter applying the US EPA Barkjohn et al. (2021) national relative-humidity correction formula when `PURPLEAIR_API_KEY` is configured.
   - **URL:** https://www.purpleair.com/

## 2. Scientific and Knowledge Sources

- **World Health Organization (WHO):** Global Air Quality Guidelines (September 2021) and ambient/household exposure documentation (https://www.who.int/teams/environment-climate-change-and-health/air-quality-and-health).
- **United States Environmental Protection Agency (US EPA):** Indoor Air Quality reference, Guide to Air Cleaners in the Home (CADR and ACH sizing), and AirNow May 2024 PM2.5 breakpoint update (https://www.epa.gov/indoor-air-quality-iaq and https://www.airnow.gov/).
- **UK Department for Energy Security and Net Zero (DESNZ / DEFRA):** Greenhouse Gas Reporting Conversion Factors (2024) under Open Government Licence v3.0 (https://www.gov.uk/government/collections/government-conversion-factors-for-company-reporting).

## 3. Licensed Stock Photography and Atmospheric Footage

Stock media is used strictly for visual context and environmental storytelling, never to depict live station measurements.

1. **Delhi Winter Smog Skyline (`delhi-smog-skyline`)**
   - **Creator:** Prami.ap90 (Wikimedia Commons)
   - **License:** CC BY-SA 4.0
   - **Source:** https://commons.wikimedia.org/wiki/File:Delhi_air_pollution_2019.jpg

2. **Urban Particulate Haze at Dusk (`delhi-haze-dusk`)**
   - **Creator:** wili hybrid / Lokantha (Wikimedia Commons)
   - **License:** CC BY 2.0
   - **Source:** https://commons.wikimedia.org/wiki/File:Smog_in_the_skies_of_Delhi,_India.jpg

3. **Delhi Metro Magenta Line Viaduct (`metro-transit`)**
   - **Creator:** Kool_Nerd_123 (Wikimedia Commons)
   - **License:** CC BY-SA 4.0
   - **Source:** https://commons.wikimedia.org/wiki/File:A_Hyundai-Rotem_train_on_the_Magenta_Line_of_the_Botanical_Garden_metro_station_of_Delhi_Metro.jpg

4. **Commercial True HEPA Indoor Air Purifier (`indoor-living`)**
   - **Creator:** Home Air Quality Guides (Wikimedia Commons)
   - **License:** CC BY-SA 2.0
   - **Source:** https://commons.wikimedia.org/wiki/File:Air_Purifier_(Levoit_LV-H133)_(49318569587).jpg

5. **Indoor Air Filtration Rear Intake Unit (`indoor-bedroom`)**
   - **Creator:** Home Air Quality Guides (Wikimedia Commons)
   - **License:** CC BY-SA 2.0
   - **Source:** https://commons.wikimedia.org/wiki/File:Air_Purifier_(Levoit_LV-H133)_(49318568107).jpg

6. **Rooftop Solar Arrays in Mehsana, Gujarat (`rooftop-solar`)**
   - **Creator:** Nizil Shah (Wikimedia Commons)
   - **License:** CC BY-SA 4.0
   - **Source:** https://commons.wikimedia.org/wiki/File:Rooftop_Solar_panels_on_homes_in_Mehsana,_Gujarat,_India.jpg

7. **Lodhi Gardens Shaded Urban Canopy in New Delhi (`tree-lined-street`)**
   - **Creator:** Axshazxaf (Wikimedia Commons)
   - **License:** CC BY-SA 4.0
   - **Source:** https://commons.wikimedia.org/wiki/File:View_of_Lodi_Gardens.jpg

8. **Ambient Atmospheric Background Loops (`bg-good`, `bg-moderate`, `bg-poor`, `bg-severe`)**
   - **Creator:** Mixkit Contributors and mountairyfilms (Mixkit)
   - **License:** Mixkit Stock Video Free License (Commercial and Non-Commercial)
   - **Sources:**
     - Good (`bg-good`): https://mixkit.co/free-stock-video/white-clouds-moving-across-a-blue-sky-26108/
     - Moderate (`bg-moderate`): https://mixkit.co/free-stock-video/city-buildings-at-night-aerial-49845/
     - Poor (`bg-poor`): https://mixkit.co/free-stock-video/night-traffic-lights-through-the-fog-9678/
     - Severe (`bg-severe`): https://mixkit.co/free-stock-video/skyline-of-san-francisco-on-a-foggy-night-46194/

9. **Satellite Valley Fog and Low Clouds Loop (`valley-fog.webm`)**
   - **Creator:** GOES Imagery, CSU/CIRA and NOAA
   - **License:** Public Domain (United States Government Work)
   - **Source:** https://commons.wikimedia.org/wiki/File:Low_clouds,_fog_and_snow_in_Patagonia_(CIRA_2018-06-11).webm

## 4. Mapping, Typography, 3D Graphics, and UI Libraries

- **Map Engine and Basemaps:** MapLibre GL JS (BSD-3-Clause) with CARTO Positron / Dark Matter basemap tiles (https://carto.com/attribution/) and OpenStreetMap contributors (ODbL, https://www.openstreetmap.org/copyright).
- **Procedural 3D Visuals:** Three.js and React Three Fiber (MIT License), driven strictly by normalized application telemetry or clearly labeled illustrative physics parameters.
- **Typography:** Geist Sans and Geist Mono (SIL Open Font License 1.1, self-hosted via `next/font/google`).
- **Icons:** Lucide Icons (ISC License). No emoji characters are used as UI icons.
