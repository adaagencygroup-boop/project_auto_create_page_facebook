"""
local_db.py
Kết nối SQLite cục bộ (local_data.db) — quản lý tài khoản Facebook,
lịch sử Page đã tạo và cài đặt ứng dụng.
"""
import os
import logging
from datetime import datetime, timezone, timedelta
from typing import Optional, List
from sqlalchemy import (
    create_engine, Column, Integer, String, Text,
    DateTime, event
)
from sqlalchemy.orm import declarative_base, sessionmaker, Session

logger = logging.getLogger(__name__)

from app.utils.paths import DB_PATH, BASE_DIR, sync_dev_data_if_needed

# Đồng bộ dữ liệu cũ nếu chạy bản đóng gói .exe lần đầu
sync_dev_data_if_needed()

DATABASE_URL = f"sqlite:///{DB_PATH}"

engine = create_engine(
    DATABASE_URL,
    connect_args={
        "check_same_thread": False,
        "timeout": 30,  # Chờ 30 giây khi SQLite bị bận/khóa thay vì ném lỗi OperationalError
    },
    pool_pre_ping=True,  # Tự kiểm tra và hồi sinh kết nối trước mỗi query
    echo=False
)

# Bật WAL mode & cấu hình busy_timeout cho performance và độ bền kết nối
@event.listens_for(engine, "connect")
def set_sqlite_pragma(dbapi_connection, connection_record):
    cursor = dbapi_connection.cursor()
    cursor.execute("PRAGMA journal_mode=WAL")
    cursor.execute("PRAGMA busy_timeout=30000")  # 30,000 ms = 30s
    cursor.execute("PRAGMA synchronous=NORMAL")  # Tối ưu I/O và an toàn trong WAL mode
    cursor.execute("PRAGMA foreign_keys=ON")
    cursor.close()

SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base = declarative_base()


# ─────────────────────────── ORM MODELS ────────────────────────────

class FbAccount(Base):
    __tablename__ = "fb_accounts"

    id = Column(Integer, primary_key=True, autoincrement=True)
    owner_username = Column(String(100), nullable=True, index=True)
    uid = Column(String(50), nullable=False, index=True)
    password = Column(String(255), nullable=False)        # AES-256 encrypted
    two_fa = Column(String(100), nullable=True)           # AES-256 encrypted
    cookie = Column(Text, nullable=True)
    token = Column(Text, nullable=True)
    email = Column(String(150), nullable=True)
    pass_mail = Column(String(255), nullable=True)        # AES-256 encrypted
    mail_recovery = Column(String(150), nullable=True)
    token_hotmail = Column(Text, nullable=True)
    client_id = Column(String(100), nullable=True)
    proxy = Column(String(255), nullable=True)
    profile_name = Column(String(150), nullable=True)
    profile_path = Column(String(255), nullable=False)
    login_status = Column(String(30), default="not_logged_in")
    status = Column(String(10), nullable=True)
    status_checked_at = Column(DateTime, nullable=True)
    last_login_at = Column(DateTime, nullable=True)


VN_TZ = timezone(timedelta(hours=7))


def utc_now() -> datetime:
    """Trả về datetime UTC naive để lưu vào SQLite tương thích ngược."""
    return datetime.now(timezone.utc).replace(tzinfo=None)


def to_vn_iso(dt: Optional[datetime]) -> Optional[str]:
    """Chuyển đổi datetime (được lưu dạng naive UTC trong DB) sang chuỗi ISO 8601 múi giờ Việt Nam (+07:00)."""
    if not dt:
        return None
    if dt.tzinfo is None:
        dt = dt.replace(tzinfo=timezone.utc)
    return dt.astimezone(VN_TZ).isoformat()


class CreatedPage(Base):
    __tablename__ = "created_pages"

    id = Column(Integer, primary_key=True, autoincrement=True)
    owner_username = Column(String(100), nullable=True, index=True)
    creator_fb_uid = Column(String(50), nullable=False)
    shared_admin_uid = Column(String(50), nullable=False, default="")
    shared_admin_name = Column(String(150), nullable=False, default="")
    page_name = Column(String(255), nullable=False)
    page_category = Column(String(100), nullable=True)
    page_url = Column(Text, nullable=True)
    status = Column(String(30), nullable=False)           # SUCCESS | FAILED | PARTIAL
    log_detail = Column(Text, nullable=True)
    run_log = Column(Text, nullable=True)
    created_at = Column(DateTime, default=utc_now)


class LocalSetting(Base):
    __tablename__ = "local_settings"

    key = Column(String(50), primary_key=True)
    value = Column(Text, nullable=False)


def init_db():
    """Tạo tất cả bảng nếu chưa tồn tại và tự động migration bổ sung cột."""
    Base.metadata.create_all(bind=engine)
    try:
        with engine.connect() as conn:
            from sqlalchemy import text
            res = conn.execute(text("PRAGMA table_info(fb_accounts)")).fetchall()
            cols = [row[1] for row in res]
            if "owner_username" not in cols:
                logger.info("Migrating SQLite DB: Adding 'owner_username' column to fb_accounts...")
                conn.execute(text("ALTER TABLE fb_accounts ADD COLUMN owner_username VARCHAR(100)"))
                conn.commit()
            if "proxy" not in cols:
                logger.info("Migrating SQLite DB: Adding 'proxy' column to fb_accounts...")
                conn.execute(text("ALTER TABLE fb_accounts ADD COLUMN proxy VARCHAR(255)"))
                conn.commit()
            if "status" not in cols:
                conn.execute(text("ALTER TABLE fb_accounts ADD COLUMN status VARCHAR(10)"))
                conn.commit()
            if "status_checked_at" not in cols:
                conn.execute(text("ALTER TABLE fb_accounts ADD COLUMN status_checked_at DATETIME"))
                if "status" in cols:
                    # Legacy 'die' was a default, so only 'live' proves an earlier check.
                    conn.execute(text("UPDATE fb_accounts SET status_checked_at = CURRENT_TIMESTAMP WHERE status = 'live'"))
                conn.commit()

            res_pages = conn.execute(text("PRAGMA table_info(created_pages)")).fetchall()
            page_cols = [row[1] for row in res_pages]
            if "owner_username" not in page_cols:
                logger.info("Migrating SQLite DB: Adding 'owner_username' column to created_pages...")
                conn.execute(text("ALTER TABLE created_pages ADD COLUMN owner_username VARCHAR(100)"))
                conn.commit()
            if "shared_admin_name" not in page_cols:
                logger.info("Migrating SQLite DB: Adding 'shared_admin_name' column to created_pages...")
                conn.execute(text("ALTER TABLE created_pages ADD COLUMN shared_admin_name VARCHAR(150) DEFAULT ''"))
                conn.commit()
            if "run_log" not in page_cols:
                logger.info("Migrating SQLite DB: Adding 'run_log' column to created_pages...")
                conn.execute(text("ALTER TABLE created_pages ADD COLUMN run_log TEXT"))
                conn.commit()
    except Exception as e:
        logger.warning(f"DB auto-migration note: {e}")

    logger.info(f"Local DB initialized at: {DB_PATH}")


def get_db() -> Session:
    """Dependency dùng cho FastAPI routes."""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


# ─────────────────────────── CRUD HELPERS ────────────────────────────

class AccountRepo:
    """Repository cho bảng fb_accounts."""

    @staticmethod
    def get_all(db: Session, owner_username: Optional[str] = None) -> List[FbAccount]:
        query = db.query(FbAccount)
        if owner_username and owner_username.strip():
            query = query.filter(
                (FbAccount.owner_username == owner_username.strip()) | (FbAccount.owner_username.is_(None))
            )
        return query.all()

    @staticmethod
    def get_by_uid(db: Session, uid: str, owner_username: Optional[str] = None) -> Optional[FbAccount]:
        query = db.query(FbAccount).filter(FbAccount.uid == uid)
        if owner_username and owner_username.strip():
            query = query.filter(
                (FbAccount.owner_username == owner_username.strip()) | (FbAccount.owner_username.is_(None))
            )
        return query.first()

    @staticmethod
    def upsert(db: Session, data: dict, owner_username: Optional[str] = None) -> FbAccount:
        """Thêm mới hoặc cập nhật nếu UID đã tồn tại."""
        owner = (owner_username or data.get("owner_username") or "").strip()
        if owner:
            data["owner_username"] = owner

        # UID là duy nhất trong bảng fb_accounts (ix_fb_accounts_uid). Tìm account theo UID
        existing = db.query(FbAccount).filter(FbAccount.uid == data["uid"]).first()

        if existing:
            for key, value in data.items():
                if key == "login_status" and existing.login_status == "logged_in" and value == "not_logged_in":
                    continue
                setattr(existing, key, value)
            if owner:
                existing.owner_username = owner
            db.commit()
            db.refresh(existing)
            return existing
        else:
            account = FbAccount(**data)
            db.add(account)
            db.commit()
            db.refresh(account)
            return account

    @staticmethod
    def update_login_status(db: Session, uid: str, status: str, profile_name: str = None, owner_username: Optional[str] = None):
        query = db.query(FbAccount).filter(FbAccount.uid == uid)
        if owner_username and owner_username.strip():
            query = query.filter(FbAccount.owner_username == owner_username.strip())
        account = query.first()
        if account:
            account.login_status = status
            if status == "logged_in":
                # SQLite lưu DateTime không kèm timezone; luôn lưu UTC và gắn
                # offset khi serialize API để frontend đổi đúng sang giờ máy.
                account.last_login_at = datetime.now(timezone.utc).replace(tzinfo=None)
                account.status = "live"
                account.status_checked_at = datetime.now(timezone.utc).replace(tzinfo=None)
            if profile_name:
                account.profile_name = profile_name
            db.commit()

    @staticmethod
    def update_cookies(db: Session, uid: str, cookie_str: str, owner_username: Optional[str] = None):
        """Lưu chuỗi cookie mới nhất đã trích xuất từ phiên đăng nhập thực tế của Chrome."""
        if not cookie_str or not cookie_str.strip():
            return
        query = db.query(FbAccount).filter(FbAccount.uid == uid)
        if owner_username and owner_username.strip():
            query = query.filter(FbAccount.owner_username == owner_username.strip())
        account = query.first()
        if account:
            account.cookie = cookie_str.strip()
            db.commit()

    @staticmethod
    def update_profile_statuses(db: Session, statuses: dict, owner_username: Optional[str] = None):
        statuses = {uid: status for uid, status in statuses.items() if status in ("live", "die")}
        if not statuses:
            return
        query = db.query(FbAccount).filter(FbAccount.uid.in_(statuses))
        if owner_username and owner_username.strip():
            query = query.filter(FbAccount.owner_username == owner_username.strip())
        for account in query.all():
            account.status = statuses[account.uid]
            account.status_checked_at = datetime.now(timezone.utc).replace(tzinfo=None)
        db.commit()

    @staticmethod
    def delete(db: Session, uid: str, owner_username: Optional[str] = None) -> bool:
        query = db.query(FbAccount).filter(FbAccount.uid == uid)
        if owner_username and owner_username.strip():
            query = query.filter(FbAccount.owner_username == owner_username.strip())
        account = query.first()
        if account:
            db.delete(account)
            db.commit()
            return True
        return False


class PageRepo:
    """Repository cho bảng created_pages."""

    @staticmethod
    def get_all(db: Session, owner_username: Optional[str] = None) -> List[CreatedPage]:
        query = db.query(CreatedPage)
        if owner_username and owner_username.strip():
            query = query.filter(
                (CreatedPage.owner_username == owner_username.strip()) | (CreatedPage.owner_username.is_(None))
            )
        return query.order_by(CreatedPage.created_at.desc()).all()

    @staticmethod
    def create(db: Session, data: dict, owner_username: Optional[str] = None) -> CreatedPage:
        payload = dict(data)
        owner = (owner_username or payload.get("owner_username") or "").strip()
        if owner:
            payload["owner_username"] = owner
        payload.setdefault("shared_admin_uid", "")
        payload.setdefault("shared_admin_name", "")
        page = CreatedPage(**payload)
        db.add(page)
        db.commit()
        db.refresh(page)
        return page

    @staticmethod
    def remember_admin_name(db: Session, admin_uid: str, admin_name: str) -> int:
        """Ghi tên admin vừa đọc được cho mọi page đang trỏ tới UID này mà chưa có tên."""
        uid = (admin_uid or "").strip()
        name = (admin_name or "").strip()
        if not uid or not name:
            return 0
        updated = (
            db.query(CreatedPage)
            .filter(
                CreatedPage.shared_admin_uid == uid,
                (CreatedPage.shared_admin_name.is_(None)) | (CreatedPage.shared_admin_name == ""),
            )
            .update({CreatedPage.shared_admin_name: name[:150]}, synchronize_session=False)
        )
        db.commit()
        return updated

    @staticmethod
    def update_status(db: Session, page_id: int, status: str, log: str = None, url: str = None):
        page = db.query(CreatedPage).filter(CreatedPage.id == page_id).first()
        if page:
            page.status = status
            if log:
                page.log_detail = log
            if url:
                page.page_url = url
            db.commit()


class SettingRepo:
    """Repository cho bảng local_settings."""

    @staticmethod
    def get(db: Session, key: str) -> Optional[str]:
        setting = db.query(LocalSetting).filter(LocalSetting.key == key).first()
        return setting.value if setting else None

    @staticmethod
    def set(db: Session, key: str, value: str):
        setting = db.query(LocalSetting).filter(LocalSetting.key == key).first()
        if setting:
            setting.value = value
        else:
            setting = LocalSetting(key=key, value=value)
            db.add(setting)
        db.commit()

    @staticmethod
    def get_all(db: Session) -> dict:
        settings = db.query(LocalSetting).all()
        return {s.key: s.value for s in settings}
