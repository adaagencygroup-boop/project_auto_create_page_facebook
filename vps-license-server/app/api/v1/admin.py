"""
admin.py — Endpoints quản trị: duyệt user, thêm/sửa/xóa, gia hạn, ban/unban, reset HWID, notifications.
"""
import asyncio
import json
import logging
import re
from datetime import datetime, timedelta
from typing import List, Optional, Dict

from fastapi import APIRouter, Depends, HTTPException, status, Request
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import verify_password, hash_password, decode_token, token_fingerprint, revoke_active_sessions
from app.core.config import settings
from app.models.user import User
from app.models.notification import SystemNotification
from app.models.user_session import UserSession
from app.models.admin_activity_log import AdminActivityLog
from app.schemas.admin_schema import (
    UserApprovePayload, ExtendDaysPayload, ResetHwidPayload,
    UserCreatePayload, UserEditPayload,
    UserResponse, NotificationResponse, BatchDeleteNotificationsPayload
)

router = APIRouter(prefix="/api/v1/admin", tags=["Admin"])
logger = logging.getLogger(__name__)


def require_superadmin(request: Request) -> Dict:
    """Dependency: Yêu cầu quyền superadmin. Trả về payload của token."""
    auth_header = request.headers.get("Authorization", "")
    if not auth_header.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Thiếu thông tin xác thực đăng nhập")
    
    token = auth_header.replace("Bearer ", "")
    try:
        payload = decode_token(token)
        role = payload.get("role")
        
        # Superadmin từ .env
        if payload.get("sub") == settings.ADMIN_USERNAME:
            return payload
        
        # Admin từ DB
        if role != "superadmin":
            raise HTTPException(
                status_code=403, 
                detail="Chỉ Super Admin mới có quyền thực hiện thao tác này"
            )
        
        return payload
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Token decode error: {e}")
        raise HTTPException(status_code=401, detail="Phiên đăng nhập đã hết hạn hoặc không hợp lệ")


def _detect_device_info(user_agent: str) -> tuple:
    """Parse User-Agent để trích xuất device type, browser, OS."""
    ua = user_agent.lower() if user_agent else ""
    
    os_name = "Unknown"
    if "windows" in ua: os_name = "Windows"
    elif "mac os" in ua or "macos" in ua: os_name = "macOS"
    elif "iphone" in ua or "ipad" in ua: os_name = "iOS"
    elif "android" in ua: os_name = "Android"
    elif "linux" in ua: os_name = "Linux"
    
    browser_name = "Unknown"
    if "edg/" in ua or "edge/" in ua: browser_name = "Edge"
    elif "chrome/" in ua and "safari/" in ua: browser_name = "Chrome"
    elif "firefox/" in ua: browser_name = "Firefox"
    elif "safari/" in ua and "chrome/" not in ua: browser_name = "Safari"
    elif "opera" in ua or "opr/" in ua: browser_name = "Opera"
    
    device_type = "Desktop"
    if "mobile" in ua or "android" in ua or "iphone" in ua or "ipad" in ua:
        device_type = "Tablet" if "tablet" in ua or "ipad" in ua else "Mobile"
    
    return device_type, browser_name, os_name


def _get_admin_from_request(request: Request, db: Session):
    """Lay thong tin admin tu token trong request."""
    auth_header = request.headers.get("Authorization", "") if request else ""
    if not auth_header.startswith("Bearer "):
        return "unknown", "unknown"
    try:
        token = auth_header.replace("Bearer ", "")
        payload = decode_token(token)
        username = payload.get("sub", "unknown")
        role = payload.get("role", "unknown")
        return username, role
    except Exception:
        return "unknown", "unknown"


def _log_activity(
    db: Session,
    admin_username: str,
    admin_role: str,
    action_type: str,
    target_username: str = None,
    target_uid: int = None,
    target_role: str = None,
    change_detail: str = None,
    result: str = "success",
    error_message: str = None,
    ip_address: str = None,
    user_agent: str = None,
    note: str = None,
):
    """Ghi log hoat dong admin vao bang admin_activity_logs."""
    try:
        log = AdminActivityLog(
            admin_username=admin_username,
            admin_role=admin_role,
            action_type=action_type,
            target_username=target_username,
            target_uid=target_uid,
            target_role=target_role,
            change_detail=change_detail,
            result=result,
            error_message=error_message,
            ip_address=ip_address,
            user_agent=user_agent,
            note=note,
            created_at=datetime.utcnow(),
        )
        db.add(log)
        db.commit()
    except Exception as e:
        logger.warning(f"Failed to write activity log: {e}")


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
        "timestamp": datetime.utcnow().isoformat() + "Z",
        **(extra or {})
    }
    for q in list(queues):
        try:
            q.put_nowait(payload)
        except Exception:
            pass


def broadcast_admin_event(event_type: str, data: dict = None):
    """Đẩy sự kiện Realtime SSE từ VPS đến Web Admin (ví dụ: USER_STATUS_CHANGE, NEW_REGISTRATION...)."""
    payload = {
        "type": event_type,
        "timestamp": datetime.utcnow().isoformat() + "Z",
        **(data or {})
    }
    for q in list(_notification_queues):
        try:
            q.put_nowait(payload)
        except Exception:
            pass



def _days_remaining(user: User) -> Optional[int]:
    if not user.expired_at:
        return None
    delta = user.expired_at - datetime.utcnow()
    total_seconds = delta.total_seconds()
    if total_seconds <= 0:
        return 0
    import math
    return max(1, math.ceil(total_seconds / 86400))


# ─────────────── USER MANAGEMENT ───────────────

def _populate_user_activity(db: Session, users: List[User]) -> List[UserResponse]:
    """Tạo danh sách UserResponse kèm thông tin is_online và last_active_at thực tế từ UserSession."""
    if not users:
        return []

    user_ids = [u.id for u in users]
    cutoff = datetime.utcnow() - timedelta(minutes=15)

    # 1. Tìm danh sách user_id có session đang active (is_active=True, logout_at=None, last_active_at >= cutoff)
    active_rows = db.query(UserSession.user_id).filter(
        UserSession.user_id.in_(user_ids),
        UserSession.is_active == True,
        UserSession.logout_at == None,
        UserSession.last_active_at >= cutoff
    ).distinct().all()
    active_set = {r[0] for r in active_rows}

    # 2. Tìm mốc thời gian hoạt động / đăng xuất / đăng nhập mới nhất của từng user (sắp xếp id giảm dần để lấy session mới nhất)
    sessions = db.query(UserSession).filter(
        UserSession.user_id.in_(user_ids)
    ).order_by(
        UserSession.user_id,
        UserSession.id.desc()
    ).all()

    last_active_map = {}
    for s in sessions:
        if s.user_id not in last_active_map:
            last_time = s.logout_at or s.last_active_at or s.login_at
            last_active_map[s.user_id] = last_time

    result = []
    for u in users:
        is_online = u.id in active_set
        last_active = last_active_map.get(u.id) or u.last_login_at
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
            last_login_at=getattr(u, 'last_login_at', None),
            last_login_ip=getattr(u, 'last_login_ip', None),
            last_hwid_reset_at=getattr(u, 'last_hwid_reset_at', None),
            is_online=is_online,
            last_active_at=last_active,
        )
        result.append(r)
    return result


@router.get("/users", response_model=List[UserResponse])
async def list_users(
    status_filter: Optional[str] = None,
    db: Session = Depends(get_db)
):
    """Lấy danh sách user người dùng thường (loại trừ admin/superadmin), tùy chọn lọc theo status."""
    now = datetime.utcnow()
    db.query(User).filter(
        User.status == "approved",
        User.expired_at != None,
        User.expired_at <= now
    ).update({"status": "expired"}, synchronize_session=False)
    # Đảm bảo luồng phê duyệt: Tài khoản thường ở trạng thái approved bắt buộc phải có expired_at
    # Nếu chưa từng được cấp expired_at -> đưa về pending để admin phê duyệt và cấp thời hạn
    db.query(User).filter(
        User.status == "approved",
        User.expired_at == None,
        (User.role.notin_(["admin", "superadmin"])) | (User.role == None)
    ).update({"status": "pending"}, synchronize_session=False)
    db.commit()

    query = db.query(User).filter(
        (User.role.notin_(["admin", "superadmin"])) | (User.role == None)
    )
    if status_filter:
        query = query.filter(User.status == status_filter)
    users = query.order_by(User.created_at.desc()).all()

    return _populate_user_activity(db, users)


@router.get("/admins", response_model=List[UserResponse])
async def list_admins(
    request: Request,
    status_filter: Optional[str] = None,
    db: Session = Depends(get_db)
):
    """Lấy danh sách các tài khoản quản trị viên (admin, superadmin)."""
    # Chỉ admin mới được xem danh sách này
    auth_header = request.headers.get("Authorization", "")
    if not auth_header.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Thiếu thông tin xác thực đăng nhập")
    
    token = auth_header.replace("Bearer ", "")
    payload = decode_token(token)
    role = payload.get("role")
    
    # Superadmin từ .env hoặc admin/superadmin từ DB đều được xem
    if payload.get("sub") != settings.ADMIN_USERNAME and role not in ("admin", "superadmin"):
        raise HTTPException(status_code=403, detail="Không có quyền truy cập")
    
    query = db.query(User).filter(User.role.in_(["admin", "superadmin"]))
    if status_filter:
        query = query.filter(User.status == status_filter)
    users = query.order_by(User.created_at.desc()).all()
    
    return _populate_user_activity(db, users)


@router.post("/users", response_model=UserResponse)
async def create_user_by_admin(
    request: Request,
    payload: UserCreatePayload,
    db: Session = Depends(get_db)
):
    """Admin tạo thủ công tài khoản người dùng hoặc admin mới."""
    # Kiểm tra quyền superadmin nếu tạo tài khoản admin/superadmin
    if payload.role in ("admin", "superadmin"):
        require_superadmin(request)
    existing = db.query(User).filter(User.username == payload.username).first()
    if existing:
        raise HTTPException(status_code=409, detail="Tên đăng nhập đã tồn tại trên hệ thống")

    # Nếu trạng thái là pending thì không cấp thời hạn cho đến khi admin phê duyệt
    if payload.status == "pending":
        expired_at = None
    else:
        expired_at = datetime.utcnow() + timedelta(days=payload.days)

    user = User(
        username=payload.username,
        password_hash=hash_password(payload.password),
        contact_info=payload.contact_info or "",
        status=payload.status,
        expired_at=expired_at,
        role=payload.role or "user",
    )
    db.add(user)
    db.commit()
    db.refresh(user)

    admin_username, admin_role = _get_admin_from_request(request, db)
    ip_address = request.client.host if request and request.client else None
    ua = request.headers.get("user-agent", "") if request else ""
    is_admin_creation = payload.role in ("admin", "superadmin")
    _log_activity(
        db, admin_username, admin_role,
        action_type="add_admin" if is_admin_creation else "create_user",
        target_username=user.username,
        target_uid=user.id,
        target_role=user.role,
        change_detail=f"Tạo mới tài khoản ({user.role}) với {payload.days} ngày",
        result="success",
        ip_address=ip_address,
        user_agent=ua,
    )

    logger.info(f"Admin created user {user.username} with role={user.role} and {payload.days} days")
    return _populate_user_activity(db, [user])[0]


@router.put("/users/{user_id}", response_model=UserResponse)
async def edit_user_by_admin(
    request: Request,
    user_id: int,
    payload: UserEditPayload,
    db: Session = Depends(get_db)
):
    """Admin chỉnh sửa thông tin tài khoản người dùng / admin."""
    # Kiểm tra quyền superadmin nếu chỉnh sửa tài khoản admin/superadmin khác
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="Không tìm thấy người dùng")

    old_status = user.status
    
    if user.role in ("admin", "superadmin"):
        require_superadmin(request)
    
    old_status = user.status
    changes = []
    if payload.username is not None and payload.username.strip() and payload.username.strip() != user.username:
        new_uname = payload.username.strip()
        if re.search(r"\s", new_uname):
            raise HTTPException(status_code=400, detail="Tên đăng nhập không được chứa khoảng trắng")
        if not (re.search(r"[a-zA-Z]", new_uname) and re.search(r"[0-9]", new_uname)):
            raise HTTPException(status_code=400, detail="Tên đăng nhập phải chứa cả chữ (a-z/A-Z) và số (0-9)")
        dup = db.query(User).filter(User.username == new_uname, User.id != user_id).first()
        if dup:
            raise HTTPException(status_code=409, detail="Tên đăng nhập đã tồn tại trên hệ thống")
        changes.append(f"tên đăng nhập ({user.username} -> {new_uname})")
        user.username = new_uname
        revoke_active_sessions(db, user.id)

    if payload.contact_info is not None and payload.contact_info != user.contact_info:
        changes.append("liên hệ")
    if payload.status is not None and payload.status != old_status:
        changes.append(f"trạng thái ({old_status} -> {payload.status})")
    if payload.role is not None and payload.role != user.role:
        changes.append(f"vai trò ({user.role} -> {payload.role})")
    if payload.password:
        changes.append("mật khẩu")
    if payload.days is not None:
        changes.append(f"hạn dùng (+{payload.days} ngày)")

    effective_status = payload.status if payload.status is not None else user.status
    if payload.days is not None:
        if effective_status == "pending":
            raise HTTPException(
                status_code=400,
                detail="Không thể cấp hoặc gia hạn thời hạn sử dụng cho tài khoản đang ở trạng thái Chờ duyệt. Vui lòng Phê duyệt tài khoản trước."
            )
        if effective_status == "rejected":
            raise HTTPException(
                status_code=400,
                detail="Không thể cấp hoặc gia hạn thời hạn sử dụng cho tài khoản đã bị từ chối."
            )

    if payload.contact_info is not None:
        user.contact_info = payload.contact_info
    if payload.status is not None:
        effective_role = payload.role if payload.role is not None else user.role
        if payload.status == "approved" and effective_role not in ("admin", "superadmin"):
            # Đảm bảo luồng Phê duyệt: Tài khoản ở trạng thái Đã duyệt bắt buộc phải có thời hạn sử dụng
            if not user.expired_at and (payload.days is None or payload.days <= 0):
                raise HTTPException(
                    status_code=400,
                    detail="Tài khoản ở trạng thái Đã duyệt bắt buộc phải có thời hạn sử dụng. Vui lòng cấp số ngày sử dụng."
                )
        elif payload.status == "pending":
            user.expired_at = None
        user.status = payload.status
        if payload.status in ("banned", "locked", "rejected"):
            revoke_active_sessions(db, user.id)
            lock_event = {
                "type": "USER_LOCKED",
                "username": user.username,
                "user_id": user.id,
                "message": "Tài khoản của bạn đã bị khóa"
            }
            for q in list(_notification_queues):
                try:
                    q.put_nowait(lock_event)
                except Exception:
                    pass
    if payload.role is not None:
        user.role = payload.role
    if payload.password:
        user.password_hash = hash_password(payload.password)
        revoke_active_sessions(db, user.id)
    if payload.days is not None and user.status != "pending":
        user.expired_at = datetime.utcnow() + timedelta(days=payload.days)
        now = datetime.utcnow()
        if user.status != "banned":
            if user.expired_at <= now:
                user.status = "expired"
            elif user.status == "expired" and user.expired_at > now:
                user.status = "approved"

    db.commit()
    db.refresh(user)

    if payload.password:
        broadcast_client_event(
            user.username,
            action="password_reset",
            message="Admin vừa đặt mật khẩu mới cho tài khoản. Vui lòng đăng nhập lại bằng mật khẩu mới.",
        )

    admin_username, admin_role = _get_admin_from_request(request, db)
    ip_address = request.client.host if request and request.client else None
    ua = request.headers.get("user-agent", "") if request else ""
    action_type = "reset_password" if (payload.password and len(changes) == 1) else "edit_user"
    _log_activity(
        db, admin_username, admin_role,
        action_type=action_type,
        target_username=user.username,
        target_uid=user.id,
        target_role=user.role,
        change_detail="Cập nhật: " + (", ".join(changes) if changes else "thông tin tài khoản"),
        result="success",
        ip_address=ip_address,
        user_agent=ua,
    )

    # Xử lý thông báo và phát sự kiện Realtime SSE theo trạng thái mới
    if user.status == "pending":
        notif = SystemNotification(
            user_id=user.id,
            type="ACCOUNT_ALERT",
            target="user",
            message="Tài khoản của bạn đã được chuyển về trạng thái CHỜ DUYỆT bởi Quản trị viên!"
        )
        db.add(notif)
        db.commit()
        broadcast_client_event(
            user.username,
            action="pending",
            message="Tài khoản của bạn đã được chuyển về trạng thái CHỜ DUYỆT bởi Quản trị viên!",
            extra={
                "id": notif.id,
                "type": notif.type,
                "status": "pending",
                "created_at": notif.created_at.isoformat() if notif.created_at else datetime.utcnow().isoformat()
            }
        )
    elif user.status == "banned":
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
            message="Tài khoản của bạn đã bị KHÓA bởi Quản trị viên hệ thống!",
            extra={
                "id": notif.id,
                "type": notif.type,
                "status": "banned",
                "created_at": notif.created_at.isoformat() if notif.created_at else datetime.utcnow().isoformat()
            }
        )
    elif user.status == "approved" and old_status != "approved":
        from app.core.security import create_access_token
        token = create_access_token(
            data={"sub": user.username, "role": user.role, "uid": user.id}
        )
        notif = SystemNotification(
            user_id=user.id,
            type="LICENSE_EXTENDED",
            target="user",
            message="Tài khoản của bạn đã được Admin phê duyệt kích hoạt!"
        )
        db.add(notif)
        db.commit()
        broadcast_client_event(
            user.username,
            action="approved",
            message="Tài khoản của bạn đã được Admin phê duyệt kích hoạt!",
            extra={
                "id": notif.id,
                "type": notif.type,
                "status": "approved",
                "created_at": notif.created_at.isoformat() if notif.created_at else datetime.utcnow().isoformat(),
                "expired_at": user.expired_at.isoformat() if user.expired_at else None,
                "access_token": token
            }
        )
    elif user.status == "expired":
        notif = SystemNotification(
            user_id=user.id,
            type="ACCOUNT_ALERT",
            target="user",
            message="Tài khoản của bạn đã hết hạn bản quyền! Vui lòng liên hệ Quản trị viên để gia hạn."
        )
        db.add(notif)
        db.commit()
        broadcast_client_event(
            user.username,
            action="expired",
            message="Tài khoản của bạn đã hết hạn bản quyền! Vui lòng liên hệ Quản trị viên để gia hạn.",
            extra={
                "id": notif.id,
                "type": notif.type,
                "status": "expired",
                "created_at": notif.created_at.isoformat() if notif.created_at else datetime.utcnow().isoformat(),
                "expired_at": user.expired_at.isoformat() if user.expired_at else None
            }
        )
    else:
        broadcast_client_event(
            user.username,
            action="updated",
            message="Admin đã cập nhật thông tin tài khoản của bạn.",
            extra={"status": user.status, "expired_at": user.expired_at.isoformat() if user.expired_at else None}
        )

    return _populate_user_activity(db, [user])[0]


@router.put("/users/{user_id}/approve")
async def approve_user(
    request: Request,
    user_id: int,
    payload: UserApprovePayload,
    db: Session = Depends(get_db)
):
    """Duyệt tài khoản và cấp số ngày sử dụng."""
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="Không tìm thấy người dùng")

    old_status = user.status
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

    admin_username, admin_role = _get_admin_from_request(request, db)
    ip_address = request.client.host if request and request.client else None
    ua = request.headers.get("user-agent", "") if request else ""
    _log_activity(
        db, admin_username, admin_role,
        action_type="approve_user",
        target_username=user.username,
        target_uid=user.id,
        change_detail=f"{old_status} -> approved (+{payload.days} ngay)",
        result="success",
        ip_address=ip_address,
        user_agent=ua,
    )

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
    request: Request,
    user_id: int,
    payload: ExtendDaysPayload,
    db: Session = Depends(get_db)
):
    """Gia hạn thêm số ngày sử dụng (hoặc trừ bớt nếu payload.days âm)."""
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="Không tìm thấy người dùng")

    # Chặn gia hạn cho người dùng chưa được phê duyệt hoặc đang bị từ chối / khóa
    if user.status == "pending":
        raise HTTPException(
            status_code=400,
            detail="Tài khoản đang ở trạng thái Chờ duyệt. Không thể gia hạn cho tài khoản chưa được phê duyệt. Vui lòng Phê duyệt tài khoản trước."
        )
    if user.status == "rejected":
        raise HTTPException(
            status_code=400,
            detail="Tài khoản đã bị từ chối không thể gia hạn. Vui lòng phê duyệt lại tài khoản trước khi cấp hạn sử dụng."
        )
    if user.status == "banned":
        raise HTTPException(
            status_code=400,
            detail="Tài khoản đang bị khóa không thể gia hạn. Vui lòng mở khóa tài khoản trước."
        )

    base = user.expired_at if user.expired_at and user.expired_at > datetime.utcnow() else datetime.utcnow()
    old_expired = user.expired_at.isoformat() if user.expired_at else None
    user.expired_at = base + timedelta(days=payload.days)

    now = datetime.utcnow()
    if user.status != "banned":
        if user.expired_at and user.expired_at <= now:
            user.status = "expired"
        elif user.status == "expired" and user.expired_at and user.expired_at > now:
            user.status = "approved"

    if user.status == "expired":
        action = "expired"
        notif_msg = f"Thời hạn tài khoản của bạn đã hết hạn do bị trừ {abs(payload.days)} ngày bởi Admin." if payload.days < 0 else "Thời hạn tài khoản của bạn đã hết hạn."
        action_msg = notif_msg
        action_text = f"Expired user {user.username}"
    elif payload.days >= 0:
        action = "extended"
        notif_msg = f"Tài khoản của bạn đã được gia hạn thêm +{payload.days} ngày sử dụng!"
        action_msg = f"Tài khoản của bạn đã được gia hạn thêm +{payload.days} ngày!"
        action_text = f"Extended {payload.days} days"
    else:
        action = "extended"
        notif_msg = f"Thời hạn tài khoản của bạn đã bị trừ {abs(payload.days)} ngày bởi Admin."
        action_msg = f"Thời hạn tài khoản của bạn đã bị trừ {abs(payload.days)} ngày bởi Admin."
        action_text = f"Deducted {abs(payload.days)} days"

    notif = SystemNotification(
        user_id=user.id,
        type="ACCOUNT_ALERT" if user.status == "expired" else "LICENSE_EXTENDED",
        target="user",
        message=notif_msg
    )
    db.add(notif)
    db.commit()

    admin_username, admin_role = _get_admin_from_request(request, db)
    ip_address = request.client.host if request and request.client else None
    ua = request.headers.get("user-agent", "") if request else ""
    _log_activity(
        db, admin_username, admin_role,
        action_type="extend_license",
        target_username=user.username,
        target_uid=user.id,
        change_detail=f"{'+' if payload.days >= 0 else ''}{payload.days} ngay (het han: {user.expired_at.strftime('%d/%m/%Y') if user.expired_at else '?'})",
        result="success",
        ip_address=ip_address,
        user_agent=ua,
    )

    broadcast_client_event(
        user.username,
        action=action,
        message=action_msg,
        extra={
            "id": notif.id,
            "type": notif.type,
            "status": user.status,
            "created_at": notif.created_at.isoformat() if notif.created_at else datetime.utcnow().isoformat(),
            "days_added": payload.days,
            "new_expired_at": user.expired_at.isoformat()
        }
    )

    logger.info(f"{action_text} for user {user.username}")
    return {
        "message": f"{action_text} for {user.username}",
        "new_expired_at": user.expired_at.isoformat(),
        "status": user.status
    }


@router.put("/users/{user_id}/ban")
async def ban_user(
    request: Request,
    user_id: int,
    db: Session = Depends(get_db)
):
    """Khóa tài khoản vĩnh viễn."""
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="Không tìm thấy người dùng")
    
    # Chi superadmin moi duoc ban admin khac
    if user.role in ("admin", "superadmin"):
        require_superadmin(request)
    
    old_status = user.status
    user.status = "banned"

    # Vô hiệu hóa phiên đăng nhập (revoke session/tokens) ngay lập tức
    revoke_active_sessions(db, user.id)

    notif = SystemNotification(
        user_id=user.id,
        type="ACCOUNT_ALERT",
        target="user",
        message="Tài khoản của bạn đã bị KHÓA bởi Quản trị viên hệ thống!"
    )
    db.add(notif)
    db.commit()

    # Bắn sự kiện Realtime SSE tới Web Admin để ngay lập tức đá người dùng về trang đăng nhập
    lock_event = {
        "type": "USER_LOCKED",
        "username": user.username,
        "user_id": user.id,
        "message": "Tài khoản của bạn đã bị khóa"
    }
    for q in list(_notification_queues):
        try:
            q.put_nowait(lock_event)
        except Exception:
            pass

    admin_username, admin_role = _get_admin_from_request(request, db)
    ip_address = request.client.host if request and request.client else None
    ua = request.headers.get("user-agent", "") if request else ""
    _log_activity(
        db, admin_username, admin_role,
        action_type="ban_user",
        target_username=user.username,
        target_uid=user.id,
        target_role=user.role,
        change_detail=f"{old_status} -> banned",
        result="success",
        ip_address=ip_address,
        user_agent=ua,
    )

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
async def unban_user(
    request: Request,
    user_id: int,
    db: Session = Depends(get_db)
):
    """Mở khóa tài khoản: Khôi phục về đúng trạng thái ban đầu trước khi bị khóa (pending/approved/expired/rejected)."""
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="Không tìm thấy người dùng")
    
    # Chi superadmin moi duoc unban admin khac
    if user.role in ("admin", "superadmin"):
        require_superadmin(request)
    
    old_status = user.status
    target_status = None

    # Cách 1: Tận dụng bảng admin_activity_logs có sẵn để lấy trạng thái trước khi bị ban
    log = db.query(AdminActivityLog).filter(
        AdminActivityLog.target_uid == user.id,
        AdminActivityLog.action_type == "ban_user"
    ).order_by(AdminActivityLog.created_at.desc()).first()
    if log and "->" in (log.change_detail or ""):
        cand = log.change_detail.split("->")[0].strip()
        if cand in ("pending", "approved", "rejected", "expired"):
            target_status = cand

    # Cách 2: Suy luận từ trường expired_at sẵn có nếu không tìm thấy log phù hợp
    if not target_status or target_status == "banned":
        if user.role in ("admin", "superadmin"):
            target_status = "approved"
        elif not user.expired_at:
            target_status = "pending"
        elif user.expired_at <= datetime.utcnow():
            target_status = "expired"
        else:
            target_status = "approved"

    # Đảm bảo luồng Phê duyệt cho user thông thường:
    # Tài khoản người dùng thường chỉ được phép ở trạng thái approved nếu đã có expired_at hợp lệ
    if target_status == "approved" and user.role not in ("admin", "superadmin"):
        if not user.expired_at:
            target_status = "pending"
        elif user.expired_at <= datetime.utcnow():
            target_status = "expired"

    user.status = target_status

    status_name_vi = {
        "pending": "Chờ duyệt",
        "approved": "Đã duyệt",
        "rejected": "Bị từ chối",
        "expired": "Hết hạn",
    }.get(target_status, target_status)

    notif = SystemNotification(
        user_id=user.id,
        type="ACCOUNT_ALERT",
        target="user",
        message=f"Tài khoản của bạn đã được MỞ KHÓA bởi Admin! Trạng thái hiện tại: {status_name_vi}"
    )
    db.add(notif)
    db.commit()

    admin_username, admin_role = _get_admin_from_request(request, db)
    ip_address = request.client.host if request and request.client else None
    ua = request.headers.get("user-agent", "") if request else ""
    _log_activity(
        db, admin_username, admin_role,
        action_type="unban_user",
        target_username=user.username,
        target_uid=user.id,
        change_detail=f"{old_status} -> {target_status} (mo khoa)",
        result="success",
        ip_address=ip_address,
        user_agent=ua,
    )

    broadcast_client_event(
        user.username,
        action="unbanned",
        message=f"Tài khoản của bạn đã được MỞ KHÓA bởi Admin! Trạng thái: {status_name_vi}",
        extra={
            "id": notif.id,
            "type": notif.type,
            "status": target_status,
            "created_at": notif.created_at.isoformat() if notif.created_at else datetime.utcnow().isoformat()
        }
    )

    return {"message": f"User {user.username} unbanned", "status": target_status}


@router.delete("/users/{user_id}")
async def delete_user(
    request: Request,
    user_id: int,
    db: Session = Depends(get_db)
):
    """Xóa tài khoản người dùng khỏi hệ thống."""
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="Không tìm thấy người dùng")

    # Chi superadmin moi duoc xoa tai khoan admin
    if user.role in ("admin", "superadmin"):
        require_superadmin(request)
    
    # Khong cho xoa superadmin tu .env
    if user.username == settings.ADMIN_USERNAME:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Không thể xóa tài khoản Super Admin gốc"
        )

    username = user.username
    uid = user.id
    role = user.role

    # Xoa cac thong bao he thong va session lien quan den user nay truoc de tranh khoa ForeignKey
    db.query(SystemNotification).filter(SystemNotification.user_id == user_id).delete(synchronize_session=False)
    db.query(UserSession).filter(UserSession.user_id == user_id).delete(synchronize_session=False)

    db.delete(user)
    db.commit()

    admin_username, admin_role = _get_admin_from_request(request, db)
    ip_address = request.client.host if request and request.client else None
    ua = request.headers.get("user-agent", "") if request else ""
    _log_activity(
        db, admin_username, admin_role,
        action_type="delete_user",
        target_username=username,
        target_uid=uid,
        target_role=role,
        change_detail=f"Da xoa tai khoan #{uid} khoi he thong",
        result="success",
        ip_address=ip_address,
        user_agent=ua,
    )

    broadcast_client_event(
        username,
        action="deleted",
        message="Tai khoan cua ban da bi XOA khoi he thong boi Admin!"
    )

    logger.info(f"Admin deleted user: {username} (ID: #{user_id})")
    return {"message": f"User {username} deleted"}


@router.put("/users/{user_id}/reject")
async def reject_user(request: Request, user_id: int, db: Session = Depends(get_db)):
    """Tu choi don dang ky."""
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="Không tìm thấy người dùng")
    old_status = user.status
    user.status = "rejected"
    revoke_active_sessions(db, user.id)
    db.commit()

    admin_username, admin_role = _get_admin_from_request(request, db)
    ip_address = request.client.host if request and request.client else None
    ua = request.headers.get("user-agent", "") if request else ""
    _log_activity(
        db, admin_username, admin_role,
        action_type="reject_user",
        target_username=user.username,
        target_uid=user.id,
        change_detail=f"{old_status} -> rejected",
        result="success",
        ip_address=ip_address,
        user_agent=ua,
    )

    broadcast_client_event(
        user.username,
        action="rejected",
        message="Don dang ky tai khoan cua ban da bi tu choi."
    )

    return {"message": f"User {user.username} rejected"}


@router.delete("/users/{user_id}/hwid")
async def reset_hwid(
    request: Request,
    user_id: int,
    payload: ResetHwidPayload,
    db: Session = Depends(get_db)
):
    """Reset HWID — cho phép user đăng nhập trên máy mới."""
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="Không tìm thấy người dùng")
    old_hwid_snippet = (user.hwid[:10] + "...") if user.hwid else "(none)"
    user.hwid = None
    now = datetime.utcnow()
    user.last_hwid_reset_at = now
    revoke_active_sessions(db, user.id, now)

    notif = SystemNotification(
        user_id=user.id,
        type="SYSTEM_UPDATE",
        target="user",
        message="Mã máy HWID của bạn đã được đặt lại thành công bởi Admin."
    )
    db.add(notif)

    # Thêm thông báo cho Admin
    admin_notif = SystemNotification(
        user_id=user.id,
        type="RESET_HWID",
        target="admin",
        message=f"Đã Reset HWID cho người dùng: {user.username}"
    )
    db.add(admin_notif)
    db.commit()

    # Bắn thông báo Realtime SSE cho Web Admin
    try:
        notif_data = {
            "type": "RESET_HWID",
            "id": admin_notif.id,
            "user_id": user.id,
            "username": user.username,
            "message": admin_notif.message,
            "created_at": admin_notif.created_at.isoformat() if admin_notif.created_at else now.isoformat()
        }
        for q in list(_notification_queues):
            try:
                q.put_nowait(notif_data)
            except Exception:
                pass
    except Exception:
        pass

    admin_username, admin_role = _get_admin_from_request(request, db)
    ip_address = request.client.host if request and request.client else None
    ua = request.headers.get("user-agent", "") if request else ""
    _log_activity(
        db, admin_username, admin_role,
        action_type="reset_hwid",
        target_username=user.username,
        target_uid=user.id,
        change_detail=f"{old_hwid_snippet} -> Dat lai (Moi)",
        result="success",
        ip_address=ip_address,
        user_agent=ua,
        note=payload.reason if payload.reason else None,
    )

    broadcast_client_event(
        user.username,
        action="hwid_reset",
        message="Mã máy HWID liên kết thiết bị của bạn đã được Reset bởi Admin. Vui lòng đăng nhập lại!",
        extra={
            "id": notif.id,
            "type": notif.type,
            "hwid": None,
            "created_at": notif.created_at.isoformat() if notif.created_at else datetime.utcnow().isoformat()
        }
    )

    logger.info(f"HWID reset for user {user.username}, reason: {payload.reason}")
    return {
        "message": f"HWID reset for {user.username}",
        "last_hwid_reset_at": (user.last_hwid_reset_at.isoformat() + "Z") if user.last_hwid_reset_at else None,
    }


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
    expired = user_q.filter(User.status == "expired").count()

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
        "expired": expired,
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


@router.delete("/notifications/{notif_id}")
async def delete_notification(notif_id: int, db: Session = Depends(get_db)):
    notif = db.query(SystemNotification).filter(SystemNotification.id == notif_id).first()
    if not notif:
        raise HTTPException(status_code=404, detail="Không tìm thấy thông báo")
    db.delete(notif)
    db.commit()
    return {"deleted": True, "id": notif_id}


@router.post("/notifications/batch-delete")
async def batch_delete_notifications(payload: BatchDeleteNotificationsPayload, db: Session = Depends(get_db)):
    if not payload.ids:
        return {"deleted_count": 0}
    deleted = db.query(SystemNotification).filter(SystemNotification.id.in_(payload.ids)).delete(synchronize_session=False)
    db.commit()
    return {"deleted_count": deleted}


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
    request: Request = None,
    db: Session = Depends(get_db)
):
    """Đăng nhập Admin — chấp nhận Super Admin (.env) HOẶC tài khoản admin trong DB."""
    from app.core.security import create_access_token
    
    # 1. Super Admin từ settings (.env)
    if username == settings.ADMIN_USERNAME and password == settings.ADMIN_PASSWORD:
        token = create_access_token({"sub": username, "role": "superadmin"})
        
        user = db.query(User).filter(User.username == username).first()
        if not user:
            user = User(
                username=username,
                password_hash=hash_password(password),
                contact_info="root@fbtool.internal",
                role="superadmin",
                status="approved",
                created_at=datetime.utcnow(),
            )
            db.add(user)
            db.commit()
            db.refresh(user)

        user_agent = request.headers.get("user-agent", "") if request else ""
        device_type, browser, os_name = _detect_device_info(user_agent)
        ip_address = request.client.host if request and request.client else None

        now = datetime.utcnow()
        db.query(UserSession).filter(
            UserSession.user_id == user.id,
            UserSession.is_active == True,
            UserSession.logout_at == None,
            UserSession.device_type == device_type,
            UserSession.browser == browser
        ).update({"is_active": False, "logout_at": now, "last_active_at": now}, synchronize_session=False)

        session = UserSession(
            user_id=user.id,
            ip_address=ip_address,
            device_type=device_type,
            browser=browser,
            os=os_name,
            user_agent=user_agent,
            login_at=now,
            last_active_at=now,
            is_active=True,
            token_hash=token_fingerprint(token),
        )
        db.add(session)
        user.last_login_at = now
        user.last_login_ip = ip_address
        db.commit()

        _log_activity(
            db, username, "superadmin",
            action_type="login",
            change_detail=f"IP: {ip_address} ({device_type} / {browser} / {os_name})",
            result="success",
            ip_address=ip_address,
            user_agent=user_agent,
        )

        logger.info(f"SuperAdmin login from: {username}, IP={ip_address}, Device={device_type}")
        return {"access_token": token, "token_type": "bearer", "role": "superadmin"}

    # 2. Admin trong database
    user = db.query(User).filter(User.username == username).first()
    if user and user.role in ("admin", "superadmin") and verify_password(password, user.password_hash):
        if user.status in ("banned", "locked", "rejected"):
            raise HTTPException(status_code=403, detail="Tài khoản của bạn đã bị khóa")
        if user.status != "approved":
            raise HTTPException(status_code=403, detail="Tài khoản admin đang bị khóa hoặc chưa được duyệt")
        
        token = create_access_token({"sub": user.username, "role": user.role})
        
        # Tạo session record cho admin
        user_agent = request.headers.get("user-agent", "") if request else ""
        device_type, browser, os = _detect_device_info(user_agent)
        ip_address = request.client.host if request and request.client else None
        
        now = datetime.utcnow()
        db.query(UserSession).filter(
            UserSession.user_id == user.id,
            UserSession.is_active == True,
            UserSession.logout_at == None,
            UserSession.device_type == device_type,
            UserSession.browser == browser
        ).update({"is_active": False, "logout_at": now, "last_active_at": now}, synchronize_session=False)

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
            token_hash=token_fingerprint(token),
        )
        db.add(session)
        
        # Cap nhat last_login fields
        user.last_login_at = now
        user.last_login_ip = ip_address
        
        db.commit()

        _log_activity(
            db, user.username, user.role,
            action_type="login",
            change_detail=f"IP: {ip_address} ({device_type} / {browser} / {os})",
            result="success",
            ip_address=ip_address,
            user_agent=user_agent,
        )
        
        logger.info(f"Admin login: {user.username}, IP={ip_address}, Device={device_type}")
        
        return {"access_token": token, "token_type": "bearer", "role": user.role}

    raise HTTPException(status_code=401, detail="Tài khoản hoặc mật khẩu quản trị viên không chính xác")


@router.get("/me")
async def get_current_admin(
    request: Request,
    db: Session = Depends(get_db)
):
    """Lấy thông tin admin hiện tại từ token."""
    from app.core.security import decode_token
    
    auth_header = request.headers.get("Authorization", "")
    if not auth_header.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Thiếu thông tin xác thực đăng nhập")
    
    token = auth_header.replace("Bearer ", "")
    try:
        payload = decode_token(token)
        username = payload.get("sub")
        role = payload.get("role")
        
        if not username:
            raise HTTPException(status_code=401, detail="Phiên đăng nhập không hợp lệ")
        
        # 1. Lấy thông tin từ database trước
        user = db.query(User).filter(User.username == username).first()
        if user:
            if user.status in ("banned", "locked", "rejected"):
                raise HTTPException(status_code=403, detail="Tài khoản của bạn đã bị khóa")
            return {
                "id": user.id,
                "username": user.username,
                "role": user.role,
                "contact_info": user.contact_info or ("root@fbtool.internal" if user.role == "superadmin" else ""),
                "status": user.status or "approved",
                "created_at": (user.created_at.isoformat() + "Z") if user.created_at else None,
                "last_login_at": (user.last_login_at.isoformat() + "Z") if user.last_login_at else None,
                "last_login_ip": user.last_login_ip,
            }

        # 2. Nếu là superadmin từ .env nhưng chưa có trong DB thì tạo
        if username == settings.ADMIN_USERNAME:
            now = datetime.utcnow()
            new_admin = User(
                username=username,
                password_hash=hash_password(settings.ADMIN_PASSWORD),
                contact_info="root@fbtool.internal",
                role="superadmin",
                status="approved",
                created_at=now,
            )
            db.add(new_admin)
            db.commit()
            db.refresh(new_admin)
            return {
                "id": new_admin.id,
                "username": new_admin.username,
                "role": new_admin.role,
                "contact_info": new_admin.contact_info,
                "status": new_admin.status,
                "created_at": (new_admin.created_at.isoformat() + "Z") if new_admin.created_at else None,
                "last_login_at": None,
                "last_login_ip": None,
            }
        
        raise HTTPException(status_code=404, detail="Không tìm thấy người dùng")
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error getting current admin: {e}")
        raise HTTPException(status_code=401, detail="Phiên đăng nhập đã hết hạn hoặc không hợp lệ")


# ─────────────── ACTIVITY LOGS ───────────────

@router.get("/activity-logs")
async def list_activity_logs(
    request: Request,
    skip: int = 0,
    limit: int = 200,
    db: Session = Depends(get_db)
):
    """Lay danh sach nhat ky hoat dong admin (admin_activity_logs)."""
    auth_header = request.headers.get("Authorization", "")
    if not auth_header.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Thiếu thông tin xác thực đăng nhập")

    logs = (
        db.query(AdminActivityLog)
        .order_by(AdminActivityLog.created_at.desc())
        .offset(skip)
        .limit(limit)
        .all()
    )

    result = []
    for log in logs:
        result.append({
            "id": log.id,
            "admin_username": log.admin_username,
            "admin_role": log.admin_role or "unknown",
            "action_type": log.action_type,
            "target_username": log.target_username,
            "target_uid": log.target_uid,
            "target_role": log.target_role,
            "change_detail": log.change_detail,
            "result": log.result,
            "error_message": log.error_message,
            "ip_address": log.ip_address,
            "user_agent": log.user_agent,
            "note": log.note,
            "created_at": (log.created_at.isoformat() + "Z") if log.created_at else None,
        })

    return result
