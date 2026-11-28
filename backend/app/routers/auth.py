from __future__ import annotations

import secrets
from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends, HTTPException, Request, Response, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.config import get_settings
from app.database import get_db
from app.deps import get_current_user, get_optional_user
from app.models import (
    HouseholdProfile,
    NotificationPreference,
    SavedLocation,
    User,
    UserPreference,
)
from app.schemas import (
    LoginRequest,
    PasswordResetConfirm,
    PasswordResetRequest,
    RegisterRequest,
    UserPublic,
    VerifyEmailRequest,
)
from app.security import (
    clear_auth_cookie,
    create_access_token,
    hash_password,
    hash_token,
    limiter,
    sanitize_plain_text,
    set_auth_cookie,
    verify_password,
)

router = APIRouter(prefix="/api/auth", tags=["auth"])


def _provision_user_defaults(db: Session, user: User, demo_mode: bool = False) -> None:
    db.add(HouseholdProfile(user_id=user.id, onboarding_completed=False))
    db.add(UserPreference(user_id=user.id, demo_mode_enabled=demo_mode))
    db.add(NotificationPreference(user_id=user.id))
    db.add(
        SavedLocation(
            user_id=user.id,
            name="New Delhi, Delhi, India",
            city="New Delhi",
            state_region="Delhi",
            country_code="IN",
            latitude=28.6139,
            longitude=77.2090,
            timezone="Asia/Kolkata",
            is_default=True,
        )
    )


@router.post("/register", status_code=status.HTTP_201_CREATED)
@limiter.limit("15/minute")
def register(request: Request, payload: RegisterRequest, response: Response, db: Session = Depends(get_db)):
    email = payload.email.strip().lower()
    existing = db.scalar(select(User).where(User.email == email))
    if existing:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="An account with this email already exists.")

    raw_verify_token = secrets.token_urlsafe(32)
    user = User(
        email=email,
        password_hash=hash_password(payload.password),
        full_name=sanitize_plain_text(payload.full_name, max_length=120),
        role="user",
        email_verified=False,
        verification_token_hash=hash_token(raw_verify_token),
        is_demo_account=False,
    )
    db.add(user)
    db.flush()
    _provision_user_defaults(db, user, demo_mode=False)
    db.commit()
    db.refresh(user)

    token = create_access_token(user.id, user.email, user.role)
    set_auth_cookie(response, token)

    settings = get_settings()
    result = {
        "user": UserPublic.model_validate(user).model_dump(),
        "access_token": token,
        "verification_required": True,
        "message": "Account created. Please verify your email address using the verification link.",
    }
    if settings.app_env != "production":
        result["dev_verification_token"] = raw_verify_token
    return result


@router.post("/verify-email")
@limiter.limit("20/minute")
def verify_email(request: Request, payload: VerifyEmailRequest, db: Session = Depends(get_db)):
    token_hash = hash_token(payload.token.strip())
    user = db.scalar(select(User).where(User.verification_token_hash == token_hash))
    if not user:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid or expired verification token.")
    user.email_verified = True
    user.verification_token_hash = None
    db.commit()
    return {"verified": True, "email": user.email}


@router.post("/login")
@limiter.limit("20/minute")
def login(request: Request, payload: LoginRequest, response: Response, db: Session = Depends(get_db)):
    email = payload.email.strip().lower()
    user = db.scalar(select(User).where(User.email == email))
    if not user or not verify_password(payload.password, user.password_hash):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid email or password.")

    settings = get_settings()
    if settings.app_env == "production" and not user.email_verified:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Please verify your email address before signing in.",
        )

    token = create_access_token(user.id, user.email, user.role)
    set_auth_cookie(response, token)
    return {
        "user": UserPublic.model_validate(user).model_dump(),
        "access_token": token,
    }


@router.post("/demo-session")
@limiter.limit("20/minute")
def create_demo_session(request: Request, response: Response, db: Session = Depends(get_db)):
    settings = get_settings()
    if not settings.demo_mode_allowed:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Demo mode is disabled in this environment.")

    demo_email = f"demo-{secrets.token_hex(6)}@demo.clearair.local"
    user = User(
        email=demo_email,
        password_hash=hash_password(secrets.token_urlsafe(24)),
        full_name="ClearAir Demo Family",
        role="user",
        email_verified=True,
        is_demo_account=True,
    )
    db.add(user)
    db.flush()
    _provision_user_defaults(db, user, demo_mode=True)
    db.commit()
    db.refresh(user)

    token = create_access_token(user.id, user.email, user.role)
    set_auth_cookie(response, token)
    return {
        "user": UserPublic.model_validate(user).model_dump(),
        "access_token": token,
        "demo_mode": True,
    }


@router.post("/logout")
def logout(response: Response):
    clear_auth_cookie(response)
    return {"logged_out": True}


@router.post("/password-reset/request")
@limiter.limit("10/minute")
def request_password_reset(request: Request, payload: PasswordResetRequest, db: Session = Depends(get_db)):
    email = payload.email.strip().lower()
    user = db.scalar(select(User).where(User.email == email))
    resp = {"message": "If an account exists for that email, reset instructions have been prepared."}
    if user:
        raw_reset = secrets.token_urlsafe(32)
        user.reset_token_hash = hash_token(raw_reset)
        user.reset_token_expires_at = datetime.now(timezone.utc) + timedelta(minutes=30)
        db.commit()
        if get_settings().app_env != "production":
            resp["dev_reset_token"] = raw_reset
    return resp


@router.post("/password-reset/confirm")
@limiter.limit("10/minute")
def confirm_password_reset(request: Request, payload: PasswordResetConfirm, db: Session = Depends(get_db)):
    token_hash = hash_token(payload.token.strip())
    user = db.scalar(select(User).where(User.reset_token_hash == token_hash))
    if not user or not user.reset_token_expires_at:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid or expired reset token.")
    exp = user.reset_token_expires_at
    if exp.tzinfo is None:
        exp = exp.replace(tzinfo=timezone.utc)
    if exp < datetime.now(timezone.utc):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Reset token has expired.")

    user.password_hash = hash_password(payload.new_password)
    user.reset_token_hash = None
    user.reset_token_expires_at = None
    db.commit()
    return {"password_updated": True}


@router.get("/session")
def get_session_status(user: User | None = Depends(get_optional_user)):
    if not user:
        return {"authenticated": False, "user": None}
    return {"authenticated": True, "user": UserPublic.model_validate(user).model_dump()}


@router.get("/me")
def get_me(current_user: User = Depends(get_current_user)):
    return {"user": UserPublic.model_validate(current_user).model_dump()}


@router.delete("/account")
def delete_account(
    response: Response,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Permanently delete user account and cascade-erase all household, indoor, commute, chat, and alert data."""
    db.delete(current_user)
    db.commit()
    clear_auth_cookie(response)
    return {"deleted": True}
