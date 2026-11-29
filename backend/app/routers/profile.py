from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.database import get_db
from app.deps import get_current_user
from app.models import HouseholdProfile, SavedLocation, User, UserExtendedPreference, UserPreference
from app.schemas import ProfileUpdateRequest, SavedLocationCreate, UserPublic
from app.security import sanitize_plain_text

router = APIRouter(prefix="/api", tags=["profile"])


def _serialize_profile(db: Session, user: User) -> dict:
    hp = db.scalar(select(HouseholdProfile).where(HouseholdProfile.user_id == user.id))
    pref = db.scalar(select(UserPreference).where(UserPreference.user_id == user.id))
    ext = db.scalar(select(UserExtendedPreference).where(UserExtendedPreference.user_id == user.id))
    locs = db.scalars(
        select(SavedLocation).where(SavedLocation.user_id == user.id).order_by(SavedLocation.is_default.desc(), SavedLocation.created_at.asc())
    ).all()

    return {
        "user": UserPublic.model_validate(user).model_dump(),
        "household": {
            "household_size": hp.household_size if hp else 1,
            "has_children": hp.has_children if hp else False,
            "has_older_adults": hp.has_older_adults if hp else False,
            "sensitivity_level": hp.sensitivity_level if hp else "standard",
            "work_schedule": hp.work_schedule if hp else "standard_day",
            "school_schedule": hp.school_schedule if hp else "none",
            "commute_modes": hp.commute_modes if hp else ["public_transit", "walking"],
            "filtration_available": hp.filtration_available if hp else False,
            "filtration_details": hp.filtration_details if hp else None,
            "budget_tier": hp.budget_tier if hp else "affordable",
            "preferred_activities": hp.preferred_activities if hp else ["walking", "commuting"],
            "ai_memory_consent": hp.ai_memory_consent if hp else False,
            "onboarding_completed": hp.onboarding_completed if hp else False,
        },
        "preferences": {
            "theme": pref.theme if pref else "light",
            "language": pref.language if pref else "en",
            "aqi_standard": pref.aqi_standard if pref else "cpcb_india",
            "demo_mode_enabled": pref.demo_mode_enabled if pref else False,
            "data_retention_days": pref.data_retention_days if pref else 365,
            "location_consent": pref.location_consent if pref else False,
        },
        "extended_preferences": {
            "background_mode": ext.background_mode if ext else "still",
            "reduce_motion": ext.reduce_motion if ext else False,
            "high_contrast": ext.high_contrast if ext else False,
            "large_text": ext.large_text if ext else False,
            "email_digest_enabled": ext.email_digest_enabled if ext else False,
            "push_enabled": ext.push_enabled if ext else False,
            "pinned_windows": ext.pinned_windows_json if ext else [],
        },
        "saved_locations": [
            {
                "id": l.id,
                "name": l.name,
                "city": l.city,
                "neighborhood": l.neighborhood,
                "state_region": l.state_region,
                "country_code": l.country_code,
                "latitude": l.latitude,
                "longitude": l.longitude,
                "timezone": l.timezone,
                "is_default": l.is_default,
            }
            for l in locs
        ],
    }


@router.get("/profile")
def get_profile(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return _serialize_profile(db, current_user)


@router.put("/profile")
def update_profile(
    payload: ProfileUpdateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if payload.full_name is not None:
        current_user.full_name = sanitize_plain_text(payload.full_name, max_length=120)

    if payload.household is not None:
        hp = db.scalar(select(HouseholdProfile).where(HouseholdProfile.user_id == current_user.id))
        if not hp:
            hp = HouseholdProfile(user_id=current_user.id)
            db.add(hp)
        data = payload.household.model_dump()
        if data.get("filtration_details"):
            data["filtration_details"] = sanitize_plain_text(data["filtration_details"], max_length=240)
        for k, v in data.items():
            setattr(hp, k, v)

    if payload.preferences is not None:
        pref = db.scalar(select(UserPreference).where(UserPreference.user_id == current_user.id))
        if not pref:
            pref = UserPreference(user_id=current_user.id)
            db.add(pref)
        for k, v in payload.preferences.model_dump().items():
            setattr(pref, k, v)

    if payload.extended_preferences is not None:
        ext = db.scalar(select(UserExtendedPreference).where(UserExtendedPreference.user_id == current_user.id))
        if not ext:
            ext = UserExtendedPreference(user_id=current_user.id)
            db.add(ext)
        ext_data = payload.extended_preferences.model_dump()
        ext.pinned_windows_json = ext_data.pop("pinned_windows", [])
        for k, v in ext_data.items():
            setattr(ext, k, v)

    db.commit()
    db.refresh(current_user)
    return _serialize_profile(db, current_user)


@router.get("/locations")
def list_saved_locations(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    locs = db.scalars(
        select(SavedLocation).where(SavedLocation.user_id == current_user.id).order_by(SavedLocation.is_default.desc(), SavedLocation.created_at.asc())
    ).all()
    return {
        "locations": [
            {
                "id": l.id,
                "name": l.name,
                "city": l.city,
                "neighborhood": l.neighborhood,
                "state_region": l.state_region,
                "country_code": l.country_code,
                "latitude": l.latitude,
                "longitude": l.longitude,
                "timezone": l.timezone,
                "is_default": l.is_default,
            }
            for l in locs
        ]
    }


@router.post("/locations", status_code=status.HTTP_201_CREATED)
def add_saved_location(
    payload: SavedLocationCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if payload.is_default:
        existing = db.scalars(select(SavedLocation).where(SavedLocation.user_id == current_user.id)).all()
        for item in existing:
            item.is_default = False

    loc = SavedLocation(
        user_id=current_user.id,
        name=sanitize_plain_text(payload.name, 160),
        city=sanitize_plain_text(payload.city, 120),
        neighborhood=sanitize_plain_text(payload.neighborhood, 120) if payload.neighborhood else None,
        state_region=sanitize_plain_text(payload.state_region, 120) if payload.state_region else None,
        country_code=payload.country_code.upper()[:8],
        latitude=payload.latitude,
        longitude=payload.longitude,
        timezone=sanitize_plain_text(payload.timezone, 64),
        is_default=payload.is_default,
    )
    db.add(loc)
    db.commit()
    db.refresh(loc)
    return {"location": {
        "id": loc.id,
        "name": loc.name,
        "city": loc.city,
        "neighborhood": loc.neighborhood,
        "state_region": loc.state_region,
        "country_code": loc.country_code,
        "latitude": loc.latitude,
        "longitude": loc.longitude,
        "timezone": loc.timezone,
        "is_default": loc.is_default,
    }}


@router.put("/locations/{location_id}/default")
def set_default_location(
    location_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    target = db.get(SavedLocation, location_id)
    if not target or target.user_id != current_user.id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Saved location not found.")

    all_locs = db.scalars(select(SavedLocation).where(SavedLocation.user_id == current_user.id)).all()
    for l in all_locs:
        l.is_default = (l.id == location_id)
    db.commit()
    return {"default_location_id": location_id}


@router.delete("/locations/{location_id}")
def delete_saved_location(
    location_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    target = db.get(SavedLocation, location_id)
    if not target or target.user_id != current_user.id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Saved location not found.")
    db.delete(target)
    db.commit()
    return {"deleted": True}
