from datetime import datetime, timedelta, timezone
from uuid import UUID
from fastapi import APIRouter, Depends, HTTPException, Request
from fastapi.security import HTTPAuthorizationCredentials
from jose import JWTError
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from ..config import get_settings
from ..database import get_db
from ..middleware.rbac import bearer, get_current_user, get_current_user_for_onboarding, verify_superadmin_password
from ..models import Barangay, User, ActivityLog
from ..models.entities import ActivityLogType
from ..schemas.common import LoginRequest, TokenResponse, UserRead
from ..utils.security import create_access_token, create_refresh_token, decode_token, verify_password, hash_password
from ..services.security_service import (
    record_failed_login,
    check_account_locked,
    reset_failed_login_attempts,
)

router = APIRouter(prefix="/api/auth", tags=["auth"])


def user_payload(user: User, barangay_name: str | None = None) -> dict:
    return {
        "id": str(user.id), "username": user.username, "email": user.email,
        "role": user.role.value, "barangay_id": str(user.barangay_id) if user.barangay_id else None,
        "barangay_name": barangay_name, "must_change_password": user.must_change_password,
        "profile_completed": user.profile_completed, "first_name": user.first_name,
        "last_name": user.last_name, "phone_number": user.phone_number, "address": user.address,
    }


@router.post("/login", response_model=TokenResponse)
async def login(body: LoginRequest, request: Request, db: AsyncSession = Depends(get_db)):
    ip_address = request.client.host if request.client else "unknown"
    
    # Find user
    user = await db.scalar(select(User).where(User.username == body.username))
    
    # Check if account is locked
    if user:
        is_locked, lock_message = await check_account_locked(db, user)
        if is_locked:
            raise HTTPException(status_code=429, detail=lock_message)
        if user.account_status.value != "active":
            raise HTTPException(status_code=403, detail="Your account has been blocked. Contact the system administrator.")
    
    # Verify password and user active status
    if not user or not verify_password(body.password, user.password_hash) or not user.is_active:
        # Record failed login
        _, message = await record_failed_login(
            db=db,
            username=body.username,
            ip_address=ip_address,
            user_id=user.id if user else None,
        )
        raise HTTPException(status_code=401, detail=message)
    
    # Reset failed login attempts on successful login
    await reset_failed_login_attempts(db, user)
    
    # Update last login and create activity log
    user.last_login = datetime.now(timezone.utc)
    log = ActivityLog(
        user_id=user.id,
        barangay_id=user.barangay_id,
        action_type=ActivityLogType.auth,
        action="login",
        details={"ip_address": ip_address, "username": user.username},
        ip_address=ip_address
    )
    db.add(user)
    db.add(log)
    await db.commit()
    
    # Build response
    extra = {"role": user.role.value, "barangay_id": str(user.barangay_id) if user.barangay_id else None}
    brgy = await db.get(Barangay, user.barangay_id) if user.barangay_id else None
    
    return TokenResponse(
        access_token=create_access_token(str(user.id), extra),
        refresh_token=create_refresh_token(str(user.id), extra),
        user=user_payload(user, brgy.name if brgy else None)
    )


@router.post("/refresh")
async def refresh(credentials: HTTPAuthorizationCredentials = Depends(bearer), db: AsyncSession = Depends(get_db)):
    try:
        payload = decode_token(credentials.credentials)
        if payload.get("type") != "refresh":
            raise HTTPException(status_code=401, detail="Invalid token type")
        user = await db.get(User, UUID(payload["sub"]))
    except (JWTError, KeyError, TypeError) as exc:
        raise HTTPException(status_code=401, detail="Invalid refresh token") from exc
    if not user or not user.is_active:
        raise HTTPException(status_code=401, detail="Inactive user")
    return {"access_token": create_access_token(str(user.id), {"role": user.role.value}), "token_type": "bearer"}


@router.post("/logout")
async def logout(request: Request, user: User = Depends(get_current_user_for_onboarding), db: AsyncSession = Depends(get_db)):
    ip = request.client.host if request.client else "unknown"
    log = ActivityLog(user_id=user.id, barangay_id=user.barangay_id, action_type=ActivityLogType.auth, action="logout", details={"ip_address": ip, "username": user.username}, ip_address=ip)
    db.add(log)
    await db.commit()
    return {"ok": True}


class VerifyPasswordIn(BaseModel):
    password: str


@router.post("/verify-password")
async def verify_password_endpoint(
    body: VerifyPasswordIn,
    user: User = Depends(get_current_user),
):
    """Step-up re-auth check used by the frontend password-gate modal.

    Only reports on the caller's own password, so it leaks nothing.
    Returns 403 INVALID_PASSWORD on mismatch (never 401 — see
    middleware.rbac.verify_superadmin_password for why)."""
    await verify_superadmin_password(body.password, user)
    return {"ok": True, "username": user.username}


@router.get("/me")
async def me(user: User = Depends(get_current_user_for_onboarding), db: AsyncSession = Depends(get_db)):
    brgy = await db.get(Barangay, user.barangay_id) if user.barangay_id else None
    return {
        "id": str(user.id),
        "username": user.username,
        "email": user.email,
        "role": user.role.value,
        "barangay_id": str(user.barangay_id) if user.barangay_id else None,
        "barangay_name": brgy.name if brgy else None,
        "is_active": user.is_active,
        "must_change_password": user.must_change_password,
        "profile_completed": user.profile_completed,
        "first_name": user.first_name,
        "last_name": user.last_name,
        "phone_number": user.phone_number,
        "address": user.address,
    }


class UpdateMyProfileIn(BaseModel):
    username: str = Field(min_length=3, max_length=80)
    email: str = Field(min_length=3, max_length=255)
    current_password: str | None = None
    new_password: str | None = Field(default=None, min_length=8, max_length=128)
    first_name: str | None = Field(default=None, max_length=100)
    last_name: str | None = Field(default=None, max_length=100)
    phone_number: str | None = Field(default=None, max_length=40)
    address: str | None = Field(default=None, max_length=255)


@router.patch("/me")
async def update_my_profile(
    body: UpdateMyProfileIn,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Allow an authenticated user to update their own login profile."""
    next_username = body.username.strip()
    next_email = body.email.strip().lower()
    credentials_changed = next_username != user.username or next_email != user.email or bool(body.new_password)
    if credentials_changed and not body.current_password:
        raise HTTPException(status_code=403, detail="CURRENT_PASSWORD_REQUIRED")
    if body.current_password and not verify_password(body.current_password, user.password_hash):
        raise HTTPException(status_code=403, detail="INVALID_PASSWORD")

    username = next_username
    email = next_email
    if not username:
        raise HTTPException(status_code=400, detail="Username cannot be blank")
    if "@" not in email or "." not in email.rsplit("@", 1)[-1]:
        raise HTTPException(status_code=400, detail="Enter a valid email address")

    duplicate = await db.scalar(
        select(User).where(
            ((User.username == username) | (User.email == email)) & (User.id != user.id)
        )
    )
    if duplicate:
        raise HTTPException(status_code=409, detail="Username or email is already in use")

    user.username = username
    user.email = email
    if body.first_name is not None:
        user.first_name = body.first_name.strip() or None
    if body.last_name is not None:
        user.last_name = body.last_name.strip() or None
    if body.phone_number is not None:
        user.phone_number = body.phone_number.strip() or None
    if body.address is not None:
        user.address = body.address.strip() or None
    if body.new_password:
        user.password_hash = hash_password(body.new_password)
    await db.commit()
    await db.refresh(user)
    barangay = await db.get(Barangay, user.barangay_id) if user.barangay_id else None
    return {
        "id": str(user.id),
        "username": user.username,
        "email": user.email,
        "role": user.role.value,
        "barangay_id": str(user.barangay_id) if user.barangay_id else None,
        "barangay_name": barangay.name if barangay else None,
        "is_active": user.is_active,
        "first_name": user.first_name,
        "last_name": user.last_name,
        "phone_number": user.phone_number,
        "address": user.address,
        "must_change_password": user.must_change_password,
        "profile_completed": user.profile_completed,
    }


class FirstLoginPasswordIn(BaseModel):
    new_password: str = Field(min_length=8, max_length=128)
    confirm_password: str


@router.post("/onboarding/password")
async def set_first_login_password(
    body: FirstLoginPasswordIn,
    user: User = Depends(get_current_user_for_onboarding),
    db: AsyncSession = Depends(get_db),
):
    if not user.must_change_password:
        raise HTTPException(status_code=400, detail="A password change is not required.")
    if body.new_password != body.confirm_password:
        raise HTTPException(status_code=400, detail="Passwords do not match.")
    if verify_password(body.new_password, user.password_hash):
        raise HTTPException(status_code=400, detail="Choose a password different from the temporary password.")
    user.password_hash = hash_password(body.new_password)
    user.must_change_password = False
    await db.commit()
    return {"ok": True, "profile_completed": user.profile_completed}


class FirstLoginProfileIn(BaseModel):
    first_name: str = Field(min_length=1, max_length=100)
    last_name: str = Field(min_length=1, max_length=100)
    phone_number: str = Field(min_length=7, max_length=40)
    address: str | None = Field(default=None, max_length=255)


@router.post("/onboarding/profile")
async def complete_first_login_profile(
    body: FirstLoginProfileIn,
    user: User = Depends(get_current_user_for_onboarding),
    db: AsyncSession = Depends(get_db),
):
    if user.must_change_password:
        raise HTTPException(status_code=403, detail={"code": "ONBOARDING_REQUIRED", "step": "password"})
    user.first_name = body.first_name.strip()
    user.last_name = body.last_name.strip()
    user.phone_number = body.phone_number.strip()
    user.address = body.address.strip() if body.address else None
    if not user.first_name or not user.last_name:
        raise HTTPException(status_code=400, detail="First name and last name are required.")
    user.profile_completed = True
    await db.commit()
    return {"ok": True, "profile_completed": True}
