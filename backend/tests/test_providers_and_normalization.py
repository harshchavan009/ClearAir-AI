from datetime import datetime, timedelta, timezone

from app.database import SessionLocal
from app.models import NotificationPreference, User
from app.providers.base import evaluate_freshness
from app.providers.demo_fixtures import get_demo_bundle
from app.providers.purpleair import apply_epa_purpleair_correction
from app.security import hash_password
from app.services.alerts import evaluate_alerts_for_user


def test_purpleair_barkjohn_2021_correction():
    # 0.524 * 100 - 0.0862 * 50 + 5.75 = 52.4 - 4.31 + 5.75 = 53.84
    assert apply_epa_purpleair_correction(100.0, 50.0) == 53.84
    assert apply_epa_purpleair_correction(0.0, 100.0) == 0.0


def test_demo_fixture_strict_labeling_and_stale_alerts():
    bundle = get_demo_bundle(28.6139, 77.2090, "New Delhi")
    obs = bundle["observation"]
    assert obs.is_demo is True
    assert obs.data_kind == "demo_fixture"
    assert "DEMO" in obs.provider_label

    # Fresh vs stale check
    old_ts = datetime.now(timezone.utc) - timedelta(hours=3)
    fresh_info = evaluate_freshness(old_ts, stale_threshold_minutes=90)
    assert fresh_info["is_stale"] is True
    assert fresh_info["freshness_status"] == "stale"

    # Alert engine MUST NOT emit alerts from stale data
    with SessionLocal() as db:
        u = User(
            email="alert-tester@example.com",
            password_hash=hash_password("AlertPass123!"),
            full_name="Alert Tester",
            email_verified=True,
        )
        db.add(u)
        db.flush()
        db.add(NotificationPreference(user_id=u.id, high_aqi_threshold=100, pm25_threshold_ugm3=30.0))
        db.commit()

        stale_bundle = {
            "available": True,
            "current": {
                "location_label": "Test City",
                "provider_label": "Demo",
                "data_kind": "demo_fixture",
                "is_demo": True,
                "observed_at": old_ts.isoformat(),
                "freshness": {"is_stale": True},
                "pollutants": {"pm25": {"value": 210.0}},
                "indices": {"cpcb_official": {"eligible": True, "aqi": 370, "category": "Very Poor"}},
            },
            "forecast": [],
        }
        fired_stale = evaluate_alerts_for_user(db, u.id, stale_bundle, "cpcb_india")
        assert len(fired_stale) == 0

        fresh_bundle = {
            "available": True,
            "current": {
                **stale_bundle["current"],
                "observed_at": datetime.now(timezone.utc).isoformat(),
                "freshness": {"is_stale": False},
            },
            "forecast": [],
        }
        fired_fresh = evaluate_alerts_for_user(db, u.id, fresh_bundle, "cpcb_india")
        assert len(fired_fresh) >= 1

        # Second immediate run MUST deduplicate within cooldown window
        fired_duplicate = evaluate_alerts_for_user(db, u.id, fresh_bundle, "cpcb_india")
        assert len(fired_duplicate) == 0
