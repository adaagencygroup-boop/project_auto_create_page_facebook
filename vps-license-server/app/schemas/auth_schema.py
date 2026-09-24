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


class SupportInfoResponse(BaseModel):
    telegram: str
    zalo: str
