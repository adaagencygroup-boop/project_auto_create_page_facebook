"""
auth_schema.py — Pydantic schemas cho auth endpoints.
"""
from datetime import datetime
from typing import Optional
from pydantic import BaseModel


class RegisterRequest(BaseModel):
    username: str
    password: str
    contact_info: str
    hwid: Optional[str] = None


class LoginRequest(BaseModel):
    username: str
    password: str
    hwid: str


class LicenseVerifyRequest(BaseModel):
    username: str
    password: str
    hwid: str


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    days_remaining: int
    expired_at: Optional[datetime]
    username: str
    user_id: Optional[int] = None
    role: Optional[str] = "user"
    status: Optional[str] = "approved"
    contact_info: Optional[str] = None
    created_at: Optional[datetime] = None


class UserProfileResponse(BaseModel):
    id: int
    username: str
    contact_info: str
    hwid: Optional[str] = None
    role: str = "user"
    status: str = "approved"
    expired_at: Optional[datetime] = None
    created_at: Optional[datetime] = None
    days_remaining: int = 0
    total_days: int = 60
    used_days: int = 0
    used_percent: int = 0


class ChangePasswordRequest(BaseModel):
    username: Optional[str] = None
    old_password: str
    new_password: str


class SupportInfoResponse(BaseModel):
    telegram: str
    zalo: str
    hotline: Optional[str] = "0987 654 321 (24/7)"


# ─── Session Schemas ───
class UserSessionResponse(BaseModel):
    id: int
    user_id: int
    ip_address: Optional[str] = None
    device_type: Optional[str] = None
    browser: Optional[str] = None
    os: Optional[str] = None
    login_at: datetime
    last_active_at: datetime
    is_active: bool
    logout_at: Optional[datetime] = None

    class Config:
        from_attributes = True


class UserSessionSummary(BaseModel):
    """Summary của sessions cho user - dùng trong user detail."""
    last_login_at: Optional[datetime] = None
    last_login_ip: Optional[str] = None
    last_device_type: Optional[str] = None
    last_browser: Optional[str] = None
    last_os: Optional[str] = None
    active_sessions_count: int = 0
    total_sessions: int = 0
    sessions: list[UserSessionResponse] = []
