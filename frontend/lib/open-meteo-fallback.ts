import type { EnvironmentalBundle, SeriesPoint, WhoExceedance } from "@/lib/types";

type Breakpoint = [number, number, number, number];

const CPCB_PM25: Breakpoint[] = [
  [0, 30, 0, 50],
  [30, 60, 51, 100],
  [60, 90, 101, 200],
  [90, 120, 201, 300],
  [120, 250, 301, 400],
  [250, 500, 401, 500],
];

const CPCB_PM10: Breakpoint[] = [
  [0, 50, 0, 50],
  [50, 100, 51, 100],
  [100, 250, 101, 200],
  [250, 350, 201, 300],
  [350, 430, 301, 400],
  [430, 600, 401, 500],
];

const EPA_PM25: Breakpoint[] = [
  [0.0, 9.0, 0, 50],
  [9.1, 35.4, 51, 100],
  [35.5, 55.4, 101, 150],
  [55.5, 125.4, 151, 200],
  [125.5, 225.4, 201, 300],
  [225.5, 500.4, 301, 500],
];

function interp(val: number | null, bps: Breakpoint[]): number | null {
  if (val == null || Number.isNaN(val) || val < 0) return null;
  for (const [cLo, cHi, iLo, iHi] of bps) {
    if (val <= cHi) {
      return Math.round(((iHi - iLo) / (cHi - cLo)) * (val - cLo) + iLo);
    }
  }
  return bps[bps.length - 1][3];
}

function cpcbCat(aqi: number | null): string {
  if (aqi == null) return "Unknown";
  if (aqi <= 50) return "Good";
  if (aqi <= 100) return "Satisfactory";
  if (aqi <= 200) return "Moderate";
  if (aqi <= 300) return "Poor";
  if (aqi <= 400) return "Very Poor";
  return "Severe";
}

function epaCat(aqi: number | null): string {
  if (aqi == null) return "Unknown";
  if (aqi <= 50) return "Good";
  if (aqi <= 100) return "Moderate";
  if (aqi <= 150) return "Unhealthy for Sensitive Groups";
  if (aqi <= 200) return "Unhealthy";
  if (aqi <= 300) return "Very Unhealthy";
  return "Hazardous";
}

export async function fetchDirectOpenMeteoBundle(
  latitude: number,
  longitude: number,
  locationLabel: string,
  signal?: AbortSignal
): Promise<EnvironmentalBundle | null> {
  try {
    const aqQs = new URLSearchParams({
      latitude: String(latitude),
      longitude: String(longitude),
      current:
        "pm10,pm2_5,carbon_monoxide,nitrogen_dioxide,sulphur_dioxide,ozone,ammonia,dust,aerosol_optical_depth,uv_index,us_aqi,european_aqi",
      hourly: "pm10,pm2_5,carbon_monoxide,nitrogen_dioxide,sulphur_dioxide,ozone,us_aqi,european_aqi",
      past_days: "2",
      forecast_days: "3",
      timezone: "UTC",
    });
    const wQs = new URLSearchParams({
      latitude: String(latitude),
      longitude: String(longitude),
      current: "temperature_2m,relative_humidity_2m,wind_speed_10m,wind_direction_10m",
      hourly: "temperature_2m,relative_humidity_2m,wind_speed_10m,boundary_layer_height,temperature_850hPa",
      past_days: "2",
      forecast_days: "3",
      timezone: "UTC",
    });

    const [aqRes, wRes] = await Promise.allSettled([
      fetch(`https://air-quality-api.open-meteo.com/v1/air-quality?${aqQs.toString()}`, { signal }),
      fetch(`https://api.open-meteo.com/v1/forecast?${wQs.toString()}`, { signal }),
    ]);

    if (aqRes.status !== "fulfilled" || !aqRes.value.ok) return null;
    const aqData = await aqRes.value.json();
    const wData = wRes.status === "fulfilled" && wRes.value.ok ? await wRes.value.json() : {};

    const curAq = aqData.current || {};
    const curW = wData.current || {};
    const nowIso = new Date().toISOString();
    const rawTime = typeof curAq.time === "string" ? curAq.time : nowIso;
    const observedAt = rawTime.endsWith("Z") || rawTime.includes("+") ? rawTime : `${rawTime}:00Z`;

    const pm25 = typeof curAq.pm2_5 === "number" ? Number(curAq.pm2_5.toFixed(2)) : null;
    const pm10 = typeof curAq.pm10 === "number" ? Number(curAq.pm10.toFixed(2)) : null;
    const no2 = typeof curAq.nitrogen_dioxide === "number" ? Number(curAq.nitrogen_dioxide.toFixed(2)) : null;
    const o3 = typeof curAq.ozone === "number" ? Number(curAq.ozone.toFixed(2)) : null;
    const so2 = typeof curAq.sulphur_dioxide === "number" ? Number(curAq.sulphur_dioxide.toFixed(2)) : null;
    const co = typeof curAq.carbon_monoxide === "number" ? Number((curAq.carbon_monoxide / 1000).toFixed(3)) : null;
    const nh3 = typeof curAq.ammonia === "number" ? Number(curAq.ammonia.toFixed(2)) : null;

    const times: string[] = aqData.hourly?.time || [];
    const hPm25: Array<number | null> = aqData.hourly?.pm2_5 || [];
    const hPm10: Array<number | null> = aqData.hourly?.pm10 || [];
    const hNo2: Array<number | null> = aqData.hourly?.nitrogen_dioxide || [];
    const hO3: Array<number | null> = aqData.hourly?.ozone || [];
    const hSo2: Array<number | null> = aqData.hourly?.sulphur_dioxide || [];
    const hCo: Array<number | null> = aqData.hourly?.carbon_monoxide || [];
    const hUsAqi: Array<number | null> = aqData.hourly?.us_aqi || [];
    const hEuAqi: Array<number | null> = aqData.hourly?.european_aqi || [];

    const nowMs = Date.now();
    const history: SeriesPoint[] = [];
    const forecast: SeriesPoint[] = [];

    for (let i = 0; i < times.length; i += 1) {
      const tsRaw = times[i];
      const ts = tsRaw.endsWith("Z") || tsRaw.includes("+") ? tsRaw : `${tsRaw}:00Z`;
      const p25 = typeof hPm25[i] === "number" ? hPm25[i]! : null;
      const p10 = typeof hPm10[i] === "number" ? hPm10[i]! : null;
      const cAqi = Math.max(interp(p25, CPCB_PM25) ?? 0, interp(p10, CPCB_PM10) ?? 0) || null;
      const pt: SeriesPoint = {
        timestamp: ts,
        pm25_ugm3: p25,
        pm10_ugm3: p10,
        no2_ugm3: hNo2[i] ?? null,
        o3_ugm3: hO3[i] ?? null,
        so2_ugm3: hSo2[i] ?? null,
        co_mgm3: typeof hCo[i] === "number" ? Number((hCo[i]! / 1000).toFixed(3)) : null,
        cpcb_indicative_aqi: cAqi,
        cpcb_category: cpcbCat(cAqi),
        us_aqi: hUsAqi[i] ?? interp(p25, EPA_PM25),
        european_aqi: hEuAqi[i] ?? null,
        temperature_c: wData.hourly?.temperature_2m?.[i] ?? null,
        humidity_pct: wData.hourly?.relative_humidity_2m?.[i] ?? null,
        wind_speed_kmh: wData.hourly?.wind_speed_10m?.[i] ?? null,
        data_kind: "modeled_forecast",
        provider_label: "Open-Meteo CAMS (Direct Browser Fallback)",
      };
      if (new Date(ts).getTime() <= nowMs) {
        history.push(pt);
      } else {
        forecast.push(pt);
      }
    }

    const recent24 = history.slice(-24).map((h) => h.pm25_ugm3).filter((v): v is number => v != null);
    const avgPm25 = recent24.length > 0 ? recent24.reduce((a, b) => a + b, 0) / recent24.length : pm25;
    const cpcbPm25Sub = interp(avgPm25, CPCB_PM25);
    const cpcbPm10Sub = interp(pm10, CPCB_PM10);
    const cpcbAqi = Math.max(cpcbPm25Sub ?? 0, cpcbPm10Sub ?? 0) || null;
    const epaAqi = interp(pm25 != null ? Math.floor(pm25 * 10) / 10 : null, EPA_PM25);

    const whoLimits: Array<[string, number | null, number, string, string]> = [
      ["PM2.5", pm25, 15, "ug/m3", "24h"],
      ["PM10", pm10, 45, "ug/m3", "24h"],
      ["NO2", no2, 25, "ug/m3", "24h"],
      ["SO2", so2, 40, "ug/m3", "24h"],
      ["O3", o3, 100, "ug/m3", "8h"],
    ];
    const who_2021_exceedances: WhoExceedance[] = whoLimits
      .filter(([, v]) => v != null)
      .map(([pollutant, v, limit, unit, period]) => ({
        pollutant,
        measured: v!,
        who_guideline: limit,
        unit,
        averaging_period: period,
        exceeds: v! > limit,
        multiple_of_guideline: Number((v! / limit).toFixed(2)),
      }));

    const blhArr: Array<number | null> = wData.hourly?.boundary_layer_height || [];
    const t850Arr: Array<number | null> = wData.hourly?.temperature_850hPa || [];
    const midIdx = Math.floor(blhArr.length / 2);
    const blhM = blhArr[midIdx] ?? null;
    const t850C = t850Arr[midIdx] ?? null;
    const temp2m = typeof curW.temperature_2m === "number" ? curW.temperature_2m : null;

    return {
      available: true,
      mode: "live",
      current: {
        provider: "open_meteo",
        provider_label: "Open-Meteo Air Quality (Copernicus CAMS)",
        data_kind: "modeled_forecast",
        is_demo: false,
        location_label: locationLabel,
        station_name: null,
        latitude: Number(aqData.latitude ?? latitude),
        longitude: Number(aqData.longitude ?? longitude),
        observed_at: observedAt,
        fetched_at: nowIso,
        freshness: {
          observed_at: observedAt,
          age_minutes: Math.max(0, Math.round((nowMs - new Date(observedAt).getTime()) / 60000)),
          stale_threshold_minutes: 90,
          is_stale: false,
          freshness_status: "fresh",
        },
        attribution: "Air quality and weather data by Open-Meteo.com (Copernicus CAMS)",
        license_name: "CC BY 4.0 (Non-commercial free tier)",
        averaging_basis: "hourly_modeled_grid_estimate",
        pollutants: {
          pm25: { value: pm25, unit: "ug/m3", label: "PM2.5" },
          pm10: { value: pm10, unit: "ug/m3", label: "PM10" },
          no2: { value: no2, unit: "ug/m3", label: "NO2" },
          o3: { value: o3, unit: "ug/m3", label: "O3" },
          so2: { value: so2, unit: "ug/m3", label: "SO2" },
          co: { value: co, unit: "mg/m3", label: "CO" },
          nh3: { value: nh3, unit: "ug/m3", label: "NH3" },
        },
        indices: {
          cpcb_official: {
            eligible: false,
            methodology: "CPCB NAQI (2014)",
            aqi: null,
            category: null,
            color_hex: null,
            dominant_pollutant: null,
            reason: "Modeled Copernicus CAMS grid estimate; official CPCB requires 24h physical station readings.",
          },
          cpcb_indicative: {
            eligible: true,
            methodology: "CPCB NAQI (2014)",
            aqi: cpcbAqi,
            category: cpcbCat(cpcbAqi),
            color_hex: null,
            dominant_pollutant: (cpcbPm25Sub ?? 0) >= (cpcbPm10Sub ?? 0) ? "PM2.5" : "PM10",
            is_official_station_index: false,
            averaging_window_basis: "24-hour trailing mean (PM2.5/PM10)",
            label: "Model estimate, CPCB scale equivalent",
          },
          us_epa: {
            eligible: epaAqi != null,
            methodology: "US EPA AQI (May 2024)",
            aqi: epaAqi,
            category: epaCat(epaAqi),
            color_hex: null,
            dominant_pollutant: "PM2.5",
            averaging_window_basis: "1-hour instantaneous snapshot (US EPA May 2024 breakpoints)",
            label: "Model estimate, US EPA 2024 scale",
          },
          provider_reported: {
            us_aqi: curAq.us_aqi ?? epaAqi,
            us_aqi_category: epaCat(curAq.us_aqi ?? epaAqi),
            european_aqi: curAq.european_aqi ?? null,
          },
        },
        who_2021_exceedances,
        atmospheric_boundary: {
          boundary_layer_height_m: blhM,
          temperature_2m_c: temp2m,
          temperature_850hpa_c: t850C,
          inversion_delta_c: temp2m != null && t850C != null ? Number((t850C - temp2m).toFixed(2)) : null,
          inversion_risk: blhM != null ? (blhM < 250 ? "high" : blhM < 650 ? "moderate" : "low") : "unknown",
          dust_ugm3: curAq.dust ?? null,
          aerosol_optical_depth: curAq.aerosol_optical_depth ?? null,
          uv_index: curAq.uv_index ?? null,
          source: "Open-Meteo Weather & CAMS (Model estimate)",
        },
        weather: {
          temperature_c: temp2m,
          humidity_pct: typeof curW.relative_humidity_2m === "number" ? curW.relative_humidity_2m : null,
          wind_speed_kmh: typeof curW.wind_speed_10m === "number" ? curW.wind_speed_10m : null,
          wind_direction_deg: typeof curW.wind_direction_10m === "number" ? curW.wind_direction_10m : null,
          summary: "Atmospheric conditions",
          relevance_note:
            "Calm winds and low planetary boundary layer height trap ground-level pollution near the surface.",
        },
        limitations: [
          "Values come from Copernicus CAMS atmospheric grid modeling (~10-40 km spatial resolution).",
        ],
      },
      station_observation: null,
      history,
      forecast,
      stations: [],
      provider_status: { open_meteo: { configured: true, role: "modeled_forecast_and_weather", status: "ok" } },
      unavailable_reason: null,
    };
  } catch {
    return null;
  }
}
