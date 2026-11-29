"""Real-time alert evaluation engine with freshness checks, cooldown deduplication, and SSE stream."""

from __future__ import annotations

import asyncio
import json
from datetime import datetime, timedelta, timezone
from typing import Any

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import Notification, NotificationPreference, SavedLocation, User
from app.time_utils import iso_utc

# Per-user async queues for real-time SSE alert delivery
_USER_QUEUES: dict[str, set[asyncio.Queue]] = {}


def subscribe_user_stream(user_id: str) -> asyncio.Queue:
    q: asyncio.Queue = asyncio.Queue(maxsize=32)
    _USER_QUEUES.setdefault(user_id, set()).add(q)
    return q


def unsubscribe_user_stream(user_id: str, q: asyncio.Queue) -> None:
    if user_id in _USER_QUEUES:
        _USER_QUEUES[user_id].discard(q)
        if not _USER_QUEUES[user_id]:
            _USER_QUEUES.pop(user_id, None)


def push_realtime_notification(user_id: str, notif: Notification) -> None:
    queues = _USER_QUEUES.get(user_id, set())
    if not queues:
        return
    payload = json.dumps(
        {
            "id": notif.id,
            "category": notif.category,
            "title": notif.title,
            "message": notif.message,
            "location_label": notif.location_label,
            "data_kind": notif.data_kind,
            "source_label": notif.source_label,
            "observed_at": iso_utc(notif.observed_at),
            "is_read": notif.is_read,
            "created_at": iso_utc(notif.created_at),
        }
    )
    for q in list(queues):
        try:
            q.put_nowait(payload)
        except asyncio.QueueFull:
            pass


def evaluate_alerts_for_user(
    db: Session,
    user_id: str,
    bundle: dict[str, Any],
    aqi_standard: str = "cpcb_india",
) -> list[Notification]:
    """Evaluate alert thresholds strictly against fresh data with cooldown deduplication."""
    if not bundle.get("available"):
        return []
    current = bundle.get("current")
    if not current:
        return []

    freshness = current.get("freshness", {})
    if freshness.get("is_stale"):
        # Never fire threshold notifications from stale readings.
        return []

    pref = db.scalar(select(NotificationPreference).where(NotificationPreference.user_id == user_id))
    if not pref:
        return []

    indices = current.get("indices", {})
    if aqi_standard == "cpcb_india":
        idx_info = indices.get("cpcb_official") if indices.get("cpcb_official", {}).get("eligible") else indices.get("cpcb_indicative", {})
    else:
        idx_info = indices.get("us_epa", {})

    aqi_val = idx_info.get("aqi")
    pm25_val = (current.get("pollutants", {}).get("pm25") or {}).get("value")
    loc_label = current.get("location_label") or "Selected location"
    source_label = current.get("provider_label") or "Environmental provider"
    data_kind = current.get("data_kind") or "modeled_forecast"
    observed_at = datetime.fromisoformat(current["observed_at"])
    is_demo = bool(current.get("is_demo", False))
    demo_tag = "Demo sample: " if is_demo else ""

    created: list[Notification] = []
    cooldown_cutoff = datetime.now(timezone.utc) - timedelta(minutes=pref.cooldown_minutes)

    def _maybe_create(category: str, dedupe_key: str, title: str, message: str) -> None:
        recent = db.scalar(
            select(Notification).where(
                Notification.user_id == user_id,
                Notification.dedupe_key == dedupe_key,
                Notification.created_at >= cooldown_cutoff,
            )
        )
        if recent:
            return
        notif = Notification(
            user_id=user_id,
            category=category,
            title=f"{demo_tag}{title}",
            message=message,
            location_label=loc_label,
            data_kind=data_kind,
            source_label=source_label,
            observed_at=observed_at,
            dedupe_key=dedupe_key,
            is_read=False,
        )
        db.add(notif)
        db.commit()
        db.refresh(notif)
        push_realtime_notification(user_id, notif)
        created.append(notif)

    if aqi_val is not None and aqi_val >= pref.high_aqi_threshold:
        _maybe_create(
            category="high_aqi",
            dedupe_key=f"high_aqi:{loc_label}:{is_demo}",
            title=f"Elevated AQI ({aqi_val}) in {loc_label}",
            message=(
                f"Latest {source_label} reading reached {aqi_val} ({idx_info.get('category')}), above your alert threshold of {pref.high_aqi_threshold}."
            ),
        )

    if pm25_val is not None and pm25_val >= pref.pm25_threshold_ugm3:
        kind_text = "demo fixture" if is_demo else ("station measurement" if data_kind == "station_measurement" else "modeled estimate")
        _maybe_create(
            category="elevated_pm25",
            dedupe_key=f"elevated_pm25:{loc_label}:{is_demo}",
            title=f"Elevated PM2.5 ({pm25_val} µg/m³) in {loc_label}",
            message=(
                f"PM2.5 is currently {pm25_val} µg/m³ ({kind_text}), exceeding your threshold of {pref.pm25_threshold_ugm3} µg/m³."
            ),
        )

    if pref.forecast_spike_alerts:
        forecast = bundle.get("forecast", [])[:12]
        spike_pts = [f for f in forecast if f.get("pm25_ugm3") is not None and float(f["pm25_ugm3"]) >= pref.pm25_threshold_ugm3 * 1.15]
        if spike_pts:
            peak = max(spike_pts, key=lambda x: float(x["pm25_ugm3"]))
            _maybe_create(
                category="forecast_spike",
                dedupe_key=f"forecast_spike:{loc_label}:{is_demo}",
                title=f"Upcoming PM2.5 spike forecast for {loc_label}",
                message=(
                    f"Modeled forecast indicates PM2.5 may reach {peak['pm25_ugm3']} µg/m³ near {peak['timestamp'][:16].replace('T', ' ')} UTC."
                ),
            )

    return created


async def evaluate_saved_locations_job(db_factory) -> None:
    """Periodic background ingestion & alert evaluation across saved default locations."""
    from app.providers.aggregator import get_environmental_bundle

    with db_factory() as db:
        default_locs = db.scalars(select(SavedLocation).where(SavedLocation.is_default.is_(True))).all()

    for loc in default_locs[:25]:
        try:
            with db_factory() as db:
                from app.models import UserPreference
                pref = db.scalar(select(UserPreference).where(UserPreference.user_id == loc.user_id))
                demo_mode = bool(pref.demo_mode_enabled) if pref else False
                std = pref.aqi_standard if pref else "cpcb_india"

            bundle = await get_environmental_bundle(
                loc.latitude,
                loc.longitude,
                loc.name,
                demo_mode=demo_mode,
                force_refresh=True,
            )
            with db_factory() as db:
                evaluate_alerts_for_user(db, loc.user_id, bundle, aqi_standard=std)
        except Exception:
            continue
