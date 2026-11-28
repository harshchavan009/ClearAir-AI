from __future__ import annotations

from datetime import datetime, timezone

from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.database import get_db
from app.deps import get_current_user
from app.models import ImpactRecord, IndoorChecklist, IndoorProfile, IndoorReading, User
from app.schemas import IndoorAssessmentRequest, IndoorChecklistToggleRequest
from app.services.indoor_coach import evaluate_indoor_assessment
from app.time_utils import iso_utc

router = APIRouter(prefix="/api/indoor", tags=["indoor"])


@router.get("/profile")
def get_indoor_profile(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    rooms = db.scalars(select(IndoorProfile).where(IndoorProfile.user_id == current_user.id)).all()
    checklists = db.scalars(select(IndoorChecklist).where(IndoorChecklist.user_id == current_user.id)).all()
    readings = db.scalars(
        select(IndoorReading)
        .where(IndoorReading.user_id == current_user.id)
        .order_by(IndoorReading.recorded_at.desc())
        .limit(20)
    ).all()

    return {
        "rooms": [
            {
                "id": r.id,
                "room_name": r.room_name,
                "area_sqft": r.area_sqft,
                "ceiling_height_ft": r.ceiling_height_ft,
                "has_indoor_sensor": r.has_indoor_sensor,
                "has_hepa_purifier": r.has_hepa_purifier,
                "purifier_cadr_cfm": r.purifier_cadr_cfm,
                "ventilation_type": r.ventilation_type,
                "cooking_fuel": r.cooking_fuel,
                "has_kitchen_exhaust": r.has_kitchen_exhaust,
                "smoke_or_incense_present": r.smoke_or_incense_present,
                "budget_tier": r.budget_tier,
                "updated_at": iso_utc(r.updated_at),
            }
            for r in rooms
        ],
        "checklist": [
            {
                "id": c.id,
                "room_name": c.room_name,
                "item_key": c.item_key,
                "title": c.title,
                "budget_tier": c.budget_tier,
                "completed": c.completed,
                "completed_at": iso_utc(c.completed_at),
            }
            for c in checklists
        ],
        "readings": [
            {
                "id": rd.id,
                "room_name": rd.room_name,
                "pm25_ugm3": rd.pm25_ugm3,
                "co2_ppm": rd.co2_ppm,
                "humidity_pct": rd.humidity_pct,
                "source_kind": rd.source_kind,
                "recorded_at": iso_utc(rd.recorded_at),
            }
            for rd in readings
        ],
    }


@router.post("/assessment")
def save_and_evaluate_indoor_assessment(
    payload: IndoorAssessmentRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    profile = db.scalar(
        select(IndoorProfile).where(
            IndoorProfile.user_id == current_user.id,
            IndoorProfile.room_name == payload.room_name,
        )
    )
    if not profile:
        profile = IndoorProfile(user_id=current_user.id, room_name=payload.room_name, area_sqft=payload.area_sqft)
        db.add(profile)

    profile.area_sqft = payload.area_sqft
    profile.ceiling_height_ft = payload.ceiling_height_ft
    profile.has_indoor_sensor = payload.has_indoor_sensor
    profile.has_hepa_purifier = payload.has_hepa_purifier
    profile.purifier_cadr_cfm = payload.purifier_cadr_cfm
    profile.ventilation_type = payload.ventilation_type
    profile.cooking_fuel = payload.cooking_fuel
    profile.has_kitchen_exhaust = payload.has_kitchen_exhaust
    profile.smoke_or_incense_present = payload.smoke_or_incense_present
    profile.budget_tier = payload.budget_tier

    if (
        payload.measured_pm25_ugm3 is not None
        or payload.measured_co2_ppm is not None
        or payload.measured_humidity_pct is not None
    ):
        db.add(
            IndoorReading(
                user_id=current_user.id,
                room_name=payload.room_name,
                pm25_ugm3=payload.measured_pm25_ugm3,
                co2_ppm=payload.measured_co2_ppm,
                humidity_pct=payload.measured_humidity_pct,
                source_kind="demo_fixture" if payload.demo_mode else "user_entered",
            )
        )

    evaluation = evaluate_indoor_assessment(
        room_name=payload.room_name,
        area_sqft=payload.area_sqft,
        ceiling_height_ft=payload.ceiling_height_ft,
        has_indoor_sensor=payload.has_indoor_sensor,
        has_hepa_purifier=payload.has_hepa_purifier,
        purifier_cadr_cfm=payload.purifier_cadr_cfm,
        ventilation_type=payload.ventilation_type,
        cooking_fuel=payload.cooking_fuel,
        has_kitchen_exhaust=payload.has_kitchen_exhaust,
        smoke_or_incense_present=payload.smoke_or_incense_present,
        budget_tier=payload.budget_tier,
        measured_pm25_ugm3=payload.measured_pm25_ugm3,
        measured_co2_ppm=payload.measured_co2_ppm,
        measured_humidity_pct=payload.measured_humidity_pct,
        outdoor_pm25_ugm3=payload.outdoor_pm25_ugm3,
    )

    for rec in evaluation["recommendations"]:
        existing_item = db.scalar(
            select(IndoorChecklist).where(
                IndoorChecklist.user_id == current_user.id,
                IndoorChecklist.room_name == payload.room_name,
                IndoorChecklist.item_key == rec["item_key"],
            )
        )
        if not existing_item:
            db.add(
                IndoorChecklist(
                    user_id=current_user.id,
                    room_name=payload.room_name,
                    item_key=rec["item_key"],
                    title=rec["title"],
                    budget_tier=rec["tier"],
                    completed=False,
                )
            )

    db.commit()
    return evaluation


@router.post("/checklist")
def toggle_checklist_item(
    payload: IndoorChecklistToggleRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    item = db.scalar(
        select(IndoorChecklist).where(
            IndoorChecklist.user_id == current_user.id,
            IndoorChecklist.room_name == payload.room_name,
            IndoorChecklist.item_key == payload.item_key,
        )
    )
    if not item:
        item = IndoorChecklist(
            user_id=current_user.id,
            room_name=payload.room_name,
            item_key=payload.item_key,
            title=payload.title,
            budget_tier=payload.budget_tier,
            completed=payload.completed,
            completed_at=datetime.now(timezone.utc) if payload.completed else None,
        )
        db.add(item)
    else:
        was_completed = item.completed
        item.completed = payload.completed
        item.completed_at = datetime.now(timezone.utc) if payload.completed else None
        if payload.completed and not was_completed:
            db.add(
                ImpactRecord(
                    user_id=current_user.id,
                    concept_domain="exposure_management",
                    action_type="indoor_air_improvement",
                    description=f"[{payload.room_name}] {item.title}",
                    co2e_avoided_kg=0.0,
                    calculation_method="Completed household indoor clean-air checklist improvement.",
                    uncertainty_note="Indoor improvements manage personal exposure indoors; tracked separately from greenhouse gas emissions avoided.",
                    is_demo=False,
                )
            )

    db.commit()
    db.refresh(item)
    return {
        "item": {
            "id": item.id,
            "room_name": item.room_name,
            "item_key": item.item_key,
            "title": item.title,
            "budget_tier": item.budget_tier,
            "completed": item.completed,
            "completed_at": iso_utc(item.completed_at),
        }
    }
