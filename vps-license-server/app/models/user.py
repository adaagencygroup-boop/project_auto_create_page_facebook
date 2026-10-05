"""
user.py — ORM model bảng users trên VPS.
"""
from datetime import datetime
from sqlalchemy import Column, Integer, String, DateTime

from app.core.database import Base


class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, autoincrement=True)
    username = Column(String(50), unique=True, nullable=False, index=True)
    password_hash = Column(String(255), nullable=False)
    contact_info = Column(String(100), nullable=True, default=None)
    hwid = Column(String(64), nullable=True)
    role = Column(String(20), default="user")
    status = Column(String(20), default="pending")  # pending|approved|rejected|banned|expired
    expired_at = Column(DateTime, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)
    
    # Quick access fields cho last login (được cập nhật mỗi lần đăng nhập)
    last_login_at = Column(DateTime, nullable=True, default=None)
    last_login_ip = Column(String(45), nullable=True, default=None)  # IPv6 compatible

    # Field quản lý Reset HWID
    last_hwid_reset_at = Column(DateTime, nullable=True, default=None)

