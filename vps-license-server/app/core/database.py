"""
database.py — Kết nối cơ sở dữ liệu PostgreSQL (Supabase / Production).
"""
import logging
from sqlalchemy import create_engine
from sqlalchemy.orm import declarative_base, sessionmaker

from app.core.config import settings

logger = logging.getLogger(__name__)

# Chuẩn hóa DATABASE_URL cho PostgreSQL
raw_db_url = (settings.DATABASE_URL or "").strip()

# Render / Supabase đôi khi cấp URL bắt đầu bằng postgres:// thay vì postgresql://
if raw_db_url.startswith("postgres://"):
    raw_db_url = raw_db_url.replace("postgres://", "postgresql://", 1)

logger.info("Initializing PostgreSQL database engine (Supabase)...")

engine = create_engine(
    raw_db_url,
    pool_size=10,
    max_overflow=20,
    pool_pre_ping=True,  # Tự động kiểm tra và kết nối lại khi Supabase ngắt idle connection
    pool_recycle=300,    # Tái tạo connection sau mỗi 5 phút để tránh bị ngắt mạng
    echo=False,
)

SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base = declarative_base()


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
