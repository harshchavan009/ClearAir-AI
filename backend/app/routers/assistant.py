from __future__ import annotations

from datetime import datetime, timezone
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Request, status
from fastapi.responses import StreamingResponse
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.database import get_db
from app.deps import get_current_user, get_optional_user
from app.models import AssistantConversation, AssistantMessage, HouseholdProfile, SavedLocation, User, UserPreference
from app.providers.aggregator import get_environmental_bundle
from app.schemas import AssistantChatRequest
from app.security import limiter, sanitize_plain_text
from app.services.assistant import generate_assistant_response, stream_assistant_events
from app.time_utils import iso_utc

router = APIRouter(prefix="/api/assistant", tags=["assistant"])


@router.post("/chat")
@limiter.limit("25/minute")
async def chat_with_assistant(
    request: Request,
    payload: AssistantChatRequest,
    current_user: Optional[User] = Depends(get_optional_user),
    db: Session = Depends(get_db),
):
    pref = db.scalar(select(UserPreference).where(UserPreference.user_id == current_user.id)) if current_user else None
    hp = db.scalar(select(HouseholdProfile).where(HouseholdProfile.user_id == current_user.id)) if current_user else None
    default_loc = (
        db.scalar(select(SavedLocation).where(SavedLocation.user_id == current_user.id, SavedLocation.is_default.is_(True)))
        if current_user
        else None
    )

    lat = payload.latitude if payload.latitude is not None else (default_loc.latitude if default_loc else 28.6139)
    lon = payload.longitude if payload.longitude is not None else (default_loc.longitude if default_loc else 77.2090)
    loc_label = payload.location_label or (default_loc.name if default_loc else "New Delhi, Delhi, India")
    use_demo = payload.demo_mode or (bool(pref.demo_mode_enabled) if pref else False)
    aqi_std = pref.aqi_standard if pref else "cpcb_india"

    household = {
        "sensitivity_level": hp.sensitivity_level if hp else "standard",
        "has_children": hp.has_children if hp else False,
        "has_older_adults": hp.has_older_adults if hp else False,
        "filtration_available": hp.filtration_available if hp else False,
        "budget_tier": hp.budget_tier if hp else "affordable",
        "commute_modes": hp.commute_modes if hp else ["public_transit"],
    }
    if hp and not hp.ai_memory_consent:
        household = {
            "sensitivity_level": "standard",
            "has_children": False,
            "has_older_adults": False,
            "filtration_available": False,
            "budget_tier": "affordable",
            "commute_modes": ["public_transit"],
        }

    clean_user_text = sanitize_plain_text(payload.message, 2500)
    env_bundle = await get_environmental_bundle(lat, lon, loc_label, demo_mode=use_demo)
    req_locale = (payload.locale or (pref.language if pref else "en") or "en").strip().lower()

    if not current_user:
        # Guest stateless mode: deterministic grounded template engine + RAG citations without DB persistence
        structured = await generate_assistant_response(
            db=db,
            user_message=clean_user_text,
            env_bundle=env_bundle,
            household=household,
            aqi_standard=aqi_std,
            locale=req_locale,
        )
        return StreamingResponse(
            stream_assistant_events(structured, "guest-session", f"guest-{int(datetime.now(timezone.utc).timestamp())}"),
            media_type="text/event-stream",
            headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"},
        )

    conv = None
    if payload.conversation_id:
        conv = db.get(AssistantConversation, payload.conversation_id)
        if not conv or conv.user_id != current_user.id:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Conversation not found.")
    else:
        title = sanitize_plain_text(payload.message, 80) or "Clean-Air Inquiry"
        conv = AssistantConversation(user_id=current_user.id, title=title, location_label=loc_label)
        db.add(conv)
        db.flush()

    user_msg = AssistantMessage(
        conversation_id=conv.id,
        user_id=current_user.id,
        role="user",
        content=clean_user_text,
        is_demo=use_demo,
    )
    db.add(user_msg)
    db.commit()

    structured = await generate_assistant_response(
        db=db,
        user_message=clean_user_text,
        env_bundle=env_bundle,
        household=household,
        aqi_standard=aqi_std,
        locale=req_locale,
    )

    assistant_msg = AssistantMessage(
        conversation_id=conv.id,
        user_id=current_user.id,
        role="assistant",
        content=structured.summary,
        structured_payload=structured.model_dump(),
        is_demo=use_demo,
    )
    conv.updated_at = datetime.now(timezone.utc)
    db.add(assistant_msg)
    db.commit()
    db.refresh(assistant_msg)

    return StreamingResponse(
        stream_assistant_events(structured, conv.id, assistant_msg.id),
        media_type="text/event-stream",
        headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"},
    )


@router.get("/conversations")
def list_conversations(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    convs = db.scalars(
        select(AssistantConversation)
        .where(AssistantConversation.user_id == current_user.id)
        .order_by(AssistantConversation.updated_at.desc())
        .limit(30)
    ).all()
    return {
        "conversations": [
            {
                "id": c.id,
                "title": c.title,
                "location_label": c.location_label,
                "created_at": iso_utc(c.created_at),
                "updated_at": iso_utc(c.updated_at),
            }
            for c in convs
        ]
    }


@router.get("/conversations/{conversation_id}")
def get_conversation_detail(
    conversation_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    conv = db.get(AssistantConversation, conversation_id)
    if not conv or conv.user_id != current_user.id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Conversation not found.")
    return {
        "conversation": {
            "id": conv.id,
            "title": conv.title,
            "location_label": conv.location_label,
            "created_at": iso_utc(conv.created_at),
        },
        "messages": [
            {
                "id": m.id,
                "role": m.role,
                "content": m.content,
                "structured_payload": m.structured_payload,
                "is_demo": m.is_demo,
                "created_at": iso_utc(m.created_at),
            }
            for m in conv.messages
        ],
    }


@router.delete("/conversations/{conversation_id}")
def delete_conversation(
    conversation_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    conv = db.get(AssistantConversation, conversation_id)
    if not conv or conv.user_id != current_user.id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Conversation not found.")
    db.delete(conv)
    db.commit()
    return {"deleted": True}
