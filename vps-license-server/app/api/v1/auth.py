"""
auth.py — Endpoints xác thực bản quyền và HWID.
"""
import logging
from datetime import datetime, timedelta
from typing import Optional, List

from fastapi import APIRouter, Depends, HTTPException, Header, status
from sqlalchemy import or_
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import hash_password, verify_password, create_access_token, decode_token
from app.core.config import settings
from app.models.user import User
from app.models.notification import SystemNotification
from app.schemas.auth_schema import (
    RegisterRequest, LicenseVerifyRequest, TokenResponse,
    UserProfileResponse, ChangePasswordRequest, SupportInfoResponse
)
from app.schemas.admin_schema import NotificationResponse

router = APIRouter(prefix="/api/v1/auth", tags=["Authentication"])
logger = logging.getLogger(__name__)


@router.post("/register", status_code=201)
async def register(req: RegisterRequest, db: Session = Depends(get_db)):
    """Đăng ký tài khoản mới. Status mặc định là 'pending'."""
    existing = db.query(User).filter(User.username == req.username).first()
    if existing:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Username already exists"
        )

    user = User(
        username=req.username,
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
async def verify_license(req: LicenseVerifyRequest, db: Session = Depends(get_db)):
    """
    Xác thực bản quyền và HWID. Trả về JWT nếu hợp lệ.
    """
    user = db.query(User).filter(User.username == req.username).first()

    # Kiểm tra tài khoản tồn tại + mật khẩu
    if not user or not verify_password(req.password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid credentials"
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

    # Kiểm tra hạn bản quyền
    if user.expired_at and datetime.utcnow() > user.expired_at:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="LICENSE_EXPIRED"
        )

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

    # Tính số ngày còn lại
    days_remaining = 0
    if user.expired_at:
        delta = user.expired_at - datetime.utcnow()
        days_remaining = max(0, delta.days)

    token = create_access_token(
        data={"sub": user.username, "role": user.role, "uid": user.id}
    )

    logger.info(f"License verified for: {user.username}, days_remaining={days_remaining}")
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
    if authorization and authorization.startswith("Bearer "):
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

    # Tính toán số ngày và tiến độ chu kỳ gói cước
    days_remaining = 0
    total_days = 60
    used_days = 0
    used_percent = 0

    now = datetime.utcnow()
    if user.expired_at:
        delta = user.expired_at - now
        days_remaining = max(0, delta.days)

        if user.created_at:
            total_duration = (user.expired_at - user.created_at).days
            total_days = max(1, total_duration)
            used_days = max(0, total_days - days_remaining)
            used_percent = min(100, max(0, int((used_days / total_days) * 100)))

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
    if not user:
        raise HTTPException(status_code=404, detail="Không tìm thấy tài khoản")

    if not verify_password(req.old_password, user.password_hash):
        raise HTTPException(status_code=400, detail="Mật khẩu hiện tại không chính xác")

    user.password_hash = hash_password(req.new_password)
    db.commit()

    logger.info(f"Password changed successfully for user: {user.username}")
    return {"success": True, "message": "Đã đổi mật khẩu thành công!"}


@router.post("/heartbeat")
async def heartbeat(req: LicenseVerifyRequest, db: Session = Depends(get_db)):
    """Kiểm tra bản quyền định kỳ (gọi mỗi 30 phút từ Desktop App)."""
    user = db.query(User).filter(User.username == req.username).first()
    if not user or user.status != "approved":
        raise HTTPException(status_code=403, detail="License invalid")

    if user.expired_at and datetime.utcnow() > user.expired_at:
        raise HTTPException(status_code=403, detail="LICENSE_EXPIRED")

    if user.hwid and user.hwid != req.hwid:
        raise HTTPException(status_code=403, detail="ERR_HWID_MISMATCH")

    return {"valid": True}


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

