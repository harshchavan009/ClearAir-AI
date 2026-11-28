-- ClearAir AI PostgreSQL + pgvector Migration 001: Normalized Core Schema
-- Target: PostgreSQL 15+ / Supabase

CREATE EXTENSION IF NOT EXISTS "pgcrypto";
CREATE EXTENSION IF NOT EXISTS "vector";

-- 1. Users
CREATE TABLE IF NOT EXISTS users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email VARCHAR(320) NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    full_name VARCHAR(120) NOT NULL,
    role VARCHAR(32) NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'moderator', 'admin')),
    email_verified BOOLEAN NOT NULL DEFAULT FALSE,
    verification_token_hash TEXT,
    reset_token_hash TEXT,
    reset_token_expires_at TIMESTAMPTZ,
    is_demo_account BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_users_email ON users (email);

-- 2. Household Profiles
CREATE TABLE IF NOT EXISTS household_profiles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
    household_size INTEGER NOT NULL DEFAULT 1 CHECK (household_size BETWEEN 1 AND 30),
    has_children BOOLEAN NOT NULL DEFAULT FALSE,
    has_older_adults BOOLEAN NOT NULL DEFAULT FALSE,
    sensitivity_level VARCHAR(32) NOT NULL DEFAULT 'standard' CHECK (sensitivity_level IN ('standard', 'elevated', 'high')),
    work_schedule VARCHAR(64) NOT NULL DEFAULT 'standard_day',
    school_schedule VARCHAR(64) NOT NULL DEFAULT 'none',
    commute_modes JSONB NOT NULL DEFAULT '["public_transit", "walking"]'::jsonb,
    filtration_available BOOLEAN NOT NULL DEFAULT FALSE,
    filtration_details VARCHAR(240),
    budget_tier VARCHAR(32) NOT NULL DEFAULT 'affordable' CHECK (budget_tier IN ('free', 'affordable', 'medium', 'premium')),
    preferred_activities JSONB NOT NULL DEFAULT '["walking", "commuting"]'::jsonb,
    ai_memory_consent BOOLEAN NOT NULL DEFAULT FALSE,
    onboarding_completed BOOLEAN NOT NULL DEFAULT FALSE,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. User Preferences
CREATE TABLE IF NOT EXISTS user_preferences (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
    theme VARCHAR(16) NOT NULL DEFAULT 'light' CHECK (theme IN ('light', 'dark', 'system')),
    language VARCHAR(8) NOT NULL DEFAULT 'en' CHECK (language IN ('en', 'hi', 'gu')),
    aqi_standard VARCHAR(16) NOT NULL DEFAULT 'cpcb_india' CHECK (aqi_standard IN ('cpcb_india', 'us_epa')),
    demo_mode_enabled BOOLEAN NOT NULL DEFAULT FALSE,
    data_retention_days INTEGER NOT NULL DEFAULT 365 CHECK (data_retention_days BETWEEN 30 AND 1825),
    location_consent BOOLEAN NOT NULL DEFAULT FALSE,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. Saved Locations
CREATE TABLE IF NOT EXISTS saved_locations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    name VARCHAR(160) NOT NULL,
    city VARCHAR(120) NOT NULL,
    neighborhood VARCHAR(120),
    state_region VARCHAR(120),
    country_code VARCHAR(8) NOT NULL,
    latitude DOUBLE PRECISION NOT NULL CHECK (latitude BETWEEN -90 AND 90),
    longitude DOUBLE PRECISION NOT NULL CHECK (longitude BETWEEN -180 AND 180),
    timezone VARCHAR(64) NOT NULL DEFAULT 'UTC',
    is_default BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_saved_locations_user ON saved_locations (user_id, is_default);

-- 5. Monitoring Stations
CREATE TABLE IF NOT EXISTS monitoring_stations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    provider VARCHAR(32) NOT NULL CHECK (provider IN ('cpcb_datagovin', 'openaq', 'purpleair', 'open_meteo', 'demo_fixture')),
    external_station_id VARCHAR(128) NOT NULL,
    name VARCHAR(200) NOT NULL,
    city VARCHAR(120),
    country_code VARCHAR(8),
    latitude DOUBLE PRECISION NOT NULL,
    longitude DOUBLE PRECISION NOT NULL,
    data_kind VARCHAR(32) NOT NULL CHECK (data_kind IN ('station_measurement', 'community_sensor', 'modeled_forecast', 'demo_fixture')),
    attribution TEXT NOT NULL,
    license_name VARCHAR(120) NOT NULL,
    last_seen_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (provider, external_station_id)
);
CREATE INDEX IF NOT EXISTS idx_stations_geo ON monitoring_stations (latitude, longitude);

-- 6. Air Quality Observations
CREATE TABLE IF NOT EXISTS air_quality_observations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    station_id UUID REFERENCES monitoring_stations(id) ON DELETE SET NULL,
    provider VARCHAR(32) NOT NULL,
    data_kind VARCHAR(32) NOT NULL CHECK (data_kind IN ('station_measurement', 'community_sensor', 'modeled_forecast', 'demo_fixture')),
    location_label VARCHAR(160) NOT NULL,
    latitude DOUBLE PRECISION NOT NULL,
    longitude DOUBLE PRECISION NOT NULL,
    observed_at TIMESTAMPTZ NOT NULL,
    fetched_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    pm25_ugm3 DOUBLE PRECISION,
    pm10_ugm3 DOUBLE PRECISION,
    no2_ugm3 DOUBLE PRECISION,
    o3_ugm3 DOUBLE PRECISION,
    so2_ugm3 DOUBLE PRECISION,
    co_mgm3 DOUBLE PRECISION,
    nh3_ugm3 DOUBLE PRECISION,
    pb_ugm3 DOUBLE PRECISION,
    cpcb_aqi INTEGER,
    cpcb_category VARCHAR(32),
    us_aqi INTEGER,
    us_category VARCHAR(64),
    dominant_pollutant VARCHAR(32),
    temperature_c DOUBLE PRECISION,
    humidity_pct DOUBLE PRECISION,
    wind_speed_kmh DOUBLE PRECISION,
    wind_direction_deg DOUBLE PRECISION,
    weather_summary VARCHAR(120),
    raw_metadata JSONB NOT NULL DEFAULT '{}'::jsonb
);
CREATE INDEX IF NOT EXISTS idx_aq_obs_geo_time ON air_quality_observations (latitude, longitude, observed_at DESC);

-- 7. Air Quality Forecasts
CREATE TABLE IF NOT EXISTS air_quality_forecasts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    provider VARCHAR(32) NOT NULL,
    data_kind VARCHAR(32) NOT NULL DEFAULT 'modeled_forecast',
    location_label VARCHAR(160) NOT NULL,
    latitude DOUBLE PRECISION NOT NULL,
    longitude DOUBLE PRECISION NOT NULL,
    forecast_for TIMESTAMPTZ NOT NULL,
    issued_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    pm25_ugm3 DOUBLE PRECISION,
    pm10_ugm3 DOUBLE PRECISION,
    no2_ugm3 DOUBLE PRECISION,
    o3_ugm3 DOUBLE PRECISION,
    so2_ugm3 DOUBLE PRECISION,
    co_mgm3 DOUBLE PRECISION,
    us_aqi_provider INTEGER,
    european_aqi_provider INTEGER,
    temperature_c DOUBLE PRECISION,
    humidity_pct DOUBLE PRECISION,
    wind_speed_kmh DOUBLE PRECISION
);
CREATE INDEX IF NOT EXISTS idx_aq_forecast_geo_time ON air_quality_forecasts (latitude, longitude, forecast_for);

-- 8. Daily Recommendations
CREATE TABLE IF NOT EXISTS daily_recommendations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    location_label VARCHAR(160) NOT NULL,
    plan_date DATE NOT NULL,
    aqi_standard VARCHAR(16) NOT NULL,
    aqi_value INTEGER,
    aqi_category VARCHAR(64),
    data_kind VARCHAR(32) NOT NULL,
    source_label VARCHAR(120) NOT NULL,
    observed_at TIMESTAMPTZ NOT NULL,
    summary TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_daily_recs_user_date ON daily_recommendations (user_id, plan_date DESC);

-- 9. Recommendation Actions
CREATE TABLE IF NOT EXISTS recommendation_actions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    daily_recommendation_id UUID NOT NULL REFERENCES daily_recommendations(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    time_block VARCHAR(24) NOT NULL CHECK (time_block IN ('morning', 'afternoon', 'evening', 'night')),
    action_title VARCHAR(200) NOT NULL,
    why_it_matters TEXT NOT NULL,
    suggested_time VARCHAR(64) NOT NULL,
    expected_benefit TEXT NOT NULL,
    alternative_action TEXT NOT NULL,
    estimated_cost VARCHAR(64) NOT NULL,
    difficulty VARCHAR(24) NOT NULL CHECK (difficulty IN ('easy', 'moderate', 'involved')),
    evidence_source VARCHAR(200) NOT NULL,
    status VARCHAR(24) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'completed', 'dismissed')),
    completed_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_rec_actions_user ON recommendation_actions (user_id, status);

-- 10. Saved Recommendations
CREATE TABLE IF NOT EXISTS saved_recommendations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    action_id UUID REFERENCES recommendation_actions(id) ON DELETE SET NULL,
    title VARCHAR(200) NOT NULL,
    category VARCHAR(64) NOT NULL,
    notes TEXT,
    evidence_source VARCHAR(200) NOT NULL,
    saved_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_saved_recs_user ON saved_recommendations (user_id, saved_at DESC);

-- 11. Indoor Profiles
CREATE TABLE IF NOT EXISTS indoor_profiles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    room_name VARCHAR(64) NOT NULL CHECK (room_name IN ('bedroom', 'living_room', 'kitchen', 'childrens_room', 'study_room')),
    area_sqft DOUBLE PRECISION NOT NULL CHECK (area_sqft BETWEEN 20 AND 5000),
    ceiling_height_ft DOUBLE PRECISION NOT NULL DEFAULT 9.0 CHECK (ceiling_height_ft BETWEEN 6 AND 30),
    has_indoor_sensor BOOLEAN NOT NULL DEFAULT FALSE,
    has_hepa_purifier BOOLEAN NOT NULL DEFAULT FALSE,
    purifier_cadr_cfm DOUBLE PRECISION CHECK (purifier_cadr_cfm IS NULL OR purifier_cadr_cfm >= 0),
    ventilation_type VARCHAR(64) NOT NULL DEFAULT 'natural_windows',
    cooking_fuel VARCHAR(64) NOT NULL DEFAULT 'lpg_gas',
    has_kitchen_exhaust BOOLEAN NOT NULL DEFAULT FALSE,
    smoke_or_incense_present BOOLEAN NOT NULL DEFAULT FALSE,
    budget_tier VARCHAR(32) NOT NULL DEFAULT 'affordable',
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (user_id, room_name)
);

-- 12. Indoor Readings
CREATE TABLE IF NOT EXISTS indoor_readings (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    room_name VARCHAR(64) NOT NULL,
    pm25_ugm3 DOUBLE PRECISION CHECK (pm25_ugm3 IS NULL OR pm25_ugm3 >= 0),
    co2_ppm DOUBLE PRECISION CHECK (co2_ppm IS NULL OR co2_ppm >= 250),
    humidity_pct DOUBLE PRECISION CHECK (humidity_pct IS NULL OR (humidity_pct BETWEEN 0 AND 100)),
    source_kind VARCHAR(32) NOT NULL DEFAULT 'user_entered' CHECK (source_kind IN ('user_entered', 'demo_fixture')),
    notes VARCHAR(300),
    recorded_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_indoor_readings_user ON indoor_readings (user_id, recorded_at DESC);

-- 13. Indoor Checklists
CREATE TABLE IF NOT EXISTS indoor_checklists (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    room_name VARCHAR(64) NOT NULL,
    item_key VARCHAR(80) NOT NULL,
    title VARCHAR(200) NOT NULL,
    budget_tier VARCHAR(32) NOT NULL,
    completed BOOLEAN NOT NULL DEFAULT FALSE,
    completed_at TIMESTAMPTZ,
    UNIQUE (user_id, room_name, item_key)
);

-- 14. Emission Factors (Reference Table)
CREATE TABLE IF NOT EXISTS emission_factors (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    mode_key VARCHAR(48) NOT NULL UNIQUE,
    label VARCHAR(120) NOT NULL,
    kg_co2e_per_pkm DOUBLE PRECISION NOT NULL CHECK (kg_co2e_per_pkm >= 0),
    unit_basis VARCHAR(48) NOT NULL,
    source_name VARCHAR(200) NOT NULL,
    source_url TEXT NOT NULL,
    methodology_notes TEXT NOT NULL,
    year INTEGER NOT NULL
);

-- 15. Commute Records
CREATE TABLE IF NOT EXISTS commute_records (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    origin_label VARCHAR(160) NOT NULL,
    destination_label VARCHAR(160) NOT NULL,
    distance_km DOUBLE PRECISION NOT NULL CHECK (distance_km > 0 AND distance_km <= 2000),
    baseline_mode VARCHAR(48) NOT NULL,
    selected_mode VARCHAR(48) NOT NULL,
    baseline_kg_co2e DOUBLE PRECISION NOT NULL,
    selected_kg_co2e DOUBLE PRECISION NOT NULL,
    avoided_kg_co2e DOUBLE PRECISION NOT NULL,
    outdoor_aqi_at_trip INTEGER,
    aqi_standard VARCHAR(16),
    emission_factor_source VARCHAR(200) NOT NULL,
    uncertainty_note TEXT NOT NULL,
    recorded_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_commute_user ON commute_records (user_id, recorded_at DESC);

-- 16. Impact Records
CREATE TABLE IF NOT EXISTS impact_records (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    concept_domain VARCHAR(32) NOT NULL CHECK (concept_domain IN ('environmental_impact', 'exposure_management')),
    action_type VARCHAR(64) NOT NULL,
    description VARCHAR(240) NOT NULL,
    distance_km DOUBLE PRECISION,
    original_assumption VARCHAR(120),
    selected_alternative VARCHAR(120),
    co2e_avoided_kg DOUBLE PRECISION NOT NULL DEFAULT 0 CHECK (co2e_avoided_kg >= 0),
    emission_factor_source VARCHAR(200),
    calculation_method TEXT NOT NULL,
    uncertainty_note TEXT NOT NULL,
    is_demo BOOLEAN NOT NULL DEFAULT FALSE,
    recorded_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_impact_user ON impact_records (user_id, recorded_at DESC);

-- 17. Knowledge Sources & Vector Chunks
CREATE TABLE IF NOT EXISTS knowledge_sources (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    slug VARCHAR(96) NOT NULL UNIQUE,
    title VARCHAR(240) NOT NULL,
    publisher VARCHAR(160) NOT NULL,
    source_url TEXT NOT NULL,
    license_info VARCHAR(160) NOT NULL,
    retrieved_at DATE NOT NULL,
    topic VARCHAR(64) NOT NULL,
    summary TEXT NOT NULL,
    content_markdown TEXT NOT NULL,
    embedding vector(1536),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 18. Assistant Conversations
CREATE TABLE IF NOT EXISTS assistant_conversations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    title VARCHAR(200) NOT NULL DEFAULT 'New Air Quality Conversation',
    location_label VARCHAR(160),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_conversations_user ON assistant_conversations (user_id, updated_at DESC);

-- 19. Assistant Messages
CREATE TABLE IF NOT EXISTS assistant_messages (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    conversation_id UUID NOT NULL REFERENCES assistant_conversations(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    role VARCHAR(16) NOT NULL CHECK (role IN ('user', 'assistant')),
    content TEXT NOT NULL,
    structured_payload JSONB,
    is_demo BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_messages_conv ON assistant_messages (conversation_id, created_at ASC);

-- 20. Notification Preferences
CREATE TABLE IF NOT EXISTS notification_preferences (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
    high_aqi_threshold INTEGER NOT NULL DEFAULT 201 CHECK (high_aqi_threshold BETWEEN 50 AND 500),
    pm25_threshold_ugm3 DOUBLE PRECISION NOT NULL DEFAULT 90.0,
    forecast_spike_alerts BOOLEAN NOT NULL DEFAULT TRUE,
    daily_summary_enabled BOOLEAN NOT NULL DEFAULT TRUE,
    planner_reminders_enabled BOOLEAN NOT NULL DEFAULT TRUE,
    filter_maintenance_reminders BOOLEAN NOT NULL DEFAULT TRUE,
    cooldown_minutes INTEGER NOT NULL DEFAULT 180 CHECK (cooldown_minutes BETWEEN 30 AND 1440),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 21. Notifications
CREATE TABLE IF NOT EXISTS notifications (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    category VARCHAR(48) NOT NULL,
    title VARCHAR(200) NOT NULL,
    message TEXT NOT NULL,
    location_label VARCHAR(160),
    data_kind VARCHAR(32) NOT NULL,
    source_label VARCHAR(120) NOT NULL,
    observed_at TIMESTAMPTZ NOT NULL,
    dedupe_key VARCHAR(160) NOT NULL,
    is_read BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications (user_id, is_read, created_at DESC);

-- 22. Community Challenges
CREATE TABLE IF NOT EXISTS community_challenges (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    slug VARCHAR(96) NOT NULL UNIQUE,
    title VARCHAR(200) NOT NULL,
    category VARCHAR(64) NOT NULL,
    description TEXT NOT NULL,
    city_scope VARCHAR(120) NOT NULL,
    starts_at DATE NOT NULL,
    ends_at DATE NOT NULL,
    target_actions INTEGER NOT NULL DEFAULT 500,
    is_demo BOOLEAN NOT NULL DEFAULT FALSE,
    status VARCHAR(24) NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'upcoming', 'completed')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 23. Community Participation (Aggregate public metrics only; never expose private household details)
CREATE TABLE IF NOT EXISTS community_participation (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    challenge_id UUID NOT NULL REFERENCES community_challenges(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    actions_logged INTEGER NOT NULL DEFAULT 0 CHECK (actions_logged >= 0),
    reported_flag BOOLEAN NOT NULL DEFAULT FALSE,
    report_reason VARCHAR(240),
    moderation_status VARCHAR(24) NOT NULL DEFAULT 'approved' CHECK (moderation_status IN ('approved', 'flagged', 'removed')),
    joined_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (challenge_id, user_id)
);

-- 24. User Feedback
CREATE TABLE IF NOT EXISTS user_feedback (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES users(id) ON DELETE SET NULL,
    category VARCHAR(48) NOT NULL,
    subject VARCHAR(160) NOT NULL,
    message TEXT NOT NULL,
    contact_email VARCHAR(320),
    status VARCHAR(24) NOT NULL DEFAULT 'received',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
