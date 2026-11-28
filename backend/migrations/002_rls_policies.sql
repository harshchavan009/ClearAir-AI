-- ClearAir AI PostgreSQL + Supabase Migration 002: Row Level Security (RLS)
-- Ensures users can only read and modify their own records.

ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE household_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_preferences ENABLE ROW LEVEL SECURITY;
ALTER TABLE saved_locations ENABLE ROW LEVEL SECURITY;
ALTER TABLE daily_recommendations ENABLE ROW LEVEL SECURITY;
ALTER TABLE recommendation_actions ENABLE ROW LEVEL SECURITY;
ALTER TABLE saved_recommendations ENABLE ROW LEVEL SECURITY;
ALTER TABLE indoor_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE indoor_readings ENABLE ROW LEVEL SECURITY;
ALTER TABLE indoor_checklists ENABLE ROW LEVEL SECURITY;
ALTER TABLE commute_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE impact_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE assistant_conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE assistant_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE notification_preferences ENABLE ROW LEVEL SECURITY;
ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE community_participation ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_feedback ENABLE ROW LEVEL SECURITY;

-- Public read-only reference tables (no public write)
ALTER TABLE monitoring_stations ENABLE ROW LEVEL SECURITY;
ALTER TABLE air_quality_observations ENABLE ROW LEVEL SECURITY;
ALTER TABLE air_quality_forecasts ENABLE ROW LEVEL SECURITY;
ALTER TABLE emission_factors ENABLE ROW LEVEL SECURITY;
ALTER TABLE knowledge_sources ENABLE ROW LEVEL SECURITY;
ALTER TABLE community_challenges ENABLE ROW LEVEL SECURITY;

CREATE POLICY "users_self_select" ON users FOR SELECT USING (auth.uid() = id);
CREATE POLICY "users_self_update" ON users FOR UPDATE USING (auth.uid() = id);

CREATE POLICY "household_owner" ON household_profiles FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "preferences_owner" ON user_preferences FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "locations_owner" ON saved_locations FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "daily_recs_owner" ON daily_recommendations FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "rec_actions_owner" ON recommendation_actions FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "saved_recs_owner" ON saved_recommendations FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "indoor_profiles_owner" ON indoor_profiles FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "indoor_readings_owner" ON indoor_readings FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "indoor_checklists_owner" ON indoor_checklists FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "commute_owner" ON commute_records FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "impact_owner" ON impact_records FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "conversations_owner" ON assistant_conversations FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "messages_owner" ON assistant_messages FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "notif_prefs_owner" ON notification_preferences FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "notifications_owner" ON notifications FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "community_part_owner" ON community_participation FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "feedback_owner_read" ON user_feedback FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "feedback_owner_insert" ON user_feedback FOR INSERT WITH CHECK (auth.uid() = user_id OR user_id IS NULL);

-- Public read access for environmental reference tables (writes restricted to service_role)
CREATE POLICY "public_read_stations" ON monitoring_stations FOR SELECT USING (true);
CREATE POLICY "public_read_observations" ON air_quality_observations FOR SELECT USING (true);
CREATE POLICY "public_read_forecasts" ON air_quality_forecasts FOR SELECT USING (true);
CREATE POLICY "public_read_emission_factors" ON emission_factors FOR SELECT USING (true);
CREATE POLICY "public_read_knowledge" ON knowledge_sources FOR SELECT USING (true);
CREATE POLICY "public_read_challenges" ON community_challenges FOR SELECT USING (true);
