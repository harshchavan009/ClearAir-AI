from __future__ import annotations

import asyncio
from datetime import date

from fastapi import APIRouter, Depends, HTTPException, Request, status
from fastapi.responses import StreamingResponse
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.database import get_db
from app.deps import get_current_user, get_optional_user, require_admin
from app.models import (
    CommunityChallenge,
    CommunityParticipation,
    KnowledgeSource,
    Notification,
    NotificationPreference,
    User,
    UserExtendedPreference,
    UserFeedback,
)
from app.schemas import (
    CommunityActionRequest,
    CommunityReportRequest,
    ContactFeedbackRequest,
    NotificationPreferenceUpdate,
)
from app.security import limiter, sanitize_plain_text
from app.services.alerts import subscribe_user_stream, unsubscribe_user_stream
from app.services.rag import ensure_knowledge_seeded
from app.time_utils import iso_utc

router = APIRouter(prefix="/api", tags=["community-alerts-knowledge"])


def ensure_community_seeded(db: Session) -> None:
    if db.scalar(select(func.count(CommunityChallenge.id))) > 0:
        return
    defaults = [
        CommunityChallenge(
            slug="winter-commute-shift",
            title="Public Transit & Carpool Week",
            category="sustainable_transport",
            description="Log shared-mobility, metro, or bus commutes instead of solo car trips during high-pollution weeks.",
            city_scope="Multi-city",
            starts_at=date(2026, 11, 1),
            ends_at=date(2026, 12, 31),
            target_actions=500,
            is_demo=False,
            status="active",
        ),
        CommunityChallenge(
            slug="clean-indoor-checklist",
            title="Household Clean-Air Readiness",
            category="indoor_air",
            description="Complete verified indoor particulate and combustion reduction checks across bedrooms and kitchens.",
            city_scope="All regions",
            starts_at=date(2026, 11, 1),
            ends_at=date(2027, 1, 31),
            target_actions=400,
            is_demo=False,
            status="active",
        ),
        CommunityChallenge(
            slug="no-open-burning-pledge",
            title="Zero Open Waste Burning Awareness",
            category="community_awareness",
            description="Support neighborhood awareness against winter dry-leaf and waste burning.",
            city_scope="Urban neighbourhoods",
            starts_at=date(2026, 11, 15),
            ends_at=date(2027, 2, 15),
            target_actions=300,
            is_demo=False,
            status="active",
        ),
    ]
    db.add_all(defaults)
    db.commit()


@router.get("/community/challenges")
def list_community_challenges(
    user: User | None = Depends(get_optional_user),
    db: Session = Depends(get_db),
):
    ensure_community_seeded(db)
    challenges = db.scalars(select(CommunityChallenge).order_by(CommunityChallenge.starts_at.asc())).all()
    items = []
    for ch in challenges:
        participants_count = db.scalar(
            select(func.count(CommunityParticipation.id)).where(
                CommunityParticipation.challenge_id == ch.id,
                CommunityParticipation.moderation_status == "approved",
            )
        ) or 0
        total_actions = db.scalar(
            select(func.coalesce(func.sum(CommunityParticipation.actions_logged), 0)).where(
                CommunityParticipation.challenge_id == ch.id,
                CommunityParticipation.moderation_status == "approved",
            )
        ) or 0
        my_entry = None
        if user:
            part = db.scalar(
                select(CommunityParticipation).where(
                    CommunityParticipation.challenge_id == ch.id,
                    CommunityParticipation.user_id == user.id,
                )
            )
            if part:
                my_entry = {"joined": True, "actions_logged": part.actions_logged}
        items.append(
            {
                "id": ch.id,
                "slug": ch.slug,
                "title": ch.title,
                "category": ch.category,
                "description": ch.description,
                "city_scope": ch.city_scope,
                "starts_at": str(ch.starts_at),
                "ends_at": str(ch.ends_at),
                "target_actions": ch.target_actions,
                "status": ch.status,
                "participants_count": int(participants_count),
                "total_actions_logged": int(total_actions),
                "my_participation": my_entry or {"joined": False, "actions_logged": 0},
            }
        )
    return {
        "challenges": items,
        "privacy_note": "Counts reflect aggregate participation records in the database. Individual household profiles and locations are never exposed publicly.",
    }


@router.post("/community/participate")
def join_or_log_community_action(
    payload: CommunityActionRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    ch = db.get(CommunityChallenge, payload.challenge_id)
    if not ch:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Community challenge not found.")

    part = db.scalar(
        select(CommunityParticipation).where(
            CommunityParticipation.challenge_id == ch.id,
            CommunityParticipation.user_id == current_user.id,
        )
    )
    if not part:
        part = CommunityParticipation(
            challenge_id=ch.id,
            user_id=current_user.id,
            actions_logged=payload.actions_to_add,
        )
        db.add(part)
    else:
        part.actions_logged += payload.actions_to_add

    db.commit()
    db.refresh(part)
    return {"challenge_id": ch.id, "actions_logged": part.actions_logged}


@router.post("/community/report")
def report_community_item(
    payload: CommunityReportRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    ch = db.get(CommunityChallenge, payload.challenge_id)
    if not ch:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Challenge not found.")

    db.add(
        UserFeedback(
            user_id=current_user.id,
            category="community_moderation_report",
            subject=f"Report on challenge {ch.slug}",
            message=sanitize_plain_text(payload.reason, 500),
            status="queued_for_moderation",
        )
    )
    db.commit()
    return {"reported": True, "message": "Report logged for moderator review."}


@router.get("/notifications")
def list_notifications(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    stmt = (
        select(Notification)
        .where(Notification.user_id == current_user.id)
        .order_by(Notification.created_at.desc())
        .limit(40)
    )
    if not current_user.is_demo_account:
        legacy_tag = f"%{chr(91)}DEMO{chr(93)}%"
        stmt = (
            select(Notification)
            .where(
                Notification.user_id == current_user.id,
                Notification.data_kind != "demo_fixture",
                ~Notification.title.ilike(legacy_tag),
            )
            .order_by(Notification.created_at.desc())
            .limit(40)
        )
    items = db.scalars(stmt).all()
    unread = len([n for n in items if not n.is_read])
    return {
        "unread_count": unread,
        "notifications": [
            {
                "id": n.id,
                "category": n.category,
                "title": n.title,
                "message": n.message,
                "location_label": n.location_label,
                "data_kind": n.data_kind,
                "source_label": n.source_label,
                "observed_at": iso_utc(n.observed_at),
                "is_read": n.is_read,
                "created_at": iso_utc(n.created_at),
            }
            for n in items
        ],
    }


@router.post("/notifications/{notification_id}/read")
def mark_notification_read(
    notification_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    notif = db.get(Notification, notification_id)
    if not notif or notif.user_id != current_user.id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Notification not found.")
    notif.is_read = True
    db.commit()
    return {"id": notif.id, "is_read": True}


@router.get("/notifications/preferences")
def get_notification_prefs(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    pref = db.scalar(select(NotificationPreference).where(NotificationPreference.user_id == current_user.id))
    if not pref:
        pref = NotificationPreference(user_id=current_user.id)
        db.add(pref)
        db.commit()
        db.refresh(pref)
    ext = db.scalar(select(UserExtendedPreference).where(UserExtendedPreference.user_id == current_user.id))
    return {
        "high_aqi_threshold": pref.high_aqi_threshold,
        "pm25_threshold_ugm3": pref.pm25_threshold_ugm3,
        "forecast_spike_alerts": pref.forecast_spike_alerts,
        "daily_summary_enabled": pref.daily_summary_enabled,
        "planner_reminders_enabled": pref.planner_reminders_enabled,
        "filter_maintenance_reminders": pref.filter_maintenance_reminders,
        "cooldown_minutes": pref.cooldown_minutes,
        "email_digest_enabled": ext.email_digest_enabled if ext else False,
        "push_enabled": ext.push_enabled if ext else False,
    }


@router.put("/notifications/preferences")
def update_notification_prefs(
    payload: NotificationPreferenceUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    pref = db.scalar(select(NotificationPreference).where(NotificationPreference.user_id == current_user.id))
    if not pref:
        pref = NotificationPreference(user_id=current_user.id)
        db.add(pref)
    data = payload.model_dump()
    email_digest_enabled = bool(data.pop("email_digest_enabled", False))
    push_enabled = bool(data.pop("push_enabled", False))
    for k, v in data.items():
        setattr(pref, k, v)
    ext = db.scalar(select(UserExtendedPreference).where(UserExtendedPreference.user_id == current_user.id))
    if not ext:
        ext = UserExtendedPreference(user_id=current_user.id)
        db.add(ext)
    ext.email_digest_enabled = email_digest_enabled
    ext.push_enabled = push_enabled
    db.commit()
    db.refresh(pref)
    return payload.model_dump()


@router.get("/notifications/stream")
async def stream_realtime_notifications(request: Request, current_user: User = Depends(get_current_user)):
    queue = subscribe_user_stream(current_user.id)

    async def _gen():
        try:
            yield 'data: {"type": "connected"}\n\n'
            while True:
                if await request.is_disconnected():
                    break
                try:
                    msg = await asyncio.wait_for(queue.get(), timeout=20.0)
                    yield f"data: {msg}\n\n"
                except asyncio.TimeoutError:
                    yield ": keepalive\n\n"
        finally:
            unsubscribe_user_stream(current_user.id, queue)

    return StreamingResponse(_gen(), media_type="text/event-stream")


@router.get("/knowledge/sources")
def list_knowledge_sources(db: Session = Depends(get_db)):
    ensure_knowledge_seeded(db)
    docs = db.scalars(select(KnowledgeSource).order_by(KnowledgeSource.topic.asc())).all()
    return {
        "sources": [
            {
                "id": d.id,
                "slug": d.slug,
                "title": d.title,
                "publisher": d.publisher,
                "source_url": d.source_url,
                "license_info": d.license_info,
                "retrieved_at": str(d.retrieved_at),
                "topic": d.topic,
                "summary": d.summary,
                "content_markdown": d.content_markdown,
            }
            for d in docs
        ]
    }


@router.post("/contact", status_code=status.HTTP_201_CREATED)
@limiter.limit("10/minute")
def submit_contact_feedback(
    request: Request,
    payload: ContactFeedbackRequest,
    user: User | None = Depends(get_optional_user),
    db: Session = Depends(get_db),
):
    fb = UserFeedback(
        user_id=user.id if user else None,
        category=payload.category,
        subject=sanitize_plain_text(payload.subject, 160),
        message=sanitize_plain_text(payload.message, 2000),
        contact_email=str(payload.contact_email) if payload.contact_email else None,
    )
    db.add(fb)
    db.commit()
    db.refresh(fb)
    return {"id": fb.id, "status": fb.status, "message": "Thank you. Your inquiry has been recorded."}


@router.get("/admin/overview")
def admin_overview(
    _admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    return {
        "users_count": db.scalar(select(func.count(User.id))) or 0,
        "feedback_count": db.scalar(select(func.count(UserFeedback.id))) or 0,
    }
