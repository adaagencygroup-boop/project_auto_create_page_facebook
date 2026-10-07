"""
admin_schema.py — Pydantic schemas cho admin endpoints.
"""
from datetime import datetime
from typing import Optional, List
from pydantic import BaseModel, field_serializer


class UserApprovePayload(BaseModel):
    days: int = 30  # Số ngày cấp: 30, 90, 365 hoặc tùy chỉnh


class ExtendDaysPayload(BaseModel):
    days: int


class ResetHwidPayload(BaseModel):
    reason: Optional[str] = None


class UserCreatePayload(BaseModel):
    username: str
    password: str
    contact_info: Optional[str] = None
    days: int = 30
    status: str = "approved"
    role: Optional[str] = "user"


class UserEditPayload(BaseModel):
    username: Optional[str] = None
    contact_info: Optional[str] = None
    days: Optional[int] = None
    password: Optional[str] = None
    status: Optional[str] = None
    role: Optional[str] = None



class UserResponse(BaseModel):
    id: int
    username: str
    contact_info: str
    hwid: Optional[str]
    role: str
    status: str
    expired_at: Optional[datetime]
    created_at: datetime
    days_remaining: Optional[int]
    
    # Login session & online activity info
    last_login_at: Optional[datetime] = None
    last_login_ip: Optional[str] = None
    is_online: bool = False
    last_active_at: Optional[datetime] = None

    # HWID reset info
    last_hwid_reset_at: Optional[datetime] = None

    @field_serializer("created_at", "expired_at", "last_login_at", "last_active_at", "last_hwid_reset_at")
    def serialize_datetimes(self, dt: Optional[datetime], _info):
        if dt is None:
            return None
        if dt.tzinfo is None:
            return dt.isoformat() + "Z"
        return dt.isoformat()
    
    class Config:
        from_attributes = True


class NotificationResponse(BaseModel):
    id: int
    user_id: Optional[int]
    type: str
    target: str = "admin"
    message: str
    is_read: bool
    created_at: datetime

    @field_serializer("created_at")
    def serialize_created_at(self, dt: datetime, _info):
        if dt.tzinfo is None:
            return dt.isoformat() + "Z"
        return dt.isoformat()

    class Config:
        from_attributes = True


class BatchDeleteNotificationsPayload(BaseModel):
    ids: List[int]

