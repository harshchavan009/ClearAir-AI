from __future__ import annotations

from datetime import date, datetime, timezone
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.database import get_db
from app.deps import get_current_user, get_optional_user
from app.models import (
    DailyRecommendation,
    HouseholdProfile,
    ImpactRecord,
    RecommendationAction,
    SavedRecommendation,
    SustainableActionState,
    User,
    UserPreference,
)
from app.providers.aggregator import get_environmental_bundle
from app.schemas import (
    ExposureAdvisorRequest,
    GenerateDailyPlanRequest,
    RecommendationActionUpdate,
    SaveRecommendationRequest,
    SustainableActionStateRequest,
    SustainablePlanRequest,
)
from app.security import sanitize_plain_text
from app.services.recommendations import (
    evaluate_exposure_advice,
    generate_daily_routine_plan,
    generate_sustainable_recommendations,
)
from app.time_utils import iso_utc

router = APIRouter(prefix="/api/recommendations", tags=["recommendations"])


def _household_dict(db: Session, user_id: str) -> tuple[dict, str, bool]:
    hp = db.scalar(select(HouseholdProfile).where(HouseholdProfile.user_id == user_id))
    pref = db.scalar(select(UserPreference).where(UserPreference.user_id == user_id))
    household = {
        "sensitivity_level": hp.sensitivity_level if hp else "standard",
        "has_children": hp.has_children if hp else False,
        "has_older_adults": hp.has_older_adults if hp else False,
        "filtration_available": hp.filtration_available if hp else False,
        "budget_tier": hp.budget_tier if hp else "affordable",
        "commute_modes": hp.commute_modes if hp else ["public_transit"],
    }
    aqi_std = pref.aqi_standard if pref else "cpcb_india"
    demo_pref = pref.demo_mode_enabled if pref else False
    return household, aqi_std, demo_pref


def _infer_action_key(action: RecommendationAction) -> str:
    t = (action.action_title or "").lower()
    if "morning workout indoors" in t:
        return "morning_high"
    if "away from main arterial" in t:
        return "morning_low"
    if "outdoor play indoor-based" in t:
        return "afternoon_high"
    if "cross-ventilation" in t:
        return "afternoon_low"
    if "over open walking/cycling" in t:
        return "evening_high"
    if "side-street active commute" in t:
        return "evening_low"
    if "bedroom hepa purifier continuously" in t:
        return "night_hepa"
    return "night_no_hepa"


def _infer_cost_key(cost: str) -> str:
    c = (cost or "").lower()
    if "respirator" in c:
        return "free_or_n95"
    if "electricity for hepa" in c:
        return "hepa_electricity"
    if "routine electricity" in c:
        return "routine_hepa_power"
    if "standard transit" in c:
        return "standard_transit"
    if "low transit" in c:
        return "free_or_transit"
    if "weatherstripping" in c:
        return "low_weatherstrip"
    return "free"


def _infer_plan_risk_key(summary: str) -> str:
    s = (summary or "").lower()
    if "shift strenuous exercise indoors" in s:
        return "severe_or_very_poor"
    if "limit prolonged outdoor" in s:
        return "poor_or_moderate_elevated"
    if "conditions are moderate" in s:
        return "moderate"
    return "low"


def _extract_pm25_from_summary(summary: str) -> str:
    import re
    m = re.search(r"PM2\.5\s+([\d.]+)", summary or "")
    return m.group(1) if m else "--"


def _serialize_plan(plan: DailyRecommendation) -> dict:
    risk_key = _infer_plan_risk_key(plan.summary)
    pm25_str = _extract_pm25_from_summary(plan.summary)
    return {
        "id": plan.id,
        "location_label": plan.location_label,
        "plan_date": str(plan.plan_date),
        "aqi_standard": plan.aqi_standard,
        "aqi_value": plan.aqi_value,
        "aqi_category": plan.aqi_category,
        "data_kind": plan.data_kind,
        "source_label": plan.source_label,
        "pm25_ugm3": float(pm25_str) if pm25_str != "--" else None,
        "observed_at": iso_utc(plan.observed_at),
        "summary": plan.summary,
        "summary_key": f"serverKeys.planSummary.{risk_key}",
        "summary_i18n": {
            "key": f"serverKeys.planSummary.{risk_key}",
            "params": {
                "source": plan.source_label,
                "aqiCategory": plan.aqi_category or "Unknown",
                "pm25": pm25_str,
            },
        },
        "created_at": iso_utc(plan.created_at),
        "actions": [
            {
                "id": a.id,
                "action_key": _infer_action_key(a),
                "cost_key": _infer_cost_key(a.estimated_cost),
                "time_block": a.time_block,
                "action_title": a.action_title,
                "why_it_matters": a.why_it_matters,
                "suggested_time": a.suggested_time,
                "expected_benefit": a.expected_benefit,
                "alternative_action": a.alternative_action,
                "estimated_cost": a.estimated_cost,
                "difficulty": a.difficulty,
                "evidence_source": a.evidence_source,
                "status": a.status,
                "completed_at": iso_utc(a.completed_at),
            }
            for a in plan.actions
        ],
    }


@router.post("/generate")
async def generate_daily_plan(
    payload: GenerateDailyPlanRequest,
    current_user: Optional[User] = Depends(get_optional_user),
    db: Session = Depends(get_db),
):
    if current_user:
        household, aqi_std, demo_pref = _household_dict(db, current_user.id)
    else:
        household = {
            "sensitivity_level": "standard",
            "has_children": False,
            "has_older_adults": False,
            "filtration_available": False,
            "budget_tier": "affordable",
            "commute_modes": ["public_transit"],
        }
        aqi_std = "cpcb_india"
        demo_pref = False
    use_demo = payload.demo_mode or demo_pref

    bundle = await get_environmental_bundle(
        payload.latitude, payload.longitude, payload.location_label, demo_mode=use_demo
    )
    if not bundle.get("available") or not bundle.get("current"):
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Environmental data unavailable for plan generation. Retry later.",
        )

    plan_data = generate_daily_routine_plan(
        bundle["current"], bundle.get("forecast", []), household, aqi_standard=aqi_std
    )
    observed_dt = datetime.fromisoformat(plan_data["observed_at"])

    if not current_user:
        # Guest sessions get the full live calculation without polluting database tables.
        pm25_cur = (bundle["current"].get("pollutants") or {}).get("pm25", {}).get("value")
        risk_key = _infer_plan_risk_key(plan_data["summary"])
        return {
            "plan": {
                "id": f"guest-plan-{int(datetime.now(timezone.utc).timestamp())}",
                "location_label": plan_data["location_label"],
                "plan_date": str(date.today()),
                "aqi_standard": aqi_std,
                "aqi_value": plan_data["aqi_value"],
                "aqi_category": plan_data["aqi_category"],
                "data_kind": plan_data["data_kind"],
                "source_label": plan_data["source_label"],
                "pm25_ugm3": pm25_cur,
                "observed_at": iso_utc(observed_dt),
                "summary": plan_data["summary"].replace("modeled_forecast", "model estimate"),
                "summary_key": f"serverKeys.planSummary.{risk_key}",
                "summary_i18n": {
                    "key": f"serverKeys.planSummary.{risk_key}",
                    "params": {
                        "source": plan_data["source_label"],
                        "aqiCategory": plan_data["aqi_category"],
                        "pm25": str(pm25_cur if pm25_cur is not None else "--"),
                    },
                },
                "created_at": iso_utc(datetime.now(timezone.utc)),
                "actions": [
                    {
                        "id": f"guest-act-{idx}",
                        "action_key": _infer_action_key(
                            type("_A", (), {"action_title": act["action_title"]})()  # noqa
                        ),
                        "cost_key": _infer_cost_key(act["estimated_cost"]),
                        "time_block": act["time_block"],
                        "action_title": act["action_title"],
                        "why_it_matters": act["why_it_matters"],
                        "suggested_time": act["suggested_time"],
                        "expected_benefit": act["expected_benefit"],
                        "alternative_action": act["alternative_action"],
                        "estimated_cost": act["estimated_cost"],
                        "difficulty": act["difficulty"],
                        "evidence_source": act["evidence_source"],
                        "status": "pending",
                        "completed_at": None,
                    }
                    for idx, act in enumerate(plan_data["actions"])
                ],
            },
            "is_demo": use_demo,
            "is_guest_preview": True,
        }

    daily_rec = DailyRecommendation(
        user_id=current_user.id,
        location_label=plan_data["location_label"],
        plan_date=date.today(),
        aqi_standard=aqi_std,
        aqi_value=plan_data["aqi_value"],
        aqi_category=plan_data["aqi_category"],
        data_kind=plan_data["data_kind"],
        source_label=plan_data["source_label"],
        observed_at=observed_dt,
        summary=plan_data["summary"],
    )
    db.add(daily_rec)
    db.flush()

    for act in plan_data["actions"]:
        db.add(
            RecommendationAction(
                daily_recommendation_id=daily_rec.id,
                user_id=current_user.id,
                time_block=act["time_block"],
                action_title=act["action_title"],
                why_it_matters=act["why_it_matters"],
                suggested_time=act["suggested_time"],
                expected_benefit=act["expected_benefit"],
                alternative_action=act["alternative_action"],
                estimated_cost=act["estimated_cost"],
                difficulty=act["difficulty"],
                evidence_source=act["evidence_source"],
                status="pending",
            )
        )

    db.commit()
    db.refresh(daily_rec)
    return {"plan": _serialize_plan(daily_rec), "is_demo": use_demo}


@router.get("/daily")
def get_daily_plans(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    stmt = (
        select(DailyRecommendation)
        .where(DailyRecommendation.user_id == current_user.id)
        .order_by(DailyRecommendation.created_at.desc())
        .limit(10)
    )
    if not current_user.is_demo_account:
        stmt = (
            select(DailyRecommendation)
            .where(
                DailyRecommendation.user_id == current_user.id,
                DailyRecommendation.data_kind != "demo_fixture",
            )
            .order_by(DailyRecommendation.created_at.desc())
            .limit(10)
        )
    plans = db.scalars(stmt).all()
    return {
        "latest": _serialize_plan(plans[0]) if plans else None,
        "history": [_serialize_plan(p) for p in plans],
    }


@router.post("/complete")
def update_action_status(
    payload: RecommendationActionUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    action = db.get(RecommendationAction, payload.action_id)
    if not action or action.user_id != current_user.id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Recommendation action not found.")

    previous_status = action.status
    action.status = payload.status
    action.completed_at = datetime.now(timezone.utc) if payload.status == "completed" else None

    if payload.status == "completed" and previous_status != "completed":
        plan = db.get(DailyRecommendation, action.daily_recommendation_id)
        is_demo = bool(plan and plan.data_kind == "demo_fixture")
        db.add(
            ImpactRecord(
                user_id=current_user.id,
                concept_domain="exposure_management",
                action_type="daily_routine_action",
                description=action.action_title,
                co2e_avoided_kg=0.0,
                calculation_method="Completed personalized daily exposure-management recommendation.",
                uncertainty_note="Exposure management actions reduce personal pollutant dose; they are tracked separately from greenhouse gas savings.",
                is_demo=is_demo,
            )
        )

    db.commit()
    db.refresh(action)
    return {
        "action": {
            "id": action.id,
            "status": action.status,
            "completed_at": iso_utc(action.completed_at),
        }
    }


@router.post("/save", status_code=status.HTTP_201_CREATED)
def save_recommendation(
    payload: SaveRecommendationRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if payload.action_id:
        action = db.get(RecommendationAction, payload.action_id)
        if not action or action.user_id != current_user.id:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Referenced action not found.")
        existing = db.scalar(
            select(SavedRecommendation).where(
                SavedRecommendation.user_id == current_user.id,
                SavedRecommendation.action_id == payload.action_id,
            )
        )
        if existing:
            return {
                "saved_recommendation": {
                    "id": existing.id,
                    "action_id": existing.action_id,
                    "title": existing.title,
                    "category": existing.category,
                    "notes": existing.notes,
                    "evidence_source": existing.evidence_source,
                    "saved_at": iso_utc(existing.saved_at),
                }
            }

    saved = SavedRecommendation(
        user_id=current_user.id,
        action_id=payload.action_id,
        title=sanitize_plain_text(payload.title, 200),
        category=sanitize_plain_text(payload.category, 64),
        notes=sanitize_plain_text(payload.notes, 1000) if payload.notes else None,
        evidence_source=sanitize_plain_text(payload.evidence_source, 200),
    )
    db.add(saved)
    db.commit()
    db.refresh(saved)
    return {
        "saved_recommendation": {
            "id": saved.id,
            "action_id": saved.action_id,
            "title": saved.title,
            "category": saved.category,
            "notes": saved.notes,
            "evidence_source": saved.evidence_source,
            "saved_at": iso_utc(saved.saved_at),
        }
    }


@router.get("/saved")
def list_saved_recommendations(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    items = db.scalars(
        select(SavedRecommendation)
        .where(SavedRecommendation.user_id == current_user.id)
        .order_by(SavedRecommendation.saved_at.desc())
    ).all()
    return {
        "saved": [
            {
                "id": s.id,
                "action_id": s.action_id,
                "title": s.title,
                "category": s.category,
                "notes": s.notes,
                "evidence_source": s.evidence_source,
                "saved_at": iso_utc(s.saved_at),
            }
            for s in items
        ]
    }


@router.delete("/saved/{saved_id}")
def delete_saved_recommendation(
    saved_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    item = db.get(SavedRecommendation, saved_id)
    if not item or item.user_id != current_user.id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Saved recommendation not found.")
    db.delete(item)
    db.commit()
    return {"deleted": True}


@router.post("/exposure-advice")
async def get_exposure_advice(
    payload: ExposureAdvisorRequest,
    user: Optional[User] = Depends(get_optional_user),
    db: Session = Depends(get_db),
):
    aqi_std = "cpcb_india"
    demo_pref = False
    if user:
        _, aqi_std, demo_pref = _household_dict(db, user.id)
    use_demo = payload.demo_mode or demo_pref

    bundle = await get_environmental_bundle(
        payload.latitude, payload.longitude, payload.location_label, demo_mode=use_demo
    )
    if not bundle.get("available") or not bundle.get("current"):
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Live environmental readings unavailable. Retry or enable Demo Mode.",
        )

    return evaluate_exposure_advice(
        bundle["current"],
        activity=payload.activity,
        duration_minutes=payload.duration_minutes,
        sensitivity_level=payload.sensitivity_level,
        aqi_standard=aqi_std,
    )


def _serialize_sustainable_state(row: SustainableActionState) -> dict:
    return {
        "id": row.id,
        "action_key": row.action_key,
        "category": row.category,
        "title": row.title,
        "saved": row.saved,
        "status": row.status,
        "source_or_assumptions": row.source_or_assumptions,
        "location_label": row.location_label,
        "completed_at": iso_utc(row.completed_at),
        "updated_at": iso_utc(row.updated_at),
    }


@router.post("/sustainable")
async def get_sustainable_recommendations(
    payload: SustainablePlanRequest,
    user: Optional[User] = Depends(get_optional_user),
    db: Session = Depends(get_db),
):
    if user:
        household, aqi_std, demo_pref = _household_dict(db, user.id)
        hp = db.scalar(select(HouseholdProfile).where(HouseholdProfile.user_id == user.id))
        household["work_schedule"] = hp.work_schedule if hp else "standard_day"
    else:
        household = {
            "sensitivity_level": "standard",
            "has_children": False,
            "has_older_adults": False,
            "filtration_available": False,
            "budget_tier": "affordable",
            "work_schedule": "standard_day",
            "commute_modes": ["public_transit"],
        }
        aqi_std = "cpcb_india"
        demo_pref = False

    use_demo = payload.demo_mode or demo_pref
    bundle = await get_environmental_bundle(
        payload.latitude, payload.longitude, payload.location_label, demo_mode=use_demo
    )
    forecast = bundle.get("forecast", []) if bundle.get("available") else []

    generated = generate_sustainable_recommendations(
        bundle,
        forecast,
        household=household,
        aqi_standard=aqi_std,
        category_filter=payload.category or "all",
        is_stale_override=payload.is_stale_override,
    )

    saved_states: dict[str, dict] = {}
    history: list[dict] = []
    if user:
        rows = db.scalars(
            select(SustainableActionState)
            .where(SustainableActionState.user_id == user.id)
            .order_by(SustainableActionState.updated_at.desc())
        ).all()
        for r in rows:
            serialized = _serialize_sustainable_state(r)
            saved_states[r.action_key] = serialized
            if r.saved or r.status in ("completed", "dismissed"):
                history.append(serialized)

    return {
        **generated,
        "saved_states": saved_states,
        "history": history,
        "is_authenticated": user is not None,
    }


@router.post("/sustainable/action")
def upsert_sustainable_action_state(
    payload: SustainableActionStateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    existing = db.scalar(
        select(SustainableActionState).where(
            SustainableActionState.user_id == current_user.id,
            SustainableActionState.action_key == payload.action_key,
        )
    )
    previous_status = existing.status if existing else "pending"
    next_status = payload.status if payload.status is not None else previous_status
    next_saved = payload.saved if payload.saved is not None else (existing.saved if existing else True)

    if existing:
        existing.title = sanitize_plain_text(payload.title, 200)
        existing.category = payload.category
        existing.saved = next_saved
        existing.status = next_status
        existing.source_or_assumptions = sanitize_plain_text(payload.source_or_assumptions, 240)
        if payload.location_label:
            existing.location_label = sanitize_plain_text(payload.location_label, 160)
        if next_status == "completed" and previous_status != "completed":
            existing.completed_at = datetime.now(timezone.utc)
        elif next_status != "completed":
            existing.completed_at = None
        row = existing
    else:
        row = SustainableActionState(
            user_id=current_user.id,
            action_key=sanitize_plain_text(payload.action_key, 96),
            category=payload.category,
            title=sanitize_plain_text(payload.title, 200),
            saved=next_saved,
            status=next_status,
            source_or_assumptions=sanitize_plain_text(payload.source_or_assumptions, 240),
            location_label=sanitize_plain_text(payload.location_label, 160) if payload.location_label else None,
            completed_at=datetime.now(timezone.utc) if next_status == "completed" else None,
        )
        db.add(row)

    # Record completion in exposure/impact ledger once per transition (prevents duplicates on repeat calls)
    if next_status == "completed" and previous_status != "completed":
        domain = "environmental_impact" if payload.category in ("transportation", "waste") else "exposure_management"
        db.add(
            ImpactRecord(
                user_id=current_user.id,
                concept_domain=domain,
                action_type=f"sustainable_{payload.action_key}"[:64],
                description=sanitize_plain_text(payload.title, 240),
                co2e_avoided_kg=0.0,
                emission_factor_source=sanitize_plain_text(payload.source_or_assumptions, 200),
                calculation_method=(
                    "Completed sustainable lifestyle action (qualitative benefit tracked without inventing unmeasured CO2e figures)."
                ),
                uncertainty_note="Recorded qualitative sustainability action; no fabricated kg CO2e without trip-level inputs.",
                is_demo=payload.is_demo and bool(current_user.is_demo_account),
            )
        )

    db.commit()
    db.refresh(row)

    history_rows = db.scalars(
        select(SustainableActionState)
        .where(SustainableActionState.user_id == current_user.id)
        .order_by(SustainableActionState.updated_at.desc())
    ).all()
    history = [
        _serialize_sustainable_state(r)
        for r in history_rows
        if r.saved or r.status in ("completed", "dismissed")
    ]
    return {"state": _serialize_sustainable_state(row), "history": history}
