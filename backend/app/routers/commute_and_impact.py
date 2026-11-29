from __future__ import annotations

import csv
import io
from datetime import datetime, timedelta, timezone
from typing import Optional

from fastapi import APIRouter, Depends, Response
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.database import get_db
from app.deps import get_current_user, get_optional_user
from app.models import CommuteRecord, ImpactRecord, User, UserPreference
from app.providers.aggregator import get_environmental_bundle
from app.schemas import CommuteCompareRequest, ImpactCalculateRequest
from app.security import sanitize_plain_text
from app.services.emissions import DEFAULT_EMISSION_FACTORS, compute_commute_comparison
from app.time_utils import iso_utc

router = APIRouter(prefix="/api", tags=["commute-and-impact"])


@router.post("/commute/compare")
async def compare_commute_options(
    payload: CommuteCompareRequest,
    user: Optional[User] = Depends(get_optional_user),
    db: Session = Depends(get_db),
):
    aqi_std = "cpcb_india"
    demo_pref = False
    sensitivity = "standard"
    if user:
        pref = db.scalar(select(UserPreference).where(UserPreference.user_id == user.id))
        if pref:
            aqi_std = pref.aqi_standard
            demo_pref = pref.demo_mode_enabled
        if user.household_profile:
            sensitivity = user.household_profile.sensitivity_level

    use_demo = payload.demo_mode or demo_pref
    pm25 = None
    aqi_val = None
    is_stale = False

    if payload.latitude is not None and payload.longitude is not None:
        bundle = await get_environmental_bundle(
            payload.latitude, payload.longitude, payload.origin_label, demo_mode=use_demo
        )
        if bundle.get("available") and bundle.get("current"):
            cur = bundle["current"]
            pm25 = (cur.get("pollutants", {}).get("pm25") or {}).get("value")
            idx_key = "cpcb_indicative" if aqi_std == "cpcb_india" else "us_epa"
            aqi_val = cur.get("indices", {}).get(idx_key, {}).get("aqi")
            is_stale = bool((cur.get("freshness") or {}).get("is_stale"))

    comparison = compute_commute_comparison(
        distance_km=payload.distance_km,
        baseline_mode=payload.baseline_mode,
        pm25_ugm3=pm25,
        aqi_value=aqi_val,
        aqi_standard=aqi_std,
        sensitivity_level=sensitivity,
        is_stale=is_stale,
    )

    saved_record_id = None
    if payload.save_record and user and payload.selected_mode:
        chosen = next((o for o in comparison["options"] if o["mode_key"] == payload.selected_mode), None)
        if chosen:
            rec = CommuteRecord(
                user_id=user.id,
                origin_label=sanitize_plain_text(payload.origin_label, 160),
                destination_label=sanitize_plain_text(payload.destination_label, 160),
                distance_km=payload.distance_km,
                baseline_mode=payload.baseline_mode,
                selected_mode=chosen["mode_key"],
                baseline_kg_co2e=comparison["baseline_kg_co2e"],
                selected_kg_co2e=chosen["estimated_kg_co2e"],
                avoided_kg_co2e=chosen["avoided_vs_baseline_kg_co2e"],
                outdoor_aqi_at_trip=aqi_val,
                aqi_standard=aqi_std,
                emission_factor_source=chosen["emission_factor_source"],
                uncertainty_note=comparison["uncertainty_note"],
            )
            db.add(rec)
            db.add(
                ImpactRecord(
                    user_id=user.id,
                    concept_domain="environmental_impact",
                    action_type="sustainable_commute",
                    description=f"{chosen['label']} ({payload.origin_label} to {payload.destination_label}, {payload.distance_km:.1f} km)",
                    distance_km=payload.distance_km,
                    original_assumption=DEFAULT_EMISSION_FACTORS[payload.baseline_mode].label,
                    selected_alternative=chosen["label"],
                    co2e_avoided_kg=chosen["avoided_vs_baseline_kg_co2e"],
                    emission_factor_source=chosen["emission_factor_source"],
                    calculation_method=(
                        f"({DEFAULT_EMISSION_FACTORS[payload.baseline_mode].kg_co2e_per_pkm} - {chosen['emission_factor_kg_per_pkm']}) "
                        f"kg CO2e/pkm * {payload.distance_km:.2f} km"
                    ),
                    uncertainty_note=comparison["uncertainty_note"],
                    is_demo=use_demo,
                )
            )
            db.commit()
            db.refresh(rec)
            saved_record_id = rec.id

    comparison["saved_record_id"] = saved_record_id
    return comparison


@router.get("/commute/history")
def get_commute_history(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    rows = db.scalars(
        select(CommuteRecord)
        .where(CommuteRecord.user_id == current_user.id)
        .order_by(CommuteRecord.recorded_at.desc())
        .limit(30)
    ).all()
    return {
        "records": [
            {
                "id": r.id,
                "origin_label": r.origin_label,
                "destination_label": r.destination_label,
                "distance_km": r.distance_km,
                "baseline_mode": r.baseline_mode,
                "selected_mode": r.selected_mode,
                "baseline_kg_co2e": r.baseline_kg_co2e,
                "selected_kg_co2e": r.selected_kg_co2e,
                "avoided_kg_co2e": r.avoided_kg_co2e,
                "outdoor_aqi_at_trip": r.outdoor_aqi_at_trip,
                "emission_factor_source": r.emission_factor_source,
                "recorded_at": iso_utc(r.recorded_at),
            }
            for r in rows
        ]
    }


@router.post("/impact/calculate")
def log_impact_action(
    payload: ImpactCalculateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    co2e_avoided = 0.0
    factor_source = "User-recorded household action"
    method = "Recorded household sustainability or exposure-management action."
    uncertainty = (
        "Estimates reflect modeled emission-factor comparisons when transport distance and baseline mode are supplied. "
        "Personal actions do not directly quantify city-wide AQI reduction."
    )
    orig_label = payload.original_mode
    sel_label = payload.selected_mode

    if payload.concept_domain == "environmental_impact" and payload.distance_km and payload.selected_mode:
        base_f = DEFAULT_EMISSION_FACTORS.get(payload.original_mode or "private_car", DEFAULT_EMISSION_FACTORS["private_car"])
        sel_f = DEFAULT_EMISSION_FACTORS.get(payload.selected_mode)
        if sel_f:
            co2e_avoided = round(max(0.0, (base_f.kg_co2e_per_pkm - sel_f.kg_co2e_per_pkm) * payload.distance_km), 3)
            factor_source = sel_f.source_name
            orig_label = base_f.label
            sel_label = sel_f.label
            method = f"({base_f.kg_co2e_per_pkm} - {sel_f.kg_co2e_per_pkm}) kg CO2e/pkm * {payload.distance_km:.2f} km"
            uncertainty = sel_f.methodology_notes

    rec = ImpactRecord(
        user_id=current_user.id,
        concept_domain=payload.concept_domain,
        action_type=sanitize_plain_text(payload.action_type, 64),
        description=sanitize_plain_text(payload.description, 240),
        distance_km=payload.distance_km,
        original_assumption=orig_label,
        selected_alternative=sel_label,
        co2e_avoided_kg=co2e_avoided,
        emission_factor_source=factor_source,
        calculation_method=method,
        uncertainty_note=uncertainty,
        is_demo=payload.is_demo,
    )
    db.add(rec)
    db.commit()
    db.refresh(rec)
    return {
        "record": {
            "id": rec.id,
            "concept_domain": rec.concept_domain,
            "action_type": rec.action_type,
            "description": rec.description,
            "co2e_avoided_kg": rec.co2e_avoided_kg,
            "calculation_method": rec.calculation_method,
            "emission_factor_source": rec.emission_factor_source,
            "uncertainty_note": rec.uncertainty_note,
            "is_demo": rec.is_demo,
            "recorded_at": iso_utc(rec.recorded_at),
        }
    }


@router.get("/impact/summary")
def get_impact_summary(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    records = db.scalars(
        select(ImpactRecord).where(ImpactRecord.user_id == current_user.id).order_by(ImpactRecord.recorded_at.desc())
    ).all()

    now = datetime.now(timezone.utc)
    week_ago = now - timedelta(days=7)
    month_ago = now - timedelta(days=30)

    def _aware(dt: datetime) -> datetime:
        return dt.astimezone(timezone.utc) if dt.tzinfo else dt.replace(tzinfo=timezone.utc)

    env_records = [r for r in records if r.concept_domain == "environmental_impact"]
    exp_records = [r for r in records if r.concept_domain == "exposure_management"]

    total_co2 = round(sum(r.co2e_avoided_kg for r in env_records), 3)
    weekly_co2 = round(sum(r.co2e_avoided_kg for r in env_records if _aware(r.recorded_at) >= week_ago), 3)
    monthly_co2 = round(sum(r.co2e_avoided_kg for r in env_records if _aware(r.recorded_at) >= month_ago), 3)

    # Group daily series for chart visualization
    by_day: dict[str, dict] = {}
    for r in records[:90]:
        day_str = _aware(r.recorded_at).strftime("%Y-%m-%d")
        bucket = by_day.setdefault(day_str, {"date": day_str, "co2e_avoided_kg": 0.0, "exposure_actions": 0, "sustainable_trips": 0})
        if r.concept_domain == "environmental_impact":
            bucket["co2e_avoided_kg"] = round(bucket["co2e_avoided_kg"] + r.co2e_avoided_kg, 3)
            bucket["sustainable_trips"] += 1
        else:
            bucket["exposure_actions"] += 1

    daily_series = sorted(by_day.values(), key=lambda x: x["date"])

    return {
        "environmental_impact": {
            "total_co2e_avoided_kg": total_co2,
            "weekly_co2e_avoided_kg": weekly_co2,
            "monthly_co2e_avoided_kg": monthly_co2,
            "total_sustainable_trips": len(env_records),
        },
        "exposure_management": {
            "total_completed_actions": len(exp_records),
            "weekly_completed_actions": len([r for r in exp_records if _aware(r.recorded_at) >= week_ago]),
        },
        "concept_boundaries": {
            "environmental_impact": "Estimated kg CO2e avoided relative to your selected baseline transport mode (DESNZ/DEFRA 2024 factors).",
            "exposure_management": "Completed indoor filtration and outdoor timing actions taken to reduce personal pollutant inhalation.",
            "ambient_air_quality": "Measured or modeled outdoor air quality comes strictly from external providers and is not claimed to change from individual trips.",
        },
        "daily_series": daily_series,
        "records": [
            {
                "id": r.id,
                "concept_domain": r.concept_domain,
                "action_type": r.action_type,
                "description": r.description,
                "distance_km": r.distance_km,
                "original_assumption": r.original_assumption,
                "selected_alternative": r.selected_alternative,
                "co2e_avoided_kg": r.co2e_avoided_kg,
                "emission_factor_source": r.emission_factor_source,
                "calculation_method": r.calculation_method,
                "uncertainty_note": r.uncertainty_note,
                "is_demo": r.is_demo,
                "recorded_at": iso_utc(r.recorded_at),
            }
            for r in records[:50]
        ],
    }


@router.get("/impact/export")
def export_impact_csv(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    records = db.scalars(
        select(ImpactRecord).where(ImpactRecord.user_id == current_user.id).order_by(ImpactRecord.recorded_at.desc())
    ).all()

    buf = io.StringIO()
    writer = csv.writer(buf)
    writer.writerow([
        "recorded_at_utc",
        "concept_domain",
        "action_type",
        "description",
        "distance_km",
        "original_assumption",
        "selected_alternative",
        "co2e_avoided_kg",
        "emission_factor_source",
        "calculation_method",
        "is_demo",
    ])
    for r in records:
        writer.writerow([
            iso_utc(r.recorded_at),
            r.concept_domain,
            r.action_type,
            r.description,
            r.distance_km if r.distance_km is not None else "",
            r.original_assumption or "",
            r.selected_alternative or "",
            r.co2e_avoided_kg,
            r.emission_factor_source or "",
            r.calculation_method,
            r.is_demo,
        ])

    return Response(
        content=buf.getvalue(),
        media_type="text/csv",
        headers={"Content-Disposition": 'attachment; filename="clearair-impact-report.csv"'},
    )


@router.get("/export/records")
def export_all_user_records(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    """Export all user-owned completed actions, indoor checklist steps, commutes, and impact entries as CSV."""
    from app.models import IndoorChecklist, RecommendationAction

    impacts = db.scalars(
        select(ImpactRecord).where(ImpactRecord.user_id == current_user.id).order_by(ImpactRecord.recorded_at.desc())
    ).all()
    commutes = db.scalars(
        select(CommuteRecord).where(CommuteRecord.user_id == current_user.id).order_by(CommuteRecord.recorded_at.desc())
    ).all()
    actions = db.scalars(
        select(RecommendationAction).where(RecommendationAction.user_id == current_user.id).order_by(RecommendationAction.created_at.desc())
    ).all()
    indoor_items = db.scalars(
        select(IndoorChecklist).where(IndoorChecklist.user_id == current_user.id)
    ).all()

    buf = io.StringIO()
    writer = csv.writer(buf)
    writer.writerow(["record_type", "timestamp_utc", "title_or_route", "category_or_mode", "metric_or_status", "notes_or_source", "is_demo"])

    for r in impacts:
        writer.writerow([
            "impact_ledger",
            iso_utc(r.recorded_at),
            r.description,
            r.concept_domain,
            f"{r.co2e_avoided_kg} kg CO2e",
            r.calculation_method,
            r.is_demo,
        ])
    for c in commutes:
        writer.writerow([
            "commute_trip",
            iso_utc(c.recorded_at),
            f"{c.origin_label} to {c.destination_label} ({c.distance_km} km)",
            c.selected_mode,
            f"{c.avoided_kg_co2e} kg CO2e avoided",
            c.emission_factor_source,
            False,
        ])
    for a in actions:
        writer.writerow([
            "daily_routine_action",
            iso_utc(a.completed_at or a.created_at),
            a.action_title,
            a.time_block,
            a.status,
            a.evidence_source,
            False,
        ])
    for item in indoor_items:
        writer.writerow([
            "indoor_checklist",
            iso_utc(item.completed_at) or "",
            f"[{item.room_name}] {item.title}",
            item.budget_tier,
            "completed" if item.completed else "pending",
            "Indoor Clean-Air Coach",
            False,
        ])

    return Response(
        content=buf.getvalue(),
        media_type="text/csv",
        headers={"Content-Disposition": 'attachment; filename="clearair-full-records.csv"'},
    )
