from __future__ import annotations

import uuid
from datetime import date, datetime, timezone
from typing import Any, Optional

from sqlalchemy import (
    JSON,
    Boolean,
    CheckConstraint,
    Date,
    DateTime,
    Float,
    ForeignKey,
    Integer,
    String,
    Text,
    UniqueConstraint,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


def new_uuid() -> str:
    return str(uuid.uuid4())


class User(Base):
    __tablename__ = "users"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_uuid)
    email: Mapped[str] = mapped_column(String(320), unique=True, index=True, nullable=False)
    password_hash: Mapped[str] = mapped_column(Text, nullable=False)
    full_name: Mapped[str] = mapped_column(String(120), nullable=False)
    role: Mapped[str] = mapped_column(String(32), default="user", nullable=False)
    email_verified: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    verification_token_hash: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    reset_token_hash: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    reset_token_expires_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    is_demo_account: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)

    household_profile: Mapped[Optional["HouseholdProfile"]] = relationship(
        back_populates="user", cascade="all, delete-orphan", uselist=False
    )
    preferences: Mapped[Optional["UserPreference"]] = relationship(
        back_populates="user", cascade="all, delete-orphan", uselist=False
    )
    notification_preferences: Mapped[Optional["NotificationPreference"]] = relationship(
        back_populates="user", cascade="all, delete-orphan", uselist=False
    )
    saved_locations: Mapped[list["SavedLocation"]] = relationship(
        back_populates="user", cascade="all, delete-orphan"
    )


class HouseholdProfile(Base):
    __tablename__ = "household_profiles"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_uuid)
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), unique=True, nullable=False)
    household_size: Mapped[int] = mapped_column(Integer, default=1, nullable=False)
    has_children: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    has_older_adults: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    sensitivity_level: Mapped[str] = mapped_column(String(32), default="standard", nullable=False)
    work_schedule: Mapped[str] = mapped_column(String(64), default="standard_day", nullable=False)
    school_schedule: Mapped[str] = mapped_column(String(64), default="none", nullable=False)
    commute_modes: Mapped[list[str]] = mapped_column(JSON, default=lambda: ["public_transit", "walking"], nullable=False)
    filtration_available: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    filtration_details: Mapped[Optional[str]] = mapped_column(String(240), nullable=True)
    budget_tier: Mapped[str] = mapped_column(String(32), default="affordable", nullable=False)
    preferred_activities: Mapped[list[str]] = mapped_column(JSON, default=lambda: ["walking", "commuting"], nullable=False)
    ai_memory_consent: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    onboarding_completed: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)

    user: Mapped["User"] = relationship(back_populates="household_profile")


class UserPreference(Base):
    __tablename__ = "user_preferences"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_uuid)
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), unique=True, nullable=False)
    theme: Mapped[str] = mapped_column(String(16), default="light", nullable=False)
    language: Mapped[str] = mapped_column(String(8), default="en", nullable=False)
    aqi_standard: Mapped[str] = mapped_column(String(16), default="cpcb_india", nullable=False)
    demo_mode_enabled: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    data_retention_days: Mapped[int] = mapped_column(Integer, default=365, nullable=False)
    location_consent: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)

    user: Mapped["User"] = relationship(back_populates="preferences")


class SavedLocation(Base):
    __tablename__ = "saved_locations"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_uuid)
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True, nullable=False)
    name: Mapped[str] = mapped_column(String(160), nullable=False)
    city: Mapped[str] = mapped_column(String(120), nullable=False)
    neighborhood: Mapped[Optional[str]] = mapped_column(String(120), nullable=True)
    state_region: Mapped[Optional[str]] = mapped_column(String(120), nullable=True)
    country_code: Mapped[str] = mapped_column(String(8), nullable=False)
    latitude: Mapped[float] = mapped_column(Float, nullable=False)
    longitude: Mapped[float] = mapped_column(Float, nullable=False)
    timezone: Mapped[str] = mapped_column(String(64), default="UTC", nullable=False)
    is_default: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)

    user: Mapped["User"] = relationship(back_populates="saved_locations")


class MonitoringStation(Base):
    __tablename__ = "monitoring_stations"
    __table_args__ = (UniqueConstraint("provider", "external_station_id", name="uq_provider_station"),)

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_uuid)
    provider: Mapped[str] = mapped_column(String(32), nullable=False)
    external_station_id: Mapped[str] = mapped_column(String(128), nullable=False)
    name: Mapped[str] = mapped_column(String(200), nullable=False)
    city: Mapped[Optional[str]] = mapped_column(String(120), nullable=True)
    country_code: Mapped[Optional[str]] = mapped_column(String(8), nullable=True)
    latitude: Mapped[float] = mapped_column(Float, index=True, nullable=False)
    longitude: Mapped[float] = mapped_column(Float, index=True, nullable=False)
    data_kind: Mapped[str] = mapped_column(String(32), nullable=False)
    attribution: Mapped[str] = mapped_column(Text, nullable=False)
    license_name: Mapped[str] = mapped_column(String(120), nullable=False)
    last_seen_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)


class AirQualityObservation(Base):
    __tablename__ = "air_quality_observations"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_uuid)
    station_id: Mapped[Optional[str]] = mapped_column(ForeignKey("monitoring_stations.id", ondelete="SET NULL"), nullable=True)
    provider: Mapped[str] = mapped_column(String(32), nullable=False)
    data_kind: Mapped[str] = mapped_column(String(32), nullable=False)
    location_label: Mapped[str] = mapped_column(String(160), nullable=False)
    latitude: Mapped[float] = mapped_column(Float, index=True, nullable=False)
    longitude: Mapped[float] = mapped_column(Float, index=True, nullable=False)
    observed_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), index=True, nullable=False)
    fetched_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)
    pm25_ugm3: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    pm10_ugm3: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    no2_ugm3: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    o3_ugm3: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    so2_ugm3: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    co_mgm3: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    nh3_ugm3: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    pb_ugm3: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    cpcb_aqi: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    cpcb_category: Mapped[Optional[str]] = mapped_column(String(32), nullable=True)
    us_aqi: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    us_category: Mapped[Optional[str]] = mapped_column(String(64), nullable=True)
    dominant_pollutant: Mapped[Optional[str]] = mapped_column(String(32), nullable=True)
    temperature_c: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    humidity_pct: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    wind_speed_kmh: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    wind_direction_deg: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    weather_summary: Mapped[Optional[str]] = mapped_column(String(120), nullable=True)
    raw_metadata: Mapped[dict[str, Any]] = mapped_column(JSON, default=dict, nullable=False)


class AirQualityForecast(Base):
    __tablename__ = "air_quality_forecasts"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_uuid)
    provider: Mapped[str] = mapped_column(String(32), nullable=False)
    data_kind: Mapped[str] = mapped_column(String(32), default="modeled_forecast", nullable=False)
    location_label: Mapped[str] = mapped_column(String(160), nullable=False)
    latitude: Mapped[float] = mapped_column(Float, index=True, nullable=False)
    longitude: Mapped[float] = mapped_column(Float, index=True, nullable=False)
    forecast_for: Mapped[datetime] = mapped_column(DateTime(timezone=True), index=True, nullable=False)
    issued_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)
    pm25_ugm3: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    pm10_ugm3: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    no2_ugm3: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    o3_ugm3: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    so2_ugm3: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    co_mgm3: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    us_aqi_provider: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    european_aqi_provider: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    temperature_c: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    humidity_pct: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    wind_speed_kmh: Mapped[Optional[float]] = mapped_column(Float, nullable=True)


class DailyRecommendation(Base):
    __tablename__ = "daily_recommendations"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_uuid)
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True, nullable=False)
    location_label: Mapped[str] = mapped_column(String(160), nullable=False)
    plan_date: Mapped[date] = mapped_column(Date, index=True, nullable=False)
    aqi_standard: Mapped[str] = mapped_column(String(16), nullable=False)
    aqi_value: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    aqi_category: Mapped[Optional[str]] = mapped_column(String(64), nullable=True)
    data_kind: Mapped[str] = mapped_column(String(32), nullable=False)
    source_label: Mapped[str] = mapped_column(String(120), nullable=False)
    observed_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    summary: Mapped[str] = mapped_column(Text, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)

    actions: Mapped[list["RecommendationAction"]] = relationship(
        back_populates="daily_recommendation", cascade="all, delete-orphan"
    )


class RecommendationAction(Base):
    __tablename__ = "recommendation_actions"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_uuid)
    daily_recommendation_id: Mapped[str] = mapped_column(
        ForeignKey("daily_recommendations.id", ondelete="CASCADE"), index=True, nullable=False
    )
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True, nullable=False)
    time_block: Mapped[str] = mapped_column(String(24), nullable=False)
    action_title: Mapped[str] = mapped_column(String(200), nullable=False)
    why_it_matters: Mapped[str] = mapped_column(Text, nullable=False)
    suggested_time: Mapped[str] = mapped_column(String(64), nullable=False)
    expected_benefit: Mapped[str] = mapped_column(Text, nullable=False)
    alternative_action: Mapped[str] = mapped_column(Text, nullable=False)
    estimated_cost: Mapped[str] = mapped_column(String(64), nullable=False)
    difficulty: Mapped[str] = mapped_column(String(24), nullable=False)
    evidence_source: Mapped[str] = mapped_column(String(200), nullable=False)
    status: Mapped[str] = mapped_column(String(24), default="pending", nullable=False)
    completed_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)

    daily_recommendation: Mapped["DailyRecommendation"] = relationship(back_populates="actions")


class SavedRecommendation(Base):
    __tablename__ = "saved_recommendations"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_uuid)
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True, nullable=False)
    action_id: Mapped[Optional[str]] = mapped_column(ForeignKey("recommendation_actions.id", ondelete="SET NULL"), nullable=True)
    title: Mapped[str] = mapped_column(String(200), nullable=False)
    category: Mapped[str] = mapped_column(String(64), nullable=False)
    notes: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    evidence_source: Mapped[str] = mapped_column(String(200), nullable=False)
    saved_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)


class IndoorProfile(Base):
    __tablename__ = "indoor_profiles"
    __table_args__ = (UniqueConstraint("user_id", "room_name", name="uq_user_room"),)

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_uuid)
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True, nullable=False)
    room_name: Mapped[str] = mapped_column(String(64), nullable=False)
    area_sqft: Mapped[float] = mapped_column(Float, nullable=False)
    ceiling_height_ft: Mapped[float] = mapped_column(Float, default=9.0, nullable=False)
    has_indoor_sensor: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    has_hepa_purifier: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    purifier_cadr_cfm: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    ventilation_type: Mapped[str] = mapped_column(String(64), default="natural_windows", nullable=False)
    cooking_fuel: Mapped[str] = mapped_column(String(64), default="lpg_gas", nullable=False)
    has_kitchen_exhaust: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    smoke_or_incense_present: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    budget_tier: Mapped[str] = mapped_column(String(32), default="affordable", nullable=False)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)


class IndoorReading(Base):
    __tablename__ = "indoor_readings"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_uuid)
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True, nullable=False)
    room_name: Mapped[str] = mapped_column(String(64), nullable=False)
    pm25_ugm3: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    co2_ppm: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    humidity_pct: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    source_kind: Mapped[str] = mapped_column(String(32), default="user_entered", nullable=False)
    notes: Mapped[Optional[str]] = mapped_column(String(300), nullable=True)
    recorded_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)


class IndoorChecklist(Base):
    __tablename__ = "indoor_checklists"
    __table_args__ = (UniqueConstraint("user_id", "room_name", "item_key", name="uq_user_room_item"),)

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_uuid)
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True, nullable=False)
    room_name: Mapped[str] = mapped_column(String(64), nullable=False)
    item_key: Mapped[str] = mapped_column(String(80), nullable=False)
    title: Mapped[str] = mapped_column(String(200), nullable=False)
    budget_tier: Mapped[str] = mapped_column(String(32), nullable=False)
    completed: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    completed_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)


class EmissionFactor(Base):
    __tablename__ = "emission_factors"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_uuid)
    mode_key: Mapped[str] = mapped_column(String(48), unique=True, nullable=False)
    label: Mapped[str] = mapped_column(String(120), nullable=False)
    kg_co2e_per_pkm: Mapped[float] = mapped_column(Float, nullable=False)
    unit_basis: Mapped[str] = mapped_column(String(48), nullable=False)
    source_name: Mapped[str] = mapped_column(String(200), nullable=False)
    source_url: Mapped[str] = mapped_column(Text, nullable=False)
    methodology_notes: Mapped[str] = mapped_column(Text, nullable=False)
    year: Mapped[int] = mapped_column(Integer, nullable=False)


class CommuteRecord(Base):
    __tablename__ = "commute_records"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_uuid)
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True, nullable=False)
    origin_label: Mapped[str] = mapped_column(String(160), nullable=False)
    destination_label: Mapped[str] = mapped_column(String(160), nullable=False)
    distance_km: Mapped[float] = mapped_column(Float, nullable=False)
    baseline_mode: Mapped[str] = mapped_column(String(48), nullable=False)
    selected_mode: Mapped[str] = mapped_column(String(48), nullable=False)
    baseline_kg_co2e: Mapped[float] = mapped_column(Float, nullable=False)
    selected_kg_co2e: Mapped[float] = mapped_column(Float, nullable=False)
    avoided_kg_co2e: Mapped[float] = mapped_column(Float, nullable=False)
    outdoor_aqi_at_trip: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    aqi_standard: Mapped[Optional[str]] = mapped_column(String(16), nullable=True)
    emission_factor_source: Mapped[str] = mapped_column(String(200), nullable=False)
    uncertainty_note: Mapped[str] = mapped_column(Text, nullable=False)
    recorded_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)


class ImpactRecord(Base):
    __tablename__ = "impact_records"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_uuid)
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True, nullable=False)
    concept_domain: Mapped[str] = mapped_column(String(32), nullable=False)
    action_type: Mapped[str] = mapped_column(String(64), nullable=False)
    description: Mapped[str] = mapped_column(String(240), nullable=False)
    distance_km: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    original_assumption: Mapped[Optional[str]] = mapped_column(String(120), nullable=True)
    selected_alternative: Mapped[Optional[str]] = mapped_column(String(120), nullable=True)
    co2e_avoided_kg: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)
    emission_factor_source: Mapped[Optional[str]] = mapped_column(String(200), nullable=True)
    calculation_method: Mapped[str] = mapped_column(Text, nullable=False)
    uncertainty_note: Mapped[str] = mapped_column(Text, nullable=False)
    is_demo: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    recorded_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)


class KnowledgeSource(Base):
    __tablename__ = "knowledge_sources"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_uuid)
    slug: Mapped[str] = mapped_column(String(96), unique=True, nullable=False)
    title: Mapped[str] = mapped_column(String(240), nullable=False)
    publisher: Mapped[str] = mapped_column(String(160), nullable=False)
    source_url: Mapped[str] = mapped_column(Text, nullable=False)
    license_info: Mapped[str] = mapped_column(String(160), nullable=False)
    retrieved_at: Mapped[date] = mapped_column(Date, nullable=False)
    topic: Mapped[str] = mapped_column(String(64), nullable=False)
    summary: Mapped[str] = mapped_column(Text, nullable=False)
    content_markdown: Mapped[str] = mapped_column(Text, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)


class AssistantConversation(Base):
    __tablename__ = "assistant_conversations"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_uuid)
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True, nullable=False)
    title: Mapped[str] = mapped_column(String(200), default="New Air Quality Conversation", nullable=False)
    location_label: Mapped[Optional[str]] = mapped_column(String(160), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)

    messages: Mapped[list["AssistantMessage"]] = relationship(
        back_populates="conversation", cascade="all, delete-orphan", order_by="AssistantMessage.created_at"
    )


class AssistantMessage(Base):
    __tablename__ = "assistant_messages"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_uuid)
    conversation_id: Mapped[str] = mapped_column(
        ForeignKey("assistant_conversations.id", ondelete="CASCADE"), index=True, nullable=False
    )
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True, nullable=False)
    role: Mapped[str] = mapped_column(String(16), nullable=False)
    content: Mapped[str] = mapped_column(Text, nullable=False)
    structured_payload: Mapped[Optional[dict[str, Any]]] = mapped_column(JSON, nullable=True)
    is_demo: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)

    conversation: Mapped["AssistantConversation"] = relationship(back_populates="messages")


class NotificationPreference(Base):
    __tablename__ = "notification_preferences"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_uuid)
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), unique=True, nullable=False)
    high_aqi_threshold: Mapped[int] = mapped_column(Integer, default=201, nullable=False)
    pm25_threshold_ugm3: Mapped[float] = mapped_column(Float, default=90.0, nullable=False)
    forecast_spike_alerts: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    daily_summary_enabled: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    planner_reminders_enabled: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    filter_maintenance_reminders: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    cooldown_minutes: Mapped[int] = mapped_column(Integer, default=180, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)

    user: Mapped["User"] = relationship(back_populates="notification_preferences")


class UserExtendedPreference(Base):
    __tablename__ = "user_extended_preferences"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_uuid)
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), unique=True, nullable=False)
    background_mode: Mapped[str] = mapped_column(String(16), default="video", nullable=False)
    reduce_motion: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    high_contrast: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    large_text: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    email_digest_enabled: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    push_enabled: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    pinned_windows_json: Mapped[list[dict[str, Any]]] = mapped_column(JSON, default=list, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)


class Notification(Base):
    __tablename__ = "notifications"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_uuid)
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True, nullable=False)
    category: Mapped[str] = mapped_column(String(48), nullable=False)
    title: Mapped[str] = mapped_column(String(200), nullable=False)
    message: Mapped[str] = mapped_column(Text, nullable=False)
    location_label: Mapped[Optional[str]] = mapped_column(String(160), nullable=True)
    data_kind: Mapped[str] = mapped_column(String(32), nullable=False)
    source_label: Mapped[str] = mapped_column(String(120), nullable=False)
    observed_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    dedupe_key: Mapped[str] = mapped_column(String(160), nullable=False)
    is_read: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)


class CommunityChallenge(Base):
    __tablename__ = "community_challenges"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_uuid)
    slug: Mapped[str] = mapped_column(String(96), unique=True, nullable=False)
    title: Mapped[str] = mapped_column(String(200), nullable=False)
    category: Mapped[str] = mapped_column(String(64), nullable=False)
    description: Mapped[str] = mapped_column(Text, nullable=False)
    city_scope: Mapped[str] = mapped_column(String(120), nullable=False)
    starts_at: Mapped[date] = mapped_column(Date, nullable=False)
    ends_at: Mapped[date] = mapped_column(Date, nullable=False)
    target_actions: Mapped[int] = mapped_column(Integer, default=500, nullable=False)
    is_demo: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    status: Mapped[str] = mapped_column(String(24), default="active", nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)


class CommunityParticipation(Base):
    __tablename__ = "community_participation"
    __table_args__ = (UniqueConstraint("challenge_id", "user_id", name="uq_challenge_user"),)

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_uuid)
    challenge_id: Mapped[str] = mapped_column(ForeignKey("community_challenges.id", ondelete="CASCADE"), nullable=False)
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    actions_logged: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    reported_flag: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    report_reason: Mapped[Optional[str]] = mapped_column(String(240), nullable=True)
    moderation_status: Mapped[str] = mapped_column(String(24), default="approved", nullable=False)
    joined_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)


class SustainableActionState(Base):
    __tablename__ = "sustainable_action_states"
    __table_args__ = (UniqueConstraint("user_id", "action_key", name="uq_sust_user_action"),)

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_uuid)
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True, nullable=False)
    action_key: Mapped[str] = mapped_column(String(96), nullable=False)
    category: Mapped[str] = mapped_column(String(48), nullable=False)
    title: Mapped[str] = mapped_column(String(200), nullable=False)
    saved: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    status: Mapped[str] = mapped_column(String(24), default="pending", nullable=False)
    source_or_assumptions: Mapped[str] = mapped_column(String(240), nullable=False)
    location_label: Mapped[Optional[str]] = mapped_column(String(160), nullable=True)
    completed_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)


class UserFeedback(Base):
    __tablename__ = "user_feedback"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_uuid)
    user_id: Mapped[Optional[str]] = mapped_column(ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    category: Mapped[str] = mapped_column(String(48), nullable=False)
    subject: Mapped[str] = mapped_column(String(160), nullable=False)
    message: Mapped[str] = mapped_column(Text, nullable=False)
    contact_email: Mapped[Optional[str]] = mapped_column(String(320), nullable=True)
    status: Mapped[str] = mapped_column(String(24), default="received", nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)
