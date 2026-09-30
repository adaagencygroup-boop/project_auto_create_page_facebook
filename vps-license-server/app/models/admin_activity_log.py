"""
admin_activity_log.py — ORM model bảng admin_activity_logs.
Ghi lai moi thao tac cua admin: duyet, khoa, reset HWID, gia han, dang nhap...
"""
from datetime import datetime
from sqlalchemy import Column, Integer, String, Text, DateTime, Boolean

from app.core.database import Base


class AdminActivityLog(Base):
    __tablename__ = "admin_activity_logs"

    id = Column(Integer, primary_key=True, autoincrement=True)

    # Admin thuc hien
    admin_username = Column(String(100), nullable=False, index=True)
    admin_role = Column(String(50), nullable=True)

    # Hanh dong
    action_type = Column(String(50), nullable=False, index=True)
    # approve_user | extend_license | ban_user | unban_user | reset_hwid
    # reset_password | login | add_admin | edit_user | delete_user | reject_user | other

    # Doi tuong tac dong
    target_username = Column(String(100), nullable=True)
    target_uid = Column(Integer, nullable=True)
    target_role = Column(String(50), nullable=True)

    # Chi tiet thay doi
    change_detail = Column(Text, nullable=True)

    # Ket qua
    result = Column(String(20), nullable=False, default="success")  # success | failed
    error_message = Column(Text, nullable=True)

    # Network info
    ip_address = Column(String(45), nullable=True)
    user_agent = Column(Text, nullable=True)

    # Ghi chu
    note = Column(Text, nullable=True)

    created_at = Column(DateTime, default=datetime.utcnow, nullable=False, index=True)
