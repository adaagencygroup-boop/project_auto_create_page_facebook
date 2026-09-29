"""
user_session.py — ORM model bảng user_sessions để theo dõi phiên đăng nhập.
"""
from datetime import datetime
from sqlalchemy import Column, Integer, String, DateTime, Boolean, ForeignKey, Text

from app.core.database import Base


class UserSession(Base):
    __tablename__ = "user_sessions"

    id = Column(Integer, primary_key=True, autoincrement=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False, index=True)
    
    # IP và vị trí
    ip_address = Column(String(45), nullable=True)  # IPv6 compatible (45 chars max)
    
    # Device info
    device_type = Column(String(50), nullable=True)  # macOS, Windows, Linux, Android, iOS, Web, Unknown
    user_agent = Column(Text, nullable=True)
    browser = Column(String(100), nullable=True)
    os = Column(String(100), nullable=True)
    
    # Timestamps
    login_at = Column(DateTime, default=datetime.utcnow, nullable=False)
    last_active_at = Column(DateTime, default=datetime.utcnow, nullable=False)
    logout_at = Column(DateTime, nullable=True)  # Null = đang hoạt động
    
    # Status
    is_active = Column(Boolean, default=True, nullable=False)
    
    # Token (optional - để track nếu cần revoke)
    token_hash = Column(String(64), nullable=True)

    def detect_device_from_ua(self, user_agent: str) -> tuple[str, str, str]:
        """
        Parse User-Agent để trích xuất device type, browser và OS.
        Returns: (device_type, browser, os)
        """
        ua = user_agent.lower() if user_agent else ""
        
        # Detect OS
        os_name = "Unknown"
        if "windows" in ua:
            os_name = "Windows"
        elif "mac os" in ua or "macos" in ua:
            os_name = "macOS"
        elif "iphone" in ua or "ipad" in ua:
            os_name = "iOS"
        elif "android" in ua:
            os_name = "Android"
        elif "linux" in ua:
            os_name = "Linux"

        # Detect Browser
        browser_name = "Unknown"
        if "edg/" in ua or "edge/" in ua:
            browser_name = "Edge"
        elif "chrome/" in ua and "safari/" in ua:
            browser_name = "Chrome"
        elif "firefox/" in ua:
            browser_name = "Firefox"
        elif "safari/" in ua and "chrome/" not in ua:
            browser_name = "Safari"
        elif "opera" in ua or "opr/" in ua:
            browser_name = "Opera"

        # Detect Device Type
        device_type = "Desktop"
        if "mobile" in ua or "android" in ua or "iphone" in ua or "ipad" in ua:
            if "tablet" in ua or "ipad" in ua:
                device_type = "Tablet"
            else:
                device_type = "Mobile"

        return device_type, browser_name, os_name
