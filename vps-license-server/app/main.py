"""
main.py — FastAPI app chính cho VPS License Server.
"""
import logging
from contextlib import asynccontextmanager

import uvicorn
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.core.config import settings
from app.core.database import engine, SessionLocal
from app.core.security import decode_token, token_has_active_session
from app.models import user, notification, user_session  # noqa: trigger model registration
from app.models import admin_activity_log  # noqa: trigger model registration
from app.api.v1 import auth, admin

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s"
)
logger = logging.getLogger(__name__)


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Tạo tất cả bảng DB khi startup (ignore_errors để tránh crash nếu có)
    from app.core.database import Base
    from app.models.user import User
    from app.models.notification import SystemNotification
    from app.models.user_session import UserSession
    from sqlalchemy import text
    try:
        Base.metadata.create_all(bind=engine)
        with engine.connect() as conn:
            # Tự động khắc phục các tài khoản thường có status 'approved' nhưng chưa từng được cấp hạn -> đưa về 'pending'
            conn.execute(text(
                "UPDATE users SET status = 'pending' "
                "WHERE status = 'approved' AND expired_at IS NULL AND (role NOT IN ('admin', 'superadmin') OR role IS NULL)"
            ))
            conn.commit()
        logger.info("✅ VPS License Server started. Database initialized.")
    except Exception as e:
        logger.warning(f"⚠️ Database init warning: {e}")
    yield
    logger.info("VPS License Server shutting down.")


app = FastAPI(
    title="Facebook Page Automator — VPS License Server",
    description="DRM & License management server for desktop client authentication",
    version="1.0.0",
    lifespan=lifespan,
    docs_url="/docs",
    redoc_url="/redoc",
)

@app.middleware("http")
async def reject_revoked_bearer_tokens(request, call_next):
    """Reject a JWT when its user is locked/banned or its exact login session has been revoked."""
    authorization = request.headers.get("Authorization", "")
    if authorization.startswith("Bearer "):
        token = authorization[len("Bearer "):].strip()
        try:
            payload = decode_token(token)
        except Exception:
            payload = None  # Let each endpoint preserve its existing invalid-token response.

        username = payload.get("sub") if payload else None
        role = payload.get("role") if payload else None
        if username == settings.ADMIN_USERNAME or role == "superadmin":
            return await call_next(request)

        if username:
            db = SessionLocal()
            try:
                from app.models.user import User
                user = db.query(User).filter(User.username == username).first()
                if user and user.status in ("banned", "locked", "rejected"):
                    return JSONResponse(
                        status_code=403,
                        content={"detail": "Tài khoản của bạn đã bị khóa"},
                    )
                if not token_has_active_session(db, token, username):
                    return JSONResponse(
                        status_code=401,
                        content={"detail": "SESSION_REVOKED"},
                    )
            finally:
                db.close()

    return await call_next(request)


# CORS — Web Admin Dashboard + Desktop Client (tất cả IP / Origins)
# Đặt sau cùng để bọc ngoài mọi middleware khác, đảm bảo mọi response (kể cả lỗi middleware) đều có CORS headers
app.add_middleware(
    CORSMiddleware,
    allow_origin_regex=".*",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router)
app.include_router(admin.router)


@app.get("/")
async def root():
    return {"service": "VPS License Server", "status": "running", "version": "1.0.0"}


if __name__ == "__main__":
    import os
    port = int(os.environ.get("PORT", 8000))
    uvicorn.run("app.main:app", host="0.0.0.0", port=port, reload=True)
