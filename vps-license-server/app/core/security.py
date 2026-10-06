"""
security.py — Bcrypt hashing và JWT token.
"""
from datetime import datetime, timedelta
import hashlib
from uuid import uuid4
from typing import Optional

from jose import JWTError, jwt
import bcrypt

from app.core.config import settings


def hash_password(password: str) -> str:
    pwd_bytes = password.encode("utf-8")[:72]
    salt = bcrypt.gensalt()
    return bcrypt.hashpw(pwd_bytes, salt).decode("utf-8")


def verify_password(plain: str, hashed: str) -> bool:
    try:
        pwd_bytes = plain.encode("utf-8")[:72]
        return bcrypt.checkpw(pwd_bytes, hashed.encode("utf-8"))
    except Exception:
        return False


# Fix cứng thời hạn token 365 ngày (1 năm) - không phụ thuộc file .env
TOKEN_EXPIRE_DAYS = 365


def create_access_token(data: dict, expires_delta: Optional[timedelta] = None) -> str:
    to_encode = data.copy()
    expire = datetime.utcnow() + (
        expires_delta or timedelta(days=TOKEN_EXPIRE_DAYS)
    )
    to_encode.update({"exp": expire, "jti": str(uuid4())})
    return jwt.encode(to_encode, settings.SECRET_KEY, algorithm=settings.ALGORITHM)


def decode_token(token: str) -> dict:
    return jwt.decode(token, settings.SECRET_KEY, algorithms=[settings.ALGORITHM])


def token_fingerprint(token: str) -> str:
    """Return a stable, non-reversible fingerprint for a session token."""
    return hashlib.sha256(token.encode("utf-8")).hexdigest()


def token_has_active_session(db, token: str, username: str) -> bool:
    """Check that this exact JWT belongs to an active recorded session and the user is not locked."""
    from app.models.user import User
    from app.models.user_session import UserSession

    user = db.query(User).filter(User.username == username).first()
    if not user:
        return False
    if user.status in ("banned", "locked", "rejected"):
        return False

    # Với admin / superadmin: duy trì phiên liên tục, tránh bị SESSION_REVOKED khi mở nhiều tab hoặc restart
    if user.role in ("superadmin", "admin"):
        return True

    sessions = db.query(UserSession).filter(
        UserSession.user_id == user.id,
        UserSession.is_active.is_(True),
    ).all()
    fingerprint = token_fingerprint(token)
    for session in sessions:
        if session.token_hash == fingerprint:
            return True
        # Accept sessions created before token fingerprints were introduced.
        if session.token_hash and len(session.token_hash) != 64 and verify_password(token[:32], session.token_hash):
            return True
    return False


def revoke_active_sessions(db, user_id: int, at: Optional[datetime] = None) -> int:
    """Revoke every active login session for a user in the caller's transaction."""
    from app.models.user_session import UserSession

    return db.query(UserSession).filter(
        UserSession.user_id == user_id,
        UserSession.is_active.is_(True),
    ).update(
        {"is_active": False, "logout_at": at or datetime.utcnow()},
        synchronize_session=False,
    )
