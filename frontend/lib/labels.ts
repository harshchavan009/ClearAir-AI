/** Human-readable mapping helpers so raw backend enum tokens never leak into UI copy. */

export type ProvenanceKind = "Measured" | "Model estimate" | "User entered" | "Demo fixture";

export function formatProvenanceLabel(
  dataKind?: string | null,
  isDemo?: boolean
): ProvenanceKind {
  if (isDemo || dataKind === "demo_fixture") {
    return "Demo fixture";
  }
  if (dataKind === "station_measurement" || dataKind === "community_sensor") {
    return "Measured";
  }
  if (dataKind === "user_entered") {
    return "User entered";
  }
  return "Model estimate";
}

export function formatRawEnumLabel(value?: string | null): string {
  if (!value) return "Not specified";
  const key = String(value).trim().toLowerCase();
  const map: Record<string, string> = {
    standard_day: "Standard weekday",
    weekend_flex: "Flexible weekend",
    shift_work: "Shift work schedule",
    early_commute: "Early morning commute",
    work_from_home: "Work from home",
    none: "None set",
    demo_fixture: "Demo fixture",
    modeled_forecast: "Model estimate",
    station_measurement: "Measured",
    community_sensor: "Measured (Community sensor)",
    user_entered: "User entered",
    cpcb_india: "CPCB India (NAQI)",
    us_epa: "US EPA (2024)",
    free: "Free ($0)",
    no_cost: "Free ($0)",
    affordable: "Affordable",
    medium: "Moderate cost",
    premium: "Investment tier",
    active: "Active",
    paused: "Paused",
    completed: "Completed",
    skipped: "Skipped",
    pending: "Scheduled",
    standard: "Standard adult baseline",
    sensitive: "Sensitive respiratory group",
    high_risk: "High sensitivity (asthma / heart / elder)",
    mild: "Mild respiratory irritation",
    moderate: "Moderate irritation",
    high: "High sensitivity",
    low: "Low effort",
    walk: "Walking",
    cycle: "Cycling",
    public_transit: "Metro / Public transit",
    two_wheeler: "Two-wheeler",
    private_car: "Private petrol car",
    ev: "Electric vehicle",
    carpool: "Shared carpool",
    work_remote: "Work from home",
    natural_ventilation: "Window ventilation only",
    hepa_purifier: "Portable HEPA purifier",
    hvac_merv13: "Central HVAC with MERV-13 filter",
    hybrid: "HEPA purifier + controlled windows",
    lpg: "Clean LPG stove",
    electric: "Electric / induction cooking",
    png: "Piped natural gas (PNG)",
    biomass: "Solid biomass / wood fuel",
    environmental_impact: "Environmental Impact (CO2e)",
    exposure_management: "Exposure Management",
    ambient_air_quality: "Ambient Air Quality",
    morning: "Morning",
    midday: "Midday",
    evening: "Evening",
    night: "Night",
    indoor: "Indoors",
    commute: "Commute",
    community_moderation_report: "Moderation report",
    high_aqi: "Elevated AQI threshold",
    elevated_pm25: "Elevated PM2.5 threshold",
    forecast_spike: "Forecast PM2.5 spike",
  };
  if (map[key]) return map[key];
  return value
    .replace(/[_-]+/g, " ")
    .replace(/\b\w/g, (ch) => ch.toUpperCase());
}

export type AqiAtmosphereBand = "good" | "moderate" | "poor" | "severe";

/** Map numeric AQI onto 4 calm atmospheric haze tones paired with accessible labels. */
export function getAqiAtmosphereBand(
  aqi: number | null | undefined,
  standard: "cpcb_india" | "us_epa" = "cpcb_india"
): AqiAtmosphereBand {
  if (aqi == null || Number.isNaN(aqi)) return "good";
  if (standard === "cpcb_india") {
    if (aqi <= 100) return "good";
    if (aqi <= 200) return "moderate";
    if (aqi <= 300) return "poor";
    return "severe";
  }
  if (aqi <= 50) return "good";
  if (aqi <= 150) return "moderate";
  if (aqi <= 200) return "poor";
  return "severe";
}

export function getAqiToneColor(category?: string | null): string {
  const c = (category || "").toLowerCase();
  if (c.includes("good")) return "var(--aqi-good)";
  if (c.includes("satisfactory")) return "var(--aqi-satisfactory)";
  if (c.includes("moderate")) return "var(--aqi-moderate)";
  if (c.includes("unhealthy for sensitive")) return "var(--aqi-poor)";
  if (c.includes("poor") && !c.includes("very poor")) return "var(--aqi-poor)";
  if (c.includes("very poor") || c.includes("very unhealthy") || c.includes("severe") || c.includes("hazardous")) {
    return c.includes("severe") || c.includes("hazardous") ? "var(--aqi-severe)" : "var(--aqi-very-poor)";
  }
  if (c.includes("unhealthy")) return "var(--aqi-very-poor)";
  return "var(--accent)";
}

export function getAqiBandSurface(category?: string | null): { color: string; bg: string } {
  const c = (category || "").toLowerCase();
  if (c.includes("good")) return { color: "var(--aqi-good)", bg: "var(--aqi-good-bg)" };
  if (c.includes("satisfactory")) return { color: "var(--aqi-satisfactory)", bg: "var(--aqi-satisfactory-bg)" };
  if (c.includes("moderate")) return { color: "var(--aqi-moderate)", bg: "var(--aqi-moderate-bg)" };
  if (c.includes("unhealthy for sensitive")) return { color: "var(--aqi-poor)", bg: "var(--aqi-poor-bg)" };
  if (c.includes("poor") && !c.includes("very poor")) return { color: "var(--aqi-poor)", bg: "var(--aqi-poor-bg)" };
  if (c.includes("severe") || c.includes("hazardous")) return { color: "var(--aqi-severe)", bg: "var(--aqi-severe-bg)" };
  if (c.includes("very poor") || c.includes("very unhealthy") || c.includes("unhealthy")) {
    return { color: "var(--aqi-very-poor)", bg: "var(--aqi-very-poor-bg)" };
  }
  return { color: "var(--accent)", bg: "var(--accent-soft)" };
}
