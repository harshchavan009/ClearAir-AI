-- Pass 5 Migration 004: Purge any demo fixture contamination from live (non-demo) accounts.

DELETE FROM notifications
WHERE (title LIKE '[DEMO]%' OR data_kind = 'demo_fixture')
  AND user_id IN (SELECT id FROM users WHERE is_demo_account = FALSE);

DELETE FROM recommendation_actions
WHERE daily_recommendation_id IN (
  SELECT id FROM daily_recommendations
  WHERE data_kind = 'demo_fixture'
    AND user_id IN (SELECT id FROM users WHERE is_demo_account = FALSE)
);

DELETE FROM daily_recommendations
WHERE data_kind = 'demo_fixture'
  AND user_id IN (SELECT id FROM users WHERE is_demo_account = FALSE);

DELETE FROM impact_records
WHERE is_demo = TRUE
  AND user_id IN (SELECT id FROM users WHERE is_demo_account = FALSE);

DELETE FROM assistant_messages
WHERE is_demo = TRUE
  AND user_id IN (SELECT id FROM users WHERE is_demo_account = FALSE);
