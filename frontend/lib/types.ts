import type { SupportedLanguage } from "@/i18n/locales";

export type AqiStandard = "cpcb_india" | "us_epa";
export type ThemeChoice = "light" | "dark" | "system";
export type BackgroundMode = "video" | "still" | "off";
export type PaletteChoice = "clear-sky" | "ember";

export interface AccessibilityPrefs {
  reduceMotion: boolean;
  highContrast: boolean;
  largeText: boolean;
  localDigits?: boolean;
}

export interface PinnedWindowItem {
  id: string;
  title: string;
  locationLabel: string;
  startIso: string;
  endIso?: string;
  projectedAqi: number | null;
  note: string;
}

export interface ExtendedPreferenceInfo {
  background_mode: BackgroundMode;
  reduce_motion: boolean;
  high_contrast: boolean;
  large_text: boolean;
  email_digest_enabled: boolean;
  push_enabled: boolean;
  pinned_windows: PinnedWindowItem[];
}

export interface UserInfo {
  id: string;
  email: string;
  full_name: string;
  role: string;
  email_verified: boolean;
  is_demo_account: boolean;
  created_at: string;
}

export interface HouseholdInfo {
  household_size: number;
  has_children: boolean;
  has_older_adults: boolean;
  sensitivity_level: "standard" | "elevated" | "high";
  work_schedule: string;
  school_schedule: string;
  commute_modes: string[];
  filtration_available: boolean;
  filtration_details: string | null;
  budget_tier: "free" | "affordable" | "medium" | "premium";
  preferred_activities: string[];
  ai_memory_consent: boolean;
  onboarding_completed: boolean;
}

export interface PreferenceInfo {
  theme: ThemeChoice;
  language: SupportedLanguage;
  aqi_standard: AqiStandard;
  demo_mode_enabled: boolean;
  data_retention_days: number;
  location_consent: boolean;
}

export interface SavedLocationItem {
  id?: string;
  name: string;
  city: string;
  neighborhood?: string | null;
  state_region?: string | null;
  country_code: string;
  latitude: number;
  longitude: number;
  timezone: string;
  is_default?: boolean;
}

export interface PollutantReading {
  value: number | null;
  unit: string;
  label: string;
}

export interface AqiBlock {
  eligible: boolean;
  methodology: string;
  aqi: number | null;
  category: string | null;
  color_hex: string | null;
  dominant_pollutant: string | null;
  reason?: string | null;
  is_official_station_index?: boolean;
  averaging_window_basis?: string;
  completeness_check?: {
    eligible: boolean;
    pollutants_present: number;
    hours_in_24h_window: number;
    requirement: string;
  };
  label?: string;
  sub_indices?: Record<
    string,
    {
      sub_index: number;
      category: string;
      concentration?: number;
      concentration_converted?: number;
      averaging_basis?: string;
      unit: string;
      averaging_period?: string;
    }
  >;
}

export interface WhoExceedance {
  pollutant: string;
  measured: number;
  who_guideline: number;
  unit: string;
  averaging_period: string;
  exceeds: boolean;
  multiple_of_guideline: number;
}

export interface EnvironmentalObservation {
  provider: string;
  provider_label: string;
  data_kind: "station_measurement" | "community_sensor" | "modeled_forecast" | "demo_fixture";
  is_demo: boolean;
  location_label: string;
  station_name: string | null;
  latitude: number;
  longitude: number;
  observed_at: string;
  fetched_at: string;
  freshness: {
    observed_at: string;
    age_minutes: number;
    stale_threshold_minutes: number;
    is_stale: boolean;
    freshness_status: "fresh" | "stale";
  };
  attribution: string;
  license_name: string;
  averaging_basis: string;
  pollutants: Record<string, PollutantReading>;
  indices: {
    cpcb_official: AqiBlock;
    cpcb_indicative: AqiBlock;
    us_epa: AqiBlock;
    provider_reported: {
      us_aqi: number | null;
      us_aqi_category: string | null;
      european_aqi: number | null;
    };
  };
  who_2021_exceedances: WhoExceedance[];
  atmospheric_boundary?: {
    boundary_layer_height_m: number | null;
    temperature_2m_c: number | null;
    temperature_850hpa_c: number | null;
    inversion_delta_c: number | null;
    inversion_risk: string;
    dust_ugm3: number | null;
    aerosol_optical_depth: number | null;
    uv_index: number | null;
    source: string;
  } | null;
  weather: {
    temperature_c: number | null;
    humidity_pct: number | null;
    wind_speed_kmh: number | null;
    wind_direction_deg: number | null;
    summary: string | null;
    atmospheric_boundary?: {
      boundary_layer_height_m: number | null;
      temperature_2m_c: number | null;
      temperature_850hpa_c: number | null;
      inversion_delta_c: number | null;
      inversion_risk: string;
      dust_ugm3: number | null;
      aerosol_optical_depth: number | null;
      uv_index: number | null;
      source: string;
    } | null;
    relevance_note: string;
  };
  limitations: string[];
}

export interface SeriesPoint {
  timestamp: string;
  pm25_ugm3: number | null;
  pm10_ugm3: number | null;
  no2_ugm3: number | null;
  o3_ugm3: number | null;
  so2_ugm3: number | null;
  co_mgm3: number | null;
  cpcb_indicative_aqi: number | null;
  cpcb_category: string | null;
  us_aqi: number | null;
  european_aqi: number | null;
  temperature_c: number | null;
  humidity_pct: number | null;
  wind_speed_kmh: number | null;
  data_kind: string;
  provider_label: string;
}

export interface MonitoringStationItem {
  provider: string;
  external_station_id: string;
  name: string;
  city: string | null;
  country_code: string | null;
  latitude: number;
  longitude: number;
  data_kind: string;
  attribution: string;
  license_name: string;
  last_seen_at: string | null;
  pm25_ugm3: number | null;
  pm10_ugm3: number | null;
  no2_ugm3: number | null;
  o3_ugm3: number | null;
  cpcb_indicative_aqi: number | null;
  us_aqi: number | null;
  note: string | null;
}

export interface EnvironmentalBundle {
  available: boolean;
  mode: "live" | "demo";
  current: EnvironmentalObservation | null;
  station_observation: EnvironmentalObservation | null;
  history: SeriesPoint[];
  forecast: SeriesPoint[];
  stations: MonitoringStationItem[];
  firms?: {
    configured: boolean;
    env_var: string;
    source: string;
    count: number;
    hotspots: Array<{
      latitude: number;
      longitude: number;
      acq_date?: string;
      acq_time?: string;
      frp_mw?: number | null;
      confidence?: string;
    }>;
    disclaimer: string;
    note: string;
  } | null;
  provider_status: Record<string, { configured: boolean; status: string; role?: string }>;
  unavailable_reason: string | null;
}

export interface NotificationItem {
  id: string;
  category: string;
  title: string;
  message: string;
  location_label: string | null;
  data_kind: string;
  source_label: string;
  observed_at: string;
  is_read: boolean;
  created_at: string;
}
