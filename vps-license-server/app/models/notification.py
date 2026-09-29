"""
notification.py — ORM model bảng system_notifications.
"""
from datetime import datetime
from sqlalchemy import Column, Integer, String, Text, Boolean, DateTime, ForeignKey

from app.core.database import Base


class SystemNotification(Base):
    __tablename__ = "system_notifications"

    id = Column(Integer, primary_key=True, autoincrement=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=True)
    type = Column(String(50), nullable=False)   # NEW_REGISTRATION | RESET_HWID_REQUEST | LICENSE_EXTENDED | ...
    target = Column(String(20), default="admin", nullable=False)   # admin | user | all
    message = Column(Text, nullable=False)
    is_read = Column(Boolean, default=False)
    created_at = Column(DateTime, default=datetime.utcnow)

