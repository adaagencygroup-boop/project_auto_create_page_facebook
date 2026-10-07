"""
auth.py — Endpoints xác thực bản quyền và HWID.
"""
import logging
import re
from datetime import datetime, timedelta
from typing import Optional, List

from fastapi import APIRouter, Depends, HTTPException, Header, Request, status
from sqlalchemy import or_
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import hash_password, verify_password, create_access_token, decode_token, token_fingerprint, revoke_active_sessions
from app.core.config import settings
from app.models.user import User
from app.models.notification import SystemNotification
from app.models.user_session import UserSession
from app.schemas.auth_schema import (
    RegisterRequest, LicenseVerifyRequest, TokenResponse,
    UserProfileResponse, ChangePasswordRequest, SupportInfoResponse,
    UserSessionResponse, UserSessionSummary
)
from app.schemas.admin_schema import NotificationResponse

router = APIRouter(prefix="/api/v1/auth", tags=["Authentication"])
logger = logging.getLogger(__name__)


def _detect_device_info(user_agent: str) -> tuple[str, str, str]:
    """Parse User-Agent để trích xuất device type, browser, OS."""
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


def _create_session(db: Session, user: User, request: Request, token: str) -> UserSession:
    """Tạo session record mới khi đăng nhập thành công."""
    now = datetime.utcnow()
    # Tự động hủy kích hoạt và chốt logout_at cho các phiên hoạt động cũ của user
    db.query(UserSession).filter(
        UserSession.user_id == user.id,
        UserSession.is_active == True,
        UserSession.logout_at == None
    ).update({"is_active": False, "logout_at": now, "last_active_at": now}, synchronize_session=False)

    user_agent = request.headers.get("user-agent", "") if request else ""
    device_type, browser, os = _detect_device_info(user_agent)
    ip_address = request.client.host if request and request.client else None
    
    session = UserSession(
        user_id=user.id,
        ip_address=ip_address,
        device_type=device_type,
        browser=browser,
        os=os,
        user_agent=user_agent,
        login_at=now,
        last_active_at=now,
        is_active=True,
        token_hash=token_fingerprint(token) if token else None,
    )
    db.add(session)
    
    # Cập nhật last_login fields trên User
    user.last_login_at = now
    user.last_login_ip = ip_address
    
    db.commit()
    db.refresh(session)
    
    # Bắn thông báo Realtime SSE tới Web Admin để cập nhật trạng thái Online
    try:
        from app.api.v1.admin import broadcast_admin_event
        broadcast_admin_event("USER_STATUS_CHANGE", {
            "user_id": user.id,
            "username": user.username,
            "action": "login",
            "is_online": True,
            "last_active_at": now.isoformat() + "Z",
        })
    except Exception as e:
        logger.warning(f"Failed to broadcast login SSE: {e}")

    logger.info(f"Created session for {user.username}: IP={ip_address}, Device={device_type}, Browser={browser}")
    return session


def _calculate_days_remaining(user: User, now: Optional[datetime] = None) -> int:
    """
    Tính số ngày sử dụng còn lại, làm tròn lên theo ngày (math.ceil).
    Đồng bộ chuẩn 100% với hàm _days_remaining bên Admin Web.
    """
    if not user.expired_at:
        return 0
    if now is None:
        now = datetime.utcnow()
    delta = user.expired_at - now
    total_seconds = delta.total_seconds()
    if total_seconds <= 0:
        return 0
    import math
    return max(1, math.ceil(total_seconds / 86400))


@router.post("/register", status_code=201)
async def register(req: RegisterRequest, db: Session = Depends(get_db)):
    """Đăng ký tài khoản mới. Status mặc định là 'pending'."""
    # ─── Validate Username ───
    trimmed_username = req.username.strip() if req.username else ""
    if not trimmed_username:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Vui lòng nhập tên đăng nhập."
        )
    if len(req.username) > 25:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Tên đăng nhập không được vượt quá 25 ký tự."
        )
    if not re.search(r"[a-zA-Z0-9]", req.username):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Tên đăng nhập phải chứa chữ cái hoặc chữ số."
        )
    if re.search(r"[^a-zA-Z0-9]", req.username):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Tên đăng nhập không được chứa ký tự đặc biệt."
        )
    if not re.match(r"^[a-zA-Z]", req.username):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Tên đăng nhập phải bắt đầu bằng chữ cái."
        )
    if len(trimmed_username) < 3:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Tên đăng nhập phải có tối thiểu 3 ký tự."
        )

    # ─── Validate Password ───
    if not req.password or not req.password.strip():
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Mật khẩu không được để trống hoặc chỉ chứa khoảng trắng."
        )
    if len(req.password) > 12:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Mật khẩu không được vượt quá 12 ký tự."
        )
    has_upper = bool(re.search(r"[A-Z]", req.password))
    has_lower = bool(re.search(r"[a-z]", req.password))
    has_digit = bool(re.search(r"[0-9]", req.password))
    has_special = bool(re.search(r"[^a-zA-Z0-9]", req.password))
    if len(req.password) < 8 or not (has_upper and has_lower and has_digit and has_special):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Mật khẩu phải từ 8 đến 12 ký tự, bao gồm ít nhất 1 chữ hoa, 1 chữ thường, 1 chữ số và 1 ký tự đặc biệt."
        )

    # ─── Validate Contact Info (Số điện thoại) ───
    trimmed_contact = req.contact_info.strip() if req.contact_info else ""
    if not trimmed_contact:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Vui lòng nhập số điện thoại liên hệ."
        )
    if not re.match(r"^[0-9]+$", trimmed_contact):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Số điện thoại chỉ được chứa các chữ số."
        )
    if len(trimmed_contact) > 10:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Số điện thoại không được vượt quá 10 chữ số."
        )
    if not trimmed_contact.startswith("0"):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Số điện thoại phải bắt đầu bằng số 0."
        )
    if len(trimmed_contact) < 10:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Số điện thoại phải có đủ 10 chữ số."
        )

    existing = db.query(User).filter(User.username == trimmed_username).first()
    if existing:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Tên đăng nhập đã tồn tại trên hệ thống"
        )

    user = User(
        username=trimmed_username,
        password_hash=hash_password(req.password),
        contact_info=req.contact_info,
        hwid=req.hwid,
        status="pending",
        role="user",
    )
    db.add(user)
    db.commit()
    db.refresh(user)

    # Tạo thông báo cho Admin
    notification = SystemNotification(
        user_id=user.id,
        type="NEW_REGISTRATION",
        target="admin",
        message=f"Người dùng mới đăng ký: {req.username} | Liên hệ: {req.contact_info}"
    )
    db.add(notification)
    db.commit()
    db.refresh(notification)

    # Bắn thông báo Realtime SSE cho Web Admin
    try:
        from app.api.v1.admin import _notification_queues
        notif_data = {
            "type": "NEW_REGISTRATION",
            "id": notification.id,
            "user_id": user.id,
            "username": user.username,
            "message": f"Người dùng mới đăng ký: {user.username} | Liên hệ: {req.contact_info}",
            "created_at": notification.created_at.isoformat() if notification.created_at else datetime.utcnow().isoformat()
        }
        for q in list(_notification_queues):
            try:
                q.put_nowait(notif_data)
            except Exception:
                pass
    except Exception as e:
        logger.warning(f"Failed to broadcast registration SSE: {e}")

    logger.info(f"New registration: {req.username}")
    return {"message": "Registration successful. Please wait for admin approval.", "user_id": user.id, "status": "pending"}


@router.post("/verify-license", response_model=TokenResponse)
async def verify_license(
    req: LicenseVerifyRequest,
    request: Request,
    db: Session = Depends(get_db)
):
    """
    Xác thực bản quyền và HWID. Trả về JWT nếu hợp lệ.
    """
    user = db.query(User).filter(User.username == req.username).first()

    # Kiểm tra tài khoản tồn tại
    if not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="ACCOUNT_NOT_FOUND"
        )

    # Kiểm tra mật khẩu
    if not verify_password(req.password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="INVALID_PASSWORD"
        )

    # Kiểm tra trạng thái
    if user.status == "pending":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="ACCOUNT_PENDING"
        )
    if user.status in ("rejected", "banned"):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=f"ACCOUNT_{user.status.upper()}"
        )

    # Kiểm tra và cập nhật trạng thái nếu hết hạn bản quyền
    now = datetime.utcnow()
    is_expired = False
    if user.expired_at and now > user.expired_at:
        is_expired = True
        if user.status != "expired":
            user.status = "expired"
            db.commit()
            db.refresh(user)
    elif user.status == "expired" and user.expired_at and now <= user.expired_at:
        user.status = "approved"
        db.commit()
        db.refresh(user)

    # Kiểm tra HWID
    if user.hwid and user.hwid != req.hwid:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="ERR_HWID_MISMATCH"
        )

    # Lần đầu đăng nhập — gán HWID
    if not user.hwid:
        user.hwid = req.hwid
        db.commit()

    # Tính số ngày còn lại (đồng bộ chuẩn làm tròn theo Admin)
    days_remaining = 0
    if user.expired_at and not is_expired and user.status != "expired":
        days_remaining = _calculate_days_remaining(user, now)

    token = create_access_token(
        data={"sub": user.username, "role": user.role, "uid": user.id}
    )

    # ── Ghi nhận Session đăng nhập ──
    _create_session(db, user, request, token)

    logger.info(f"License verified for: {user.username}, status={user.status}, days_remaining={days_remaining}")
    return TokenResponse(
        access_token=token,
        days_remaining=days_remaining,
        expired_at=user.expired_at,
        username=user.username,
        user_id=user.id,
        role=user.role,
        status=user.status,
        contact_info=user.contact_info,
        created_at=user.created_at,
    )


@router.get("/me", response_model=UserProfileResponse)
async def get_my_profile(
    username: Optional[str] = None,
    authorization: Optional[str] = Header(None),
    db: Session = Depends(get_db)
):
    """
    Lấy thông tin chi tiết tài khoản hiện tại cho trang Profile & Dashboard.
    """
    target_username = username
    if authorization and isinstance(authorization, str) and authorization.startswith("Bearer "):
        token_str = authorization.split(" ")[1]
        try:
            payload = decode_token(token_str)
            target_username = payload.get("sub") or target_username
        except Exception:
            pass

    if not target_username:
        raise HTTPException(status_code=400, detail="Vui lòng cung cấp username hoặc Bearer token")

    user = db.query(User).filter(User.username == target_username).first()
    if not user:
        raise HTTPException(status_code=404, detail="Không tìm thấy người dùng")

    # Tự động đồng bộ trạng thái hết hạn
    now = datetime.utcnow()
    is_expired = False
    if user.expired_at and now > user.expired_at:
        is_expired = True
        if user.status != "expired":
            user.status = "expired"
            db.commit()
            db.refresh(user)
    elif user.status == "expired" and user.expired_at and now <= user.expired_at:
        user.status = "approved"
        db.commit()
        db.refresh(user)

    # Tính toán số ngày và tiến độ chu kỳ gói cước
    days_remaining = 0
    total_days = 60
    used_days = 0
    used_percent = 0

    if user.expired_at and not is_expired and user.status != "expired":
        days_remaining = _calculate_days_remaining(user, now)

        if user.created_at:
            total_duration = (user.expired_at - user.created_at).days
            total_days = max(1, total_duration)
            used_days = max(0, total_days - days_remaining)
            used_percent = min(100, max(0, int((used_days / total_days) * 100)))
    elif is_expired or user.status == "expired":
        days_remaining = 0
        used_percent = 100
        if user.created_at and user.expired_at:
            total_duration = (user.expired_at - user.created_at).days
            total_days = max(1, total_duration)
            used_days = total_days

    return UserProfileResponse(
        id=user.id,
        username=user.username,
        contact_info=user.contact_info or "",
        hwid=user.hwid,
        role=user.role or "user",
        status=user.status or "approved",
        expired_at=user.expired_at,
        created_at=user.created_at,
        days_remaining=days_remaining,
        total_days=total_days,
        used_days=used_days,
        used_percent=used_percent,
    )


@router.post("/change-password")
async def change_password(
    req: ChangePasswordRequest,
    authorization: Optional[str] = Header(None),
    db: Session = Depends(get_db)
):
    """
    Đổi mật khẩu tài khoản người dùng.
    """
    target_username = req.username
    if authorization and authorization.startswith("Bearer "):
        token_str = authorization.split(" ")[1]
        try:
            payload = decode_token(token_str)
            target_username = payload.get("sub") or target_username
        except Exception:
            pass

    if not target_username:
        raise HTTPException(status_code=400, detail="Vui lòng cung cấp tên tài khoản")

    user = db.query(User).filter(User.username == target_username).first()
    if not user and target_username == settings.ADMIN_USERNAME:
        user = User(
            username=target_username,
            password_hash=hash_password(settings.ADMIN_PASSWORD),
            contact_info="root@fbtool.internal",
            role="superadmin",
            status="approved",
            created_at=datetime.utcnow(),
        )
        db.add(user)
        db.commit()
        db.refresh(user)

    if not user:
        raise HTTPException(status_code=404, detail="Không tìm thấy tài khoản")

    is_valid = verify_password(req.old_password, user.password_hash)
    if not is_valid and target_username == settings.ADMIN_USERNAME and req.old_password == settings.ADMIN_PASSWORD:
        is_valid = True

    if not is_valid:
        raise HTTPException(status_code=400, detail="Mật khẩu hiện tại không chính xác")

    user.password_hash = hash_password(req.new_password)
    revoke_active_sessions(db, user.id)
    db.commit()

    from app.api.v1.admin import broadcast_client_event
    broadcast_client_event(
        user.username,
        action="password_reset",
        message="Mật khẩu tài khoản vừa được cập nhật. Vui lòng đăng nhập lại bằng mật khẩu mới.",
    )

    logger.info(f"Password changed successfully for user: {user.username}")
    return {"success": True, "message": "Đã đổi mật khẩu thành công!"}


@router.post("/heartbeat")
async def heartbeat(req: LicenseVerifyRequest, db: Session = Depends(get_db)):
    """Kiểm tra bản quyền định kỳ (gọi mỗi 30 phút từ Desktop App)."""
    user = db.query(User).filter(User.username == req.username).first()
    if not user or user.status in ("pending", "rejected", "banned"):
        raise HTTPException(status_code=403, detail="License invalid")

    now = datetime.utcnow()
    is_expired = False
    if user.expired_at and now > user.expired_at:
        is_expired = True
        if user.status != "expired":
            user.status = "expired"
            db.commit()
            db.refresh(user)
    elif user.status == "expired" and user.expired_at and now <= user.expired_at:
        user.status = "approved"
        db.commit()
        db.refresh(user)

    if user.hwid and user.hwid != req.hwid:
        raise HTTPException(status_code=403, detail="ERR_HWID_MISMATCH")

    return {"valid": True, "status": user.status, "is_expired": is_expired or user.status == "expired"}


@router.get("/user-sessions/{user_id}", response_model=UserSessionSummary)
async def get_user_sessions(
    user_id: int,
    authorization: Optional[str] = Header(None),
    db: Session = Depends(get_db)
):
    """
    Lấy danh sách sessions của một user (cho Admin xem chi tiết).
    Yêu cầu Bearer token của admin.
    """
    # Xác thực admin
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Unauthorized")
    
    token_str = authorization.split(" ")[1]
    try:
        payload = decode_token(token_str)
        role = payload.get("role")
        sub = payload.get("sub")
        if sub != settings.ADMIN_USERNAME and role not in ("admin", "superadmin"):
            raise HTTPException(status_code=403, detail="Chỉ Admin mới có quyền xem thông tin này")
    except HTTPException:
        raise
    except Exception:
        raise HTTPException(status_code=401, detail="Phiên đăng nhập không hợp lệ")
    
    # Lấy user
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    
    # Lấy tất cả sessions của user
    sessions = db.query(UserSession).filter(
        UserSession.user_id == user_id
    ).order_by(UserSession.login_at.desc()).all()
    
    active_sessions = [s for s in sessions if s.is_active and s.logout_at is None]
    
    # Lấy session gần nhất
    last_session = sessions[0] if sessions else None
    
    return UserSessionSummary(
        last_login_at=last_session.login_at if last_session else user.last_login_at,
        last_login_ip=last_session.ip_address if last_session else user.last_login_ip,
        last_device_type=last_session.device_type if last_session else None,
        last_browser=last_session.browser if last_session else None,
        last_os=last_session.os if last_session else None,
        active_sessions_count=len(active_sessions),
        total_sessions=len(sessions),
        sessions=[UserSessionResponse.model_validate(s) for s in sessions[:20]],  # Limit 20 sessions
    )


@router.get("/my-sessions", response_model=UserSessionSummary)
async def get_my_sessions(
    request: Request = None,
    authorization: Optional[str] = Header(None),
    db: Session = Depends(get_db)
):
    """
    Lấy danh sách sessions của chính mình (dùng trong Profile page).
    """
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Unauthorized")
    
    token_str = authorization.split(" ")[1]
    try:
        payload = decode_token(token_str)
        username = payload.get("sub")
    except Exception:
        raise HTTPException(status_code=401, detail="Invalid token")
    
    if not username:
        raise HTTPException(status_code=401, detail="Invalid token")
    
    user = db.query(User).filter(User.username == username).first()
    if not user:
        if username == settings.ADMIN_USERNAME:
            user = User(
                username=username,
                password_hash=hash_password(settings.ADMIN_PASSWORD),
                contact_info="root@fbtool.internal",
                role="superadmin",
                status="approved",
                created_at=datetime.utcnow(),
            )
            db.add(user)
            db.commit()
            db.refresh(user)
        else:
            raise HTTPException(status_code=404, detail="User not found")
    
    # Lấy tất cả sessions
    sessions = db.query(UserSession).filter(
        UserSession.user_id == user.id
    ).order_by(UserSession.login_at.desc()).all()
    
    # Nếu chưa có session nào, tự động tạo 1 session hiện tại
    if not sessions:
        user_agent = request.headers.get("user-agent", "") if request else ""
        device_type, browser, os_name = _detect_device_info(user_agent)
        client_ip = request.client.host if request and request.client else "127.0.0.1"
        now = datetime.utcnow()
        cur_session = UserSession(
            user_id=user.id,
            ip_address=client_ip,
            device_type=device_type,
            browser=browser,
            os=os_name,
            user_agent=user_agent,
            login_at=now,
            last_active_at=now,
            is_active=True,
        )
        db.add(cur_session)
        user.last_login_at = now
        user.last_login_ip = client_ip
        db.commit()
        db.refresh(cur_session)
        sessions = [cur_session]
    
    active_sessions = [s for s in sessions if s.is_active]
    last_session = sessions[0] if sessions else None
    
    return UserSessionSummary(
        last_login_at=last_session.login_at if last_session else None,
        last_login_ip=last_session.ip_address if last_session else None,
        last_device_type=last_session.device_type if last_session else None,
        last_browser=last_session.browser if last_session else None,
        last_os=last_session.os if last_session else None,
        active_sessions_count=len(active_sessions),
        total_sessions=len(sessions),
        sessions=[UserSessionResponse.model_validate(s) for s in sessions[:20]],
    )


@router.post("/logout")
async def logout_session(
    session_id: Optional[int] = None,
    authorization: Optional[str] = Header(None),
    db: Session = Depends(get_db)
):
    """
    Đăng xuất một phiên cụ thể (hoặc tất cả phiên đang hoạt động của user).
    """
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Unauthorized")
    
    token_str = authorization.split(" ")[1]
    try:
        payload = decode_token(token_str)
        username = payload.get("sub")
    except Exception:
        raise HTTPException(status_code=401, detail="Invalid token")
    
    if not username:
        raise HTTPException(status_code=401, detail="Invalid token")
    
    user = db.query(User).filter(User.username == username).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    
    now = datetime.utcnow()
    if session_id:
        session = db.query(UserSession).filter(
            UserSession.id == session_id,
            UserSession.user_id == user.id
        ).first()
        if session:
            session.is_active = False
            session.logout_at = now
            session.last_active_at = now
            db.commit()
            logger.info(f"Session {session_id} logged out for user {username}")
            return {"success": True, "message": "Đăng xuất thành công"}
    
    # Deactivate all active sessions for this user
    active_sessions = db.query(UserSession).filter(
        UserSession.user_id == user.id,
        UserSession.is_active == True
    ).all()
    for s in active_sessions:
        s.is_active = False
        s.logout_at = now
        s.last_active_at = now
    
    db.commit()

    # Bắn thông báo Realtime SSE tới Web Admin để chốt thời gian logout và chuyển trạng thái Offline ngay tức thì
    try:
        from app.api.v1.admin import broadcast_admin_event
        broadcast_admin_event("USER_STATUS_CHANGE", {
            "user_id": user.id,
            "username": user.username,
            "action": "logout",
            "is_online": False,
            "last_active_at": now.isoformat() + "Z",
        })
    except Exception as e:
        logger.warning(f"Failed to broadcast logout SSE: {e}")

    logger.info(f"All active sessions logged out for user {username}")
    return {"success": True, "message": "Đăng xuất thành công"}


@router.get("/support-info", response_model=SupportInfoResponse)
async def support_info():
    """Trả về thông tin liên hệ support để hiển thị trên Dashboard & Profile."""
    return SupportInfoResponse(
        telegram=settings.SUPPORT_TELEGRAM,
        zalo=settings.SUPPORT_ZALO,
        hotline="0987 654 321 (24/7)"
    )


@router.get("/events")
async def client_events_sse(username: str):
    """
    SSE stream kết nối trực tiếp từ Desktop UI tới VPS.
    Khi Admin thao tác Duyệt, Khóa, Mở khóa, Gia hạn hoặc Xóa user,
    sự kiện sẽ được truyền ngay lập tức Realtime tới Desktop Client!
    """
    import asyncio
    import json
    from fastapi.responses import StreamingResponse
    from app.api.v1.admin import _client_event_queues

    queue: asyncio.Queue = asyncio.Queue(maxsize=100)
    if username not in _client_event_queues:
        _client_event_queues[username] = []
    _client_event_queues[username].append(queue)

    async def event_generator():
        try:
            yield f"data: {json.dumps({'action': 'connected', 'message': 'Đã kết nối Realtime VPS Event Stream'})}\n\n"
            while True:
                try:
                    event = await asyncio.wait_for(queue.get(), timeout=20.0)
                    yield f"data: {json.dumps(event)}\n\n"
                except asyncio.TimeoutError:
                    yield f"data: {json.dumps({'action': 'ping'})}\n\n"
        except asyncio.CancelledError:
            pass
        finally:
            if username in _client_event_queues and queue in _client_event_queues[username]:
                _client_event_queues[username].remove(queue)

    return StreamingResponse(
        event_generator(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "X-Accel-Buffering": "no",
            "Connection": "keep-alive"
        }
    )


@router.get("/notifications", response_model=List[NotificationResponse])
async def list_user_notifications(
    username: Optional[str] = None,
    unread_only: bool = False,
    limit: int = 50,
    authorization: Optional[str] = Header(None),
    db: Session = Depends(get_db)
):
    """
    Lấy danh sách thông báo cho User:
    Bao gồm thông báo riêng của User (user_id == user.id) và thông báo chung toàn hệ thống (user_id IS NULL).
    """
    target_username = username
    if authorization and authorization.startswith("Bearer "):
        token_str = authorization.split(" ")[1]
        try:
            payload = decode_token(token_str)
            target_username = payload.get("sub") or target_username
        except Exception:
            pass

    user = None
    if target_username:
        user = db.query(User).filter(User.username == target_username).first()

    query = db.query(SystemNotification).filter(SystemNotification.target.in_(["user", "all"]))
    if user:
        # Lấy thông báo gửi riêng cho user này HOẶC thông báo hệ thống chung (user_id IS NULL)
        query = query.filter(
            or_(
                SystemNotification.user_id == user.id,
                SystemNotification.user_id == None
            )
        )
    else:
        # Nếu chưa đăng nhập, chỉ trả thông báo chung
        query = query.filter(SystemNotification.user_id == None)

    if unread_only:
        query = query.filter(SystemNotification.is_read == False)

    return query.order_by(SystemNotification.created_at.desc()).limit(limit).all()


@router.put("/notifications/{notif_id}/read")
async def mark_user_notification_read(
    notif_id: int,
    db: Session = Depends(get_db)
):
    """Đánh dấu 1 thông báo là đã đọc."""
    notif = db.query(SystemNotification).filter(SystemNotification.id == notif_id).first()
    if notif:
        notif.is_read = True
        db.commit()
    return {"marked": True, "id": notif_id}


@router.put("/notifications/read-all")
async def mark_all_user_notifications_read(
    username: Optional[str] = None,
    authorization: Optional[str] = Header(None),
    db: Session = Depends(get_db)
):
    """Đánh dấu tất cả thông báo của user là đã đọc."""
    target_username = username
    if authorization and authorization.startswith("Bearer "):
        token_str = authorization.split(" ")[1]
        try:
            payload = decode_token(token_str)
            target_username = payload.get("sub") or target_username
        except Exception:
            pass

    user = None
    if target_username:
        user = db.query(User).filter(User.username == target_username).first()

    query = db.query(SystemNotification).filter(
        SystemNotification.is_read == False,
        SystemNotification.target.in_(["user", "all"])
    )
    if user:
        query = query.filter(
            or_(
                SystemNotification.user_id == user.id,
                SystemNotification.user_id == None
            )
        )
    else:
        query = query.filter(SystemNotification.user_id == None)

    query.update({"is_read": True}, synchronize_session=False)
    db.commit()
    return {"marked": True}

