"""
admin.py — Endpoints quản trị: duyệt user, thêm/sửa/xóa, gia hạn, ban/unban, reset HWID, notifications.
"""
import asyncio
import json
import logging
from datetime import datetime, timedelta
from typing import List, Optional, Dict

from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import verify_password, hash_password
from app.core.config import settings
from app.models.user import User
from app.models.notification import SystemNotification
from app.schemas.admin_schema import (
    UserApprovePayload, ExtendDaysPayload, ResetHwidPayload,
    UserCreatePayload, UserEditPayload,
    UserResponse, NotificationResponse
)

router = APIRouter(prefix="/api/v1/admin", tags=["Admin"])
logger = logging.getLogger(__name__)

# SSE queues cho Web Admin notifications
_notification_queues: list = []

# SSE queues cho Client Desktop UI events (mỗi username có danh sách queues)
_client_event_queues: Dict[str, List[asyncio.Queue]] = {}


def broadcast_client_event(username: str, action: str, message: str, extra: dict = None):
    """Đẩy thông báo Realtime SSE từ VPS đến Client Desktop UI của người dùng."""
    queues = _client_event_queues.get(username, [])
    payload = {
        "username": username,
        "action": action,
        "message": message,
        "timestamp": datetime.utcnow().isoformat(),
        **(extra or {})
    }
    for q in list(queues):
        try:
            q.put_nowait(payload)
        except Exception:
            pass


def _days_remaining(user: User) -> Optional[int]:
    if not user.expired_at:
        return None
    delta = user.expired_at - datetime.utcnow()
    return max(0, delta.days)


# ─────────────── USER MANAGEMENT ───────────────

@router.get("/users", response_model=List[UserResponse])
async def list_users(
    status_filter: Optional[str] = None,
    db: Session = Depends(get_db)
):
    """Lấy danh sách user người dùng thường (loại trừ admin/superadmin), tùy chọn lọc theo status."""
    query = db.query(User).filter(
        (User.role.notin_(["admin", "superadmin"])) | (User.role == None)
    )
    if status_filter:
        query = query.filter(User.status == status_filter)
    users = query.order_by(User.created_at.desc()).all()

    result = []
    for u in users:
        r = UserResponse(
            id=u.id,
            username=u.username,
            contact_info=u.contact_info,
            hwid=u.hwid,
            role=u.role,
            status=u.status,
            expired_at=u.expired_at,
            created_at=u.created_at,
            days_remaining=_days_remaining(u),
        )
        result.append(r)
    return result


@router.get("/admins", response_model=List[UserResponse])
async def list_admins(
    status_filter: Optional[str] = None,
    db: Session = Depends(get_db)
):
    """Lấy danh sách các tài khoản quản trị viên (admin, superadmin)."""
    query = db.query(User).filter(User.role.in_(["admin", "superadmin"]))
    if status_filter:
        query = query.filter(User.status == status_filter)
    users = query.order_by(User.created_at.desc()).all()

    result = []
    for u in users:
        r = UserResponse(
            id=u.id,
            username=u.username,
            contact_info=u.contact_info,
            hwid=u.hwid,
            role=u.role,
            status=u.status,
            expired_at=u.expired_at,
            created_at=u.created_at,
            days_remaining=_days_remaining(u),
        )
        result.append(r)
    return result


@router.post("/users", response_model=UserResponse)
async def create_user_by_admin(
    payload: UserCreatePayload,
    db: Session = Depends(get_db)
):
    """Admin tạo thủ công tài khoản người dùng hoặc admin mới."""
    existing = db.query(User).filter(User.username == payload.username).first()
    if existing:
        raise HTTPException(status_code=409, detail="Username already exists")

    expired_at = datetime.utcnow() + timedelta(days=payload.days)
    user = User(
        username=payload.username,
        password_hash=hash_password(payload.password),
        contact_info=payload.contact_info,
        status=payload.status,
        expired_at=expired_at,
        role=payload.role or "user",
    )
    db.add(user)
    db.commit()
    db.refresh(user)

    logger.info(f"Admin created user {user.username} with role={user.role} and {payload.days} days")
    return UserResponse(
        id=user.id,
        username=user.username,
        contact_info=user.contact_info,
        hwid=user.hwid,
        role=user.role,
        status=user.status,
        expired_at=user.expired_at,
        created_at=user.created_at,
        days_remaining=_days_remaining(user),
    )


@router.put("/users/{user_id}", response_model=UserResponse)
async def edit_user_by_admin(
    user_id: int,
    payload: UserEditPayload,
    db: Session = Depends(get_db)
):
    """Admin chỉnh sửa thông tin tài khoản người dùng / admin."""
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    if payload.contact_info is not None:
        user.contact_info = payload.contact_info
    if payload.status is not None:
        user.status = payload.status
    if payload.role is not None:
        user.role = payload.role
    if payload.password:
        user.password_hash = hash_password(payload.password)
    if payload.days is not None:
        user.expired_at = datetime.utcnow() + timedelta(days=payload.days)

    db.commit()
    db.refresh(user)

    broadcast_client_event(
        user.username,
        action="updated",
        message="Admin đã cập nhật thông tin tài khoản của bạn.",
        extra={"status": user.status, "expired_at": user.expired_at.isoformat() if user.expired_at else None}
    )

    return UserResponse(
        id=user.id,
        username=user.username,
        contact_info=user.contact_info,
        hwid=user.hwid,
        role=user.role,
        status=user.status,
        expired_at=user.expired_at,
        created_at=user.created_at,
        days_remaining=_days_remaining(user),
    )


@router.put("/users/{user_id}/approve")
async def approve_user(
    user_id: int,
    payload: UserApprovePayload,
    db: Session = Depends(get_db)
):
    """Duyệt tài khoản và cấp số ngày sử dụng."""
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    user.status = "approved"
    user.expired_at = datetime.utcnow() + timedelta(days=payload.days)

    notif = SystemNotification(
        user_id=user.id,
        type="LICENSE_EXTENDED",
        target="user",
        message=f"Tài khoản của bạn đã được Admin phê duyệt ({payload.days} ngày sử dụng)!"
    )
    db.add(notif)
    db.commit()

    from app.core.security import create_access_token
    token = create_access_token(
        data={"sub": user.username, "role": user.role, "uid": user.id}
    )

    broadcast_client_event(
        user.username,
        action="approved",
        message=f"Tài khoản của bạn đã được Admin phê duyệt ({payload.days} ngày sử dụng)!",
        extra={
            "id": notif.id,
            "type": notif.type,
            "created_at": notif.created_at.isoformat() if notif.created_at else datetime.utcnow().isoformat(),
            "days": payload.days,
            "expired_at": user.expired_at.isoformat(),
            "access_token": token
        }
    )

    logger.info(f"Approved user {user.username} for {payload.days} days")
    return {
        "message": f"User {user.username} approved for {payload.days} days",
        "expired_at": user.expired_at.isoformat()
    }


@router.put("/users/{user_id}/extend")
async def extend_user(
    user_id: int,
    payload: ExtendDaysPayload,
    db: Session = Depends(get_db)
):
    """Gia hạn thêm số ngày sử dụng."""
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    base = user.expired_at if user.expired_at and user.expired_at > datetime.utcnow() else datetime.utcnow()
    user.expired_at = base + timedelta(days=payload.days)

    notif = SystemNotification(
        user_id=user.id,
        type="LICENSE_EXTENDED",
        target="user",
        message=f"Tài khoản của bạn đã được gia hạn thêm +{payload.days} ngày sử dụng!"
    )
    db.add(notif)
    db.commit()

    broadcast_client_event(
        user.username,
        action="extended",
        message=f"Tài khoản của bạn đã được gia hạn thêm +{payload.days} ngày!",
        extra={
            "id": notif.id,
            "type": notif.type,
            "created_at": notif.created_at.isoformat() if notif.created_at else datetime.utcnow().isoformat(),
            "days_added": payload.days,
            "new_expired_at": user.expired_at.isoformat()
        }
    )

    return {
        "message": f"Extended {payload.days} days for {user.username}",
        "new_expired_at": user.expired_at.isoformat()
    }


@router.put("/users/{user_id}/ban")
async def ban_user(user_id: int, db: Session = Depends(get_db)):
    """Khóa tài khoản vĩnh viễn."""
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    user.status = "banned"

    notif = SystemNotification(
        user_id=user.id,
        type="ACCOUNT_ALERT",
        target="user",
        message="Tài khoản của bạn đã bị KHÓA bởi Quản trị viên hệ thống!"
    )
    db.add(notif)
    db.commit()

    broadcast_client_event(
        user.username,
        action="banned",
        message="Tài khoản của bạn đã bị KHÓA bởi quản trị viên hệ thống!",
        extra={
            "id": notif.id,
            "type": notif.type,
            "created_at": notif.created_at.isoformat() if notif.created_at else datetime.utcnow().isoformat()
        }
    )

    return {"message": f"User {user.username} banned"}


@router.put("/users/{user_id}/unban")
async def unban_user(user_id: int, db: Session = Depends(get_db)):
    """Mở khóa tài khoản."""
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    user.status = "approved"

    notif = SystemNotification(
        user_id=user.id,
        type="ACCOUNT_ALERT",
        target="user",
        message="Tài khoản của bạn đã được MỞ KHÓA bởi Admin!"
    )
    db.add(notif)
    db.commit()

    broadcast_client_event(
        user.username,
        action="unbanned",
        message="Tài khoản của bạn đã được MỞ KHÓA bởi Admin!",
        extra={
            "id": notif.id,
            "type": notif.type,
            "created_at": notif.created_at.isoformat() if notif.created_at else datetime.utcnow().isoformat()
        }
    )

    return {"message": f"User {user.username} unbanned"}


@router.delete("/users/{user_id}")
async def delete_user(user_id: int, db: Session = Depends(get_db)):
    """Xóa tài khoản người dùng khỏi hệ thống."""
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    if user.username == settings.ADMIN_USERNAME or user.role == "admin":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Không thể xóa tài khoản Quản trị viên (Admin) gốc"
        )

    username = user.username

    # Xóa các thông báo hệ thống liên quan đến user này trước để tránh khóa ForeignKey
    db.query(SystemNotification).filter(SystemNotification.user_id == user_id).delete(synchronize_session=False)

    db.delete(user)
    db.commit()

    broadcast_client_event(
        username,
        action="deleted",
        message="Tài khoản của bạn đã bị XÓA khỏi hệ thống bởi Admin!"
    )

    logger.info(f"Admin deleted user: {username} (ID: #{user_id})")
    return {"message": f"User {username} deleted"}


@router.put("/users/{user_id}/reject")
async def reject_user(user_id: int, db: Session = Depends(get_db)):
    """Từ chối đơn đăng ký."""
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    user.status = "rejected"
    db.commit()

    broadcast_client_event(
        user.username,
        action="rejected",
        message="Đơn đăng ký tài khoản của bạn đã bị từ chối."
    )

    return {"message": f"User {user.username} rejected"}


@router.delete("/users/{user_id}/hwid")
async def reset_hwid(
    user_id: int,
    payload: ResetHwidPayload,
    db: Session = Depends(get_db)
):
    """Reset HWID — cho phép user đăng nhập trên máy mới."""
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    user.hwid = None

    notif = SystemNotification(
        user_id=user.id,
        type="SYSTEM_UPDATE",
        target="user",
        message="Mã máy HWID của bạn đã được đặt lại thành công bởi Admin."
    )
    db.add(notif)
    db.commit()

    broadcast_client_event(
        user.username,
        action="hwid_reset",
        message="HWID liên kết thiết bị của bạn đã được Reset bởi Admin.",
        extra={
            "id": notif.id,
            "type": notif.type,
            "created_at": notif.created_at.isoformat() if notif.created_at else datetime.utcnow().isoformat()
        }
    )

    logger.info(f"HWID reset for user {user.username}, reason: {payload.reason}")
    return {"message": f"HWID reset for {user.username}"}


@router.get("/stats")
async def dashboard_stats(db: Session = Depends(get_db)):
    """Thống kê tổng quan cho Admin Dashboard (chỉ tính người dùng phần mềm)."""
    user_q = db.query(User).filter(
        (User.role.notin_(["admin", "superadmin"])) | (User.role == None)
    )
    total = user_q.count()
    pending = user_q.filter(User.status == "pending").count()
    approved = user_q.filter(User.status == "approved").count()
    banned = user_q.filter(User.status == "banned").count()

    soon_expire = user_q.filter(
        User.status == "approved",
        User.expired_at <= datetime.utcnow() + timedelta(days=7),
        User.expired_at > datetime.utcnow()
    ).count()

    unread_notif = db.query(SystemNotification).filter(
        SystemNotification.is_read == False,
        SystemNotification.target.in_(["admin", "all"])
    ).count()

    return {
        "total_users": total,
        "pending": pending,
        "approved": approved,
        "banned": banned,
        "expiring_soon": soon_expire,
        "unread_notifications": unread_notif,
    }


# ─────────────── NOTIFICATIONS ───────────────

@router.get("/notifications", response_model=List[NotificationResponse])
async def list_notifications(
    unread_only: bool = False,
    target: Optional[str] = "admin",
    db: Session = Depends(get_db)
):
    query = db.query(SystemNotification)
    if target and target != "all":
        query = query.filter(SystemNotification.target.in_([target, "all"]))
    if unread_only:
        query = query.filter(SystemNotification.is_read == False)
    return query.order_by(SystemNotification.created_at.desc()).limit(100).all()


@router.put("/notifications/{notif_id}/read")
async def mark_read(notif_id: int, db: Session = Depends(get_db)):
    notif = db.query(SystemNotification).filter(SystemNotification.id == notif_id).first()
    if notif:
        notif.is_read = True
        db.commit()
    return {"marked": True}


@router.put("/notifications/read-all")
async def mark_all_read(db: Session = Depends(get_db)):
    db.query(SystemNotification).filter(
        SystemNotification.is_read == False,
        SystemNotification.target.in_(["admin", "all"])
    ).update({"is_read": True}, synchronize_session=False)
    db.commit()
    return {"marked": True}


@router.get("/notifications/stream")
async def notifications_sse():
    """SSE stream cho realtime notifications trên Web Admin."""
    queue: asyncio.Queue = asyncio.Queue(maxsize=100)
    _notification_queues.append(queue)

    async def generator():
        try:
            yield f"data: {json.dumps({'type': 'connected'})}\n\n"
            while True:
                try:
                    event = await asyncio.wait_for(queue.get(), timeout=25.0)
                    yield f"data: {json.dumps(event)}\n\n"
                except asyncio.TimeoutError:
                    yield f"data: {json.dumps({'type': 'heartbeat'})}\n\n"
        except asyncio.CancelledError:
            pass
        finally:
            _notification_queues.remove(queue)

    return StreamingResponse(
        generator(),
        media_type="text/event-stream",
        headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"}
    )


# ─────────────── ADMIN AUTH ───────────────

@router.post("/login")
async def admin_login(
    username: str,
    password: str,
    db: Session = Depends(get_db)
):
    """Đăng nhập Admin — chấp nhận Super Admin (.env) HOẶC tài khoản admin trong DB."""
    from app.core.security import create_access_token
    # 1. Super Admin từ settings (.env)
    if username == settings.ADMIN_USERNAME and password == settings.ADMIN_PASSWORD:
        token = create_access_token({"sub": username, "role": "superadmin"})
        return {"access_token": token, "token_type": "bearer", "role": "superadmin"}

    # 2. Admin trong database
    user = db.query(User).filter(User.username == username).first()
    if user and user.role in ("admin", "superadmin") and verify_password(password, user.password_hash):
        if user.status != "approved":
            raise HTTPException(status_code=403, detail="Tài khoản admin đang bị khóa hoặc chưa được duyệt")
        token = create_access_token({"sub": user.username, "role": user.role})
        return {"access_token": token, "token_type": "bearer", "role": user.role}

    raise HTTPException(status_code=401, detail="Invalid admin credentials")
