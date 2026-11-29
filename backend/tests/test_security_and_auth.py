from sqlalchemy import select
from app.database import SessionLocal
from app.models import User


def _register_and_login(client, email: str, password: str, name: str):
    reg = client.post(
        "/api/auth/register",
        json={"email": email, "password": password, "full_name": name, "accept_terms": True},
    )
    assert reg.status_code == 201
    data = reg.json()
    token = data["access_token"]
    verify_tok = data["dev_verification_token"]
    ver = client.post("/api/auth/verify-email", json={"token": verify_tok})
    assert ver.status_code == 200
    assert ver.json()["verified"] is True
    return token, data["user"]["id"]


def test_auth_lifecycle_headers_and_cross_user_isolation(client):
    token_a, user_a_id = _register_and_login(client, "alice@example.com", "StrongPass!123", "Alice Test")
    token_b, _ = _register_and_login(client, "bob@example.com", "StrongPass!456", "Bob Test")

    # Verify password is hashed in DB, never plaintext
    with SessionLocal() as db:
        u = db.get(User, user_a_id)
        assert u is not None
        assert u.password_hash.startswith("pbkdf2_sha256$")
        assert "StrongPass!123" not in u.password_hash

    # Verify security headers are set
    health = client.get("/api/health")
    assert health.status_code == 200
    assert health.headers["X-Content-Type-Options"] == "nosniff"
    assert health.headers["X-Frame-Options"] == "DENY"

    # Alice creates a saved location
    loc_resp = client.post(
        "/api/locations",
        headers={"Authorization": f"Bearer {token_a}"},
        json={
            "name": "Alice Home",
            "city": "Ahmedabad",
            "country_code": "IN",
            "latitude": 23.0225,
            "longitude": 72.5714,
            "timezone": "Asia/Kolkata",
            "is_default": True,
        },
    )
    assert loc_resp.status_code == 201
    loc_id = loc_resp.json()["location"]["id"]

    # Cross-user access check: Bob MUST NOT delete or set Alice's location
    bob_del = client.delete(f"/api/locations/{loc_id}", headers={"Authorization": f"Bearer {token_b}"})
    assert bob_del.status_code == 404

    bob_def = client.put(f"/api/locations/{loc_id}/default", headers={"Authorization": f"Bearer {token_b}"})
    assert bob_def.status_code == 404

    # Non-admin MUST NOT access /api/admin/overview
    admin_attempt = client.get("/api/admin/overview", headers={"Authorization": f"Bearer {token_a}"})
    assert admin_attempt.status_code == 403

    # Unauthenticated request to protected profile MUST return 401
    saved_cookies = dict(client.cookies)
    client.cookies.clear()
    unauth = client.get("/api/profile")
    assert unauth.status_code == 401
    for k, v in saved_cookies.items():
        client.cookies.set(k, v)

    # Password reset flow
    reset_req = client.post("/api/auth/password-reset/request", json={"email": "bob@example.com"})
    assert reset_req.status_code == 200
    reset_tok = reset_req.json()["dev_reset_token"]
    reset_conf = client.post(
        "/api/auth/password-reset/confirm",
        json={"token": reset_tok, "new_password": "NewStrongPass!789"},
    )
    assert reset_conf.status_code == 200

    login_new = client.post("/api/auth/login", json={"email": "bob@example.com", "password": "NewStrongPass!789"})
    assert login_new.status_code == 200

    # Account deletion erases Bob completely
    del_acc = client.delete("/api/auth/account", headers={"Authorization": f"Bearer {login_new.json()['access_token']}"})
    assert del_acc.status_code == 200
    with SessionLocal() as db:
        assert db.scalar(select(User).where(User.email == "bob@example.com")) is None


def test_demo_fixture_alerts_never_persist_for_live_account(client):
    from app.models import Notification

    token_u, user_id = _register_and_login(client, "nodemo@example.com", "StrongPass!999", "Live User")
    resp = client.get(
        "/api/air-quality/current?lat=28.6139&lon=77.209&demo=true",
        headers={"Authorization": f"Bearer {token_u}"},
    )
    assert resp.status_code == 200
    assert resp.json()["current"]["is_demo"] is True

    with SessionLocal() as db:
        rows = db.scalars(select(Notification).where(Notification.user_id == user_id)).all()
        assert len(rows) == 0

    notifs = client.get("/api/notifications", headers={"Authorization": f"Bearer {token_u}"}).json()
    assert "[DEMO]" not in str(notifs)
    assert "demo_fixture" not in str(notifs)


def test_database_url_driver_normalization():
    from app.config import Settings

    assert Settings(database_url="postgres://user:pw@host:5432/db").resolved_database_url == "postgresql+psycopg://user:pw@host:5432/db"
    assert Settings(database_url="postgresql://user:pw@host:5432/db").resolved_database_url == "postgresql+psycopg://user:pw@host:5432/db"
    assert Settings(database_url="postgresql+psycopg://user:pw@host:5432/db").resolved_database_url == "postgresql+psycopg://user:pw@host:5432/db"
