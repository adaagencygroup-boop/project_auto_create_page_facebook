"""
database.py — Kết nối cơ sở dữ liệu PostgreSQL (Supabase / Production).
"""
import logging
from sqlalchemy import create_engine
from sqlalchemy.orm import declarative_base, sessionmaker

from app.core.config import settings

logger = logging.getLogger(__name__)

# Chuẩn hóa DATABASE_URL cho PostgreSQL (loại bỏ mọi dấu cách, xuống dòng \n, \r)
raw_db_url = "".join((settings.DATABASE_URL or "").split())

# Render / Supabase đôi khi cấp URL bắt đầu bằng postgres:// thay vì postgresql://
if raw_db_url.startswith("postgres://"):
    raw_db_url = raw_db_url.replace("postgres://", "postgresql://", 1)

logger.info("Initializing PostgreSQL database engine (Supabase)...")

engine = create_engine(
    raw_db_url,
    pool_size=15,
    max_overflow=10,
    pool_pre_ping=True,  # Tự động kiểm tra và kết nối lại khi Supabase ngắt idle connection
    pool_recycle=180,    # Tái tạo connection sau mỗi 3 phút để tránh connection bị stale
    pool_timeout=15,
    connect_args={
        "connect_timeout": 10,
        "keepalives": 1,
        "keepalives_idle": 30,
        "keepalives_interval": 10,
        "keepalives_count": 5,
    },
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
