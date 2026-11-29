from __future__ import annotations

from datetime import date, datetime
from typing import Any, Literal, Optional
from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator


# --- Auth & User Management ---

class RegisterRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)
    full_name: str = Field(min_length=2, max_length=120)
    accept_terms: bool

    @field_validator("accept_terms")
    @classmethod
    def must_accept(cls, v: bool) -> bool:
        if not v:
            raise ValueError("You must accept the Privacy Policy and Terms and Conditions.")
        return v


class LoginRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=1, max_length=128)


class VerifyEmailRequest(BaseModel):
    token: str = Field(min_length=10, max_length=256)


class PasswordResetRequest(BaseModel):
    email: EmailStr


class PasswordResetConfirm(BaseModel):
    token: str = Field(min_length=10, max_length=256)
    new_password: str = Field(min_length=8, max_length=128)


class UserPublic(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: str
    email: str
    full_name: str
    role: str
    email_verified: bool
    is_demo_account: bool
    created_at: datetime


# --- Profile & Preferences ---

class HouseholdProfileUpdate(BaseModel):
    household_size: int = Field(default=1, ge=1, le=30)
    has_children: bool = False
    has_older_adults: bool = False
    sensitivity_level: Literal["standard", "elevated", "high"] = "standard"
    work_schedule: str = Field(default="standard_day", max_length=64)
    school_schedule: str = Field(default="none", max_length=64)
    commute_modes: list[str] = Field(default_factory=lambda: ["public_transit", "walking"], max_length=10)
    filtration_available: bool = False
    filtration_details: Optional[str] = Field(default=None, max_length=240)
    budget_tier: Literal["free", "affordable", "medium", "premium"] = "affordable"
    preferred_activities: list[str] = Field(default_factory=lambda: ["walking", "commuting"], max_length=10)
    ai_memory_consent: bool = False
    onboarding_completed: bool = True


class UserPreferenceUpdate(BaseModel):
    theme: Literal["light", "dark", "system"] = "light"
    language: Literal["en", "hi", "gu", "mr", "bn", "ta", "te", "kn", "ml", "pa", "ur"] = "en"
    aqi_standard: Literal["cpcb_india", "us_epa"] = "cpcb_india"
    demo_mode_enabled: bool = False
    data_retention_days: int = Field(default=365, ge=30, le=1825)
    location_consent: bool = False


class ExtendedPreferenceUpdate(BaseModel):
    background_mode: Literal["video", "still", "off"] = "video"
    reduce_motion: bool = False
    high_contrast: bool = False
    large_text: bool = False
    email_digest_enabled: bool = False
    push_enabled: bool = False
    pinned_windows: list[dict[str, Any]] = Field(default_factory=list, max_length=20)


class ProfileUpdateRequest(BaseModel):
    full_name: Optional[str] = Field(default=None, min_length=2, max_length=120)
    household: Optional[HouseholdProfileUpdate] = None
    preferences: Optional[UserPreferenceUpdate] = None
    extended_preferences: Optional[ExtendedPreferenceUpdate] = None


class SavedLocationCreate(BaseModel):
    name: str = Field(min_length=1, max_length=160)
    city: str = Field(min_length=1, max_length=120)
    neighborhood: Optional[str] = Field(default=None, max_length=120)
    state_region: Optional[str] = Field(default=None, max_length=120)
    country_code: str = Field(min_length=2, max_length=8)
    latitude: float = Field(ge=-90.0, le=90.0)
    longitude: float = Field(ge=-180.0, le=180.0)
    timezone: str = Field(default="UTC", max_length=64)
    is_default: bool = False


# --- Daily Recommendations & Exposure ---

class GenerateDailyPlanRequest(BaseModel):
    latitude: float = Field(ge=-90.0, le=90.0)
    longitude: float = Field(ge=-180.0, le=180.0)
    location_label: str = Field(min_length=1, max_length=160)
    demo_mode: bool = False


class RecommendationActionUpdate(BaseModel):
    action_id: str
    status: Literal["pending", "completed", "dismissed"]


class SaveRecommendationRequest(BaseModel):
    action_id: Optional[str] = None
    title: str = Field(min_length=2, max_length=200)
    category: str = Field(min_length=2, max_length=64)
    notes: Optional[str] = Field(default=None, max_length=1000)
    evidence_source: str = Field(min_length=2, max_length=200)


class SustainablePlanRequest(BaseModel):
    latitude: float = Field(ge=-90.0, le=90.0)
    longitude: float = Field(ge=-180.0, le=180.0)
    location_label: str = Field(min_length=1, max_length=160)
    category: Optional[Literal["all", "transportation", "household", "waste", "everyday_lifestyle"]] = "all"
    demo_mode: bool = False
    is_stale_override: Optional[bool] = None


class SustainableActionStateRequest(BaseModel):
    action_key: str = Field(min_length=2, max_length=96)
    category: Literal["transportation", "household", "waste", "everyday_lifestyle"]
    title: str = Field(min_length=2, max_length=200)
    saved: Optional[bool] = None
    status: Optional[Literal["pending", "completed", "dismissed"]] = None
    source_or_assumptions: str = Field(default="ClearAir AI deterministic guideline", min_length=2, max_length=240)
    location_label: Optional[str] = Field(default=None, max_length=160)
    is_demo: bool = False


class ExposureAdvisorRequest(BaseModel):
    latitude: float = Field(ge=-90.0, le=90.0)
    longitude: float = Field(ge=-180.0, le=180.0)
    location_label: str = Field(min_length=1, max_length=160)
    activity: Literal[
        "outdoor_exercise",
        "walking",
        "cycling",
        "childrens_play",
        "school_commute",
        "general_travel",
        "outdoor_work",
    ]
    duration_minutes: int = Field(ge=5, le=720)
    sensitivity_level: Literal["standard", "elevated", "high"] = "standard"
    demo_mode: bool = False


# --- Indoor Coach ---

class IndoorAssessmentRequest(BaseModel):
    room_name: Literal["bedroom", "living_room", "kitchen", "childrens_room", "study_room"]
    area_sqft: float = Field(ge=20.0, le=5000.0)
    ceiling_height_ft: float = Field(default=9.0, ge=6.0, le=30.0)
    has_indoor_sensor: bool = False
    has_hepa_purifier: bool = False
    purifier_cadr_cfm: Optional[float] = Field(default=None, ge=0.0, le=2000.0)
    ventilation_type: Literal["natural_windows", "exhaust_fan", "mechanical_hvac", "sealed_ac"] = "natural_windows"
    cooking_fuel: Literal["electric_induction", "lpg_gas", "piped_gas", "solid_biomass", "none"] = "lpg_gas"
    has_kitchen_exhaust: bool = False
    smoke_or_incense_present: bool = False
    budget_tier: Literal["free", "affordable", "medium", "premium"] = "affordable"
    measured_pm25_ugm3: Optional[float] = Field(default=None, ge=0.0, le=2000.0)
    measured_co2_ppm: Optional[float] = Field(default=None, ge=250.0, le=10000.0)
    measured_humidity_pct: Optional[float] = Field(default=None, ge=0.0, le=100.0)
    outdoor_pm25_ugm3: Optional[float] = Field(default=None, ge=0.0, le=2000.0)
    demo_mode: bool = False


class IndoorChecklistToggleRequest(BaseModel):
    room_name: Literal["bedroom", "living_room", "kitchen", "childrens_room", "study_room"]
    item_key: str = Field(min_length=2, max_length=80)
    title: str = Field(min_length=2, max_length=200)
    budget_tier: Literal["free", "affordable", "medium", "premium"] = "affordable"
    completed: bool


# --- Commute & Impact ---

class CommuteCompareRequest(BaseModel):
    origin_label: str = Field(min_length=1, max_length=160)
    destination_label: str = Field(min_length=1, max_length=160)
    distance_km: float = Field(gt=0.1, le=2000.0)
    baseline_mode: Literal[
        "private_car",
        "carpool_2",
        "carpool_3",
        "bus_local",
        "metro_rail",
        "light_rail",
        "ev_car",
        "walking",
        "cycling",
    ] = "private_car"
    selected_mode: Optional[str] = None
    latitude: Optional[float] = Field(default=None, ge=-90.0, le=90.0)
    longitude: Optional[float] = Field(default=None, ge=-180.0, le=180.0)
    save_record: bool = False
    demo_mode: bool = False


class ImpactCalculateRequest(BaseModel):
    concept_domain: Literal["environmental_impact", "exposure_management"]
    action_type: str = Field(min_length=2, max_length=64)
    description: str = Field(min_length=3, max_length=240)
    distance_km: Optional[float] = Field(default=None, gt=0.0, le=2000.0)
    original_mode: Optional[str] = Field(default="private_car", max_length=48)
    selected_mode: Optional[str] = Field(default=None, max_length=48)
    is_demo: bool = False


# --- AI Assistant Structured Schema (Section 19) ---

class AssistantStructuredResponse(BaseModel):
    summary: str = Field(min_length=5, max_length=2500)
    environmental_context: dict[str, Any] = Field(default_factory=dict)
    recommended_actions: list[str] = Field(default_factory=list)
    reasoning: list[str] = Field(default_factory=list)
    alternatives: list[str] = Field(default_factory=list)
    impact: dict[str, Any] = Field(default_factory=dict)
    sources: list[dict[str, str]] = Field(default_factory=list)
    data_timestamp: Optional[str] = None
    disclaimer: str = Field(min_length=5, max_length=600)


class AssistantChatRequest(BaseModel):
    message: str = Field(min_length=1, max_length=2500)
    conversation_id: Optional[str] = None
    latitude: Optional[float] = Field(default=None, ge=-90.0, le=90.0)
    longitude: Optional[float] = Field(default=None, ge=-180.0, le=180.0)
    location_label: Optional[str] = Field(default=None, max_length=160)
    demo_mode: bool = False
    locale: str = Field(default="en", max_length=12)


# --- Alerts & Community & Contact ---

class NotificationPreferenceUpdate(BaseModel):
    high_aqi_threshold: int = Field(default=201, ge=50, le=500)
    pm25_threshold_ugm3: float = Field(default=90.0, ge=5.0, le=500.0)
    forecast_spike_alerts: bool = True
    daily_summary_enabled: bool = True
    planner_reminders_enabled: bool = True
    filter_maintenance_reminders: bool = True
    cooldown_minutes: int = Field(default=180, ge=30, le=1440)
    email_digest_enabled: bool = False
    push_enabled: bool = False


class CommunityActionRequest(BaseModel):
    challenge_id: str
    actions_to_add: int = Field(default=1, ge=1, le=20)


class CommunityReportRequest(BaseModel):
    challenge_id: str
    reason: str = Field(min_length=5, max_length=240)


class ContactFeedbackRequest(BaseModel):
    category: Literal["general", "data_issue", "bug_report", "privacy", "partnership"] = "general"
    subject: str = Field(min_length=3, max_length=160)
    message: str = Field(min_length=10, max_length=2000)
    contact_email: Optional[EmailStr] = None
