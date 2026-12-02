"""
routes.py
Local API routes chạy tại http://127.0.0.1:28129
Nhận lệnh từ Desktop UI và điều phối các tác vụ automation.
"""
import asyncio
import base64
import csv
import io
import json
import logging
import os
import threading
import time
from datetime import timezone
from concurrent.futures import ThreadPoolExecutor
from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException, BackgroundTasks, Request
from fastapi.responses import StreamingResponse
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.database.local_db import get_db, AccountRepo, PageRepo, SettingRepo, init_db
from app.database.encryption import encrypt, decrypt
from app.utils.hwid_collector import get_hwid
from app.utils.paths import get_profile_path, PROFILES_DIR
from app.utils.profile_storage import delete_profiles_by_uid
from app.utils.facebook_profile_status import check_profile_status
from app.local_api.sse_broadcaster import broadcast, event_stream

logger = logging.getLogger(__name__)
router = APIRouter()
executor = ThreadPoolExecutor(max_workers=10)

HWID = get_hwid()


# ─────────────────────── HELPER: OWNER SCOPE ────────────────────────────

def get_owner_username(request: Optional[Request] = None, explicit_owner: Optional[str] = None) -> Optional[str]:
    """
    Trích xuất tên người dùng (owner_username) từ:
    1. Tham số explicit_owner
    2. Header 'X-Owner-Username' / 'x-owner-username'
    3. Query parameter 'owner_username'
    4. Header 'Authorization: Bearer <jwt_token>' (decode payload lấy sub/username)
    """
    if explicit_owner and str(explicit_owner).strip():
        return str(explicit_owner).strip()

    if request is not None and isinstance(request, Request):
        try:
            hdr = request.headers.get("x-owner-username") or request.headers.get("X-Owner-Username")
            if hdr and hdr.strip():
                return hdr.strip()
        except Exception:
            pass

        try:
            q_owner = request.query_params.get("owner_username")
            if q_owner and q_owner.strip():
                return q_owner.strip()
        except Exception:
            pass

        try:
            auth_hdr = request.headers.get("authorization") or request.headers.get("Authorization")
            if auth_hdr and auth_hdr.startswith("Bearer "):
                token = auth_hdr[7:].strip()
                parts = token.split(".")
                if len(parts) >= 2:
                    payload_b64 = parts[1]
                    payload_b64 += "=" * ((4 - len(payload_b64) % 4) % 4)
                    payload_json = base64.b64decode(payload_b64).decode("utf-8")
                    payload = json.loads(payload_json)
                    user = payload.get("username") or payload.get("sub")
                    if user and str(user).strip():
                        return str(user).strip()
        except Exception:
            pass

    return None


_license_cache = {}
_license_cache_lock = threading.Lock()

def check_user_license_valid(owner: Optional[str]) -> bool:
    """
    Kiểm tra nhanh tính hợp lệ của bản quyền user qua VPS server.
    Trả về True nếu còn hạn (hoặc dev mode), False nếu đã hết hạn hoặc bị khóa.
    Có TTL cache 10s để tối ưu hiệu năng không làm nghẽn mạng khi nhiều luồng cùng gọi.
    """
    if not owner or not str(owner).strip():
        return True
    owner_str = str(owner).strip()
    now_ts = time.time()
    with _license_cache_lock:
        if owner_str in _license_cache:
            res, expire_time = _license_cache[owner_str]
            if now_ts < expire_time:
                return res

    try:
        import urllib.request, urllib.parse
        from datetime import datetime
        vps_url = os.getenv("VPS_LICENSE_URL", "http://localhost:8000")
        url = f"{vps_url}/api/v1/auth/me?username={urllib.parse.quote(owner_str)}"
        req = urllib.request.Request(url)
        with urllib.request.urlopen(req, timeout=3) as resp:
            data = json.loads(resp.read().decode())
            status = data.get("status")
            if status in ("expired", "banned", "locked", "rejected"):
                with _license_cache_lock:
                    _license_cache[owner_str] = (False, now_ts + 5)
                return False
            exp = data.get("expired_at")
            if exp:
                try:
                    exp_dt = datetime.fromisoformat(exp.replace("Z", "+00:00"))
                    now_dt = datetime.now(timezone.utc)
                    if now_dt > exp_dt:
                        with _license_cache_lock:
                            _license_cache[owner_str] = (False, now_ts + 5)
                        return False
                except Exception:
                    pass
            with _license_cache_lock:
                _license_cache[owner_str] = (True, now_ts + 10)
            return True
    except Exception as e:
        logger.debug(f"VPS license verification bypassed for {owner}: {e}")
        return True


# ─────────────────────── SCHEMAS ────────────────────────────

class AccountImportItem(BaseModel):
    uid: str
    password: str = ""
    two_fa: Optional[str] = None
    twofa_secret: Optional[str] = None
    cookie: Optional[str] = None
    token: Optional[str] = None
    email: Optional[str] = None
    pass_mail: Optional[str] = None
    passmail: Optional[str] = None
    mail_recovery: Optional[str] = None
    mailkhoiphuc: Optional[str] = None
    token_hotmail: Optional[str] = None
    tokenhotmail: Optional[str] = None
    client_id: Optional[str] = None
    clientId: Optional[str] = None
    proxy: Optional[str] = None
    owner_username: Optional[str] = None


class ImportRequest(BaseModel):
    accounts: List[AccountImportItem]
    check_status: bool = False
    owner_username: Optional[str] = None


class LoginRequest(BaseModel):
    uids: List[str]
    threads: int = 3


class AccountStatusCheckRequest(BaseModel):
    uids: List[str]


class CreatePageItem(BaseModel):
    uid: str             # Nick sẽ dùng để tạo Page
    page_name: str
    phone: Optional[str] = None
    email: Optional[str] = None
    address: Optional[str] = None
    loop_round: Optional[int] = 1
    owner_username: Optional[str] = None


class CreatePageRequest(BaseModel):
    pages: List[CreatePageItem]
    target_admin_uid: str
    threads: int = 2
    delay_min: int = 120
    delay_max: int = 240
    repeat_count: int = 1
    country_code: str = "+84"
    batch_id: Optional[str] = None
    owner_username: Optional[str] = None


class SettingItem(BaseModel):
    key: str
    value: str


# ─────────────────────── ENDPOINTS ────────────────────────────

@router.get("/stream")
async def sse_stream():
    """SSE endpoint — Desktop UI subscribe để nhận log realtime."""
    return StreamingResponse(
        event_stream(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "X-Accel-Buffering": "no",
            "Connection": "keep-alive",
        }
    )


@router.get("/health")
async def health():
    """Health check — Desktop UI gọi sau khi khởi động để xác nhận engine sẵn sàng."""
    return {"status": "ok", "hwid": HWID[:16] + "..."}


@router.get("/hwid")
async def get_hwid_endpoint():
    """Trả về HWID của máy hiện tại."""
    return {"hwid": HWID}


# ── Import tài khoản ──

async def _check_imported_account_statuses(uids: List[str], owner_username: Optional[str] = None):
    """Check only successfully imported UIDs after the import response is sent."""
    from app.database.local_db import SessionLocal

    db = SessionLocal()
    semaphore = asyncio.Semaphore(2)
    checked = 0
    live = 0
    die = 0
    unknown = 0
    try:
        accounts_by_uid = {
            account.uid: account
            for account in AccountRepo.get_all(db, owner_username=owner_username)
        }

        async def check(uid: str):
            async with semaphore:
                account = accounts_by_uid.get(uid)
                if not account:
                    return uid, "die"
                try:
                    return uid, await asyncio.to_thread(check_profile_status, uid)
                except Exception as exc:
                    logger.warning(f"[{uid}] Profile status check failed: {exc}")
                    return uid, "die"

        for start in range(0, len(uids), 20):
            batch = dict(await asyncio.gather(*(check(uid) for uid in uids[start:start + 20])))
            if owner_username:
                AccountRepo.update_profile_statuses(db, batch, owner_username=owner_username)
            else:
                AccountRepo.update_profile_statuses(db, batch)
            checked += len(batch)
            live += sum(status == "live" for status in batch.values())
            die += sum(status == "die" for status in batch.values())
            broadcast(
                "info", f"Đã kiểm tra Live/Die sau import: {checked}/{len(uids)} UID",
                extra={"event": "account_statuses_updated", "statuses": batch},
            )

        broadcast("success", f"Hoàn tất kiểm tra sau import: {live} Live, {die} Die, {unknown} chưa xác định")
    except Exception as exc:
        logger.exception(f"Import status check stopped: {exc}")
        broadcast("error", f"Kiểm tra Live/Die sau import bị gián đoạn sau {checked}/{len(uids)} UID")
    finally:
        db.close()


@router.post("/accounts/import")
async def import_accounts(req: ImportRequest, background_tasks: BackgroundTasks, request: Request = None, db: Session = Depends(get_db)):
    """Nhập danh sách tài khoản Facebook vào local DB (mã hóa pass/2fa) theo owner_username."""
    if len(req.accounts) > 100:
        raise HTTPException(status_code=400, detail="Mỗi lần import cho phép tối đa 100 tài khoản.")

    owner = get_owner_username(request, req.owner_username)
    imported = 0
    imported_uids = []
    errors = []

    for item in req.accounts:
        try:
            item_owner = item.owner_username or owner
            profile_path = get_profile_path(item.uid)

            two_fa_val = item.two_fa or item.twofa_secret
            pass_mail_val = item.pass_mail or item.passmail
            mail_rec_val = item.mail_recovery or item.mailkhoiphuc
            token_hot_val = item.token_hotmail or item.tokenhotmail
            client_id_val = item.client_id or item.clientId

            data = {
                "owner_username": item_owner,
                "uid": item.uid,
                "password": encrypt(item.password, HWID) if item.password else "",
                "two_fa": encrypt(two_fa_val, HWID) if two_fa_val else None,
                "cookie": item.cookie,
                "token": item.token,
                "email": item.email,
                "pass_mail": encrypt(pass_mail_val, HWID) if pass_mail_val else None,
                "mail_recovery": mail_rec_val,
                "token_hotmail": token_hot_val,
                "client_id": client_id_val,
                "proxy": item.proxy,
                "profile_path": profile_path,
                "login_status": "not_logged_in",
            }
            if item_owner:
                AccountRepo.upsert(db, data, owner_username=item_owner)
            else:
                AccountRepo.upsert(db, data)
            imported += 1
            imported_uids.append(item.uid)

        except Exception as e:
            try:
                db.rollback()
            except Exception:
                pass
            logger.error(f"Import failed for UID {item.uid}: {e}")
            errors.append({"uid": item.uid, "error": str(e)})

    broadcast("success", f"✅ Đã import {imported} tài khoản đầy đủ trường vào database")
    unique_imported_uids = list(dict.fromkeys(imported_uids))
    if req.check_status and unique_imported_uids:
        background_tasks.add_task(_check_imported_account_statuses, unique_imported_uids, owner_username=owner)
        broadcast("info", f"Đang kiểm tra Live/Die sau import cho {len(unique_imported_uids)} UID")
    return {"imported": imported, "errors": errors, "checking": len(unique_imported_uids) if req.check_status else 0}


@router.get("/accounts")
async def list_accounts(request: Request = None, owner_username: Optional[str] = None, db: Session = Depends(get_db)):
    """Lấy danh sách tất cả tài khoản với đầy đủ dữ liệu giải mã theo tài khoản người dùng."""
    owner = get_owner_username(request, owner_username)
    accounts = AccountRepo.get_all(db, owner_username=owner)
    result = []
    for a in accounts:
        password_plain = ""
        two_fa_plain = ""
        pass_mail_plain = ""

        if a.password:
            try:
                password_plain = decrypt(a.password, HWID)
            except Exception:
                password_plain = ""
        if a.two_fa:
            try:
                two_fa_plain = decrypt(a.two_fa, HWID)
            except Exception:
                two_fa_plain = ""
        if a.pass_mail:
            try:
                pass_mail_plain = decrypt(a.pass_mail, HWID)
            except Exception:
                pass_mail_plain = ""

        result.append({
            "id": a.id,
            "owner_username": a.owner_username,
            "uid": a.uid,
            "password": password_plain,
            "twofa_secret": two_fa_plain,
            "profile_name": a.profile_name,
            "email": a.email,
            "pass_mail": pass_mail_plain,
            "cookie": a.cookie,
            "token": a.token,
            "mail_recovery": a.mail_recovery,
            "token_hotmail": a.token_hotmail,
            "client_id": a.client_id,
            "proxy": a.proxy or "",
            "login_status": a.login_status,
            "status": a.status if a.status_checked_at and a.status in ("live", "die") else None,
            "last_login_at": a.last_login_at.replace(tzinfo=timezone.utc).isoformat() if a.last_login_at else None,
        })
    return result


@router.post("/accounts/check-status")
async def check_account_statuses(req: AccountStatusCheckRequest, request: Request = None, owner_username: Optional[str] = None, db: Session = Depends(get_db)):
    """Check selected saved UIDs' public Facebook profiles and persist Live/Die for current owner."""
    owner = get_owner_username(request, owner_username)
    accounts_by_uid = {account.uid: account for account in AccountRepo.get_all(db, owner_username=owner)}
    uids = list(dict.fromkeys(uid for uid in req.uids if uid in accounts_by_uid))
    semaphore = asyncio.Semaphore(2)

    async def check(uid: str):
        async with semaphore:
            return uid, await asyncio.to_thread(check_profile_status, uid)

    statuses = dict(await asyncio.gather(*(check(uid) for uid in uids)))

    if owner:
        AccountRepo.update_profile_statuses(db, statuses, owner_username=owner)
    else:
        AccountRepo.update_profile_statuses(db, statuses)
    live_count = sum(status == "live" for status in statuses.values())
    die_count = sum(status == "die" for status in statuses.values())
    broadcast("info", f"Đã kiểm tra {len(statuses)} UID: {live_count} Live, {die_count} Die, {len(statuses) - live_count - die_count} chưa xác định")
    return {"statuses": statuses, "live": live_count, "die": die_count}


# ── Single Account & Auto-login Schemas ──

class SingleAccountItem(BaseModel):
    uid: str
    password: str = ""
    two_fa: Optional[str] = None
    cookie: Optional[str] = None
    token: Optional[str] = None
    email: Optional[str] = None
    pass_mail: Optional[str] = None
    mail_recovery: Optional[str] = None
    token_hotmail: Optional[str] = None
    client_id: Optional[str] = None
    proxy: Optional[str] = None
    owner_username: Optional[str] = None


class BulkDeleteRequest(BaseModel):
    uids: List[str]
    owner_username: Optional[str] = None


class OpenBrowserRequest(BaseModel):
    uid: str


class TestProxyRequest(BaseModel):
    proxy: str


@router.post("/accounts/test-proxy")
async def test_proxy_endpoint(req: TestProxyRequest):
    """Kiểm tra kết nối Proxy (Pre-flight test) hỗ trợ giao diện người dùng."""
    from app.automation.proxy_bridge import parse_proxy, test_proxy_connectivity, ProxyFormatError, ProxyConnectionError
    if not req.proxy or not req.proxy.strip():
        raise HTTPException(status_code=400, detail="Vui lòng cung cấp chuỗi Proxy cần kiểm tra!")

    try:
        proxy_info = parse_proxy(req.proxy)
        if not proxy_info:
            raise HTTPException(status_code=400, detail="Chuỗi proxy không hợp lệ hoặc rỗng!")

        result = await asyncio.to_thread(test_proxy_connectivity, proxy_info, 12)
        return {
            "success": True,
            "host": proxy_info["host"],
            "port": proxy_info["port"],
            "has_auth": proxy_info["has_auth"],
            "egress_ip": result.get("egress_ip"),
            "message": f"Kết nối Proxy thành công! IP xuất: {result.get('egress_ip') or proxy_info['host']}"
        }
    except ProxyFormatError as e:
        raise HTTPException(status_code=400, detail=f"Định dạng Proxy không hợp lệ: {e}")
    except ProxyConnectionError as e:
        raise HTTPException(status_code=400, detail=f"Không thể kết nối qua Proxy: {e}")
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Lỗi kiểm tra Proxy: {e}")


@router.post("/accounts/single")
async def add_or_update_single_account(item: SingleAccountItem, request: Request = None, db: Session = Depends(get_db)):
    """Thêm mới hoặc cập nhật 1 tài khoản thủ công với đầy đủ 10 trường theo owner."""
    owner = get_owner_username(request, item.owner_username)
    profile_path = get_profile_path(item.uid)

    data = {
        "owner_username": owner,
        "uid": item.uid,
        "password": encrypt(item.password, HWID) if item.password else "",
        "two_fa": encrypt(item.two_fa, HWID) if item.two_fa else None,
        "cookie": item.cookie,
        "token": item.token,
        "email": item.email,
        "pass_mail": encrypt(item.pass_mail, HWID) if item.pass_mail else None,
        "mail_recovery": item.mail_recovery,
        "token_hotmail": item.token_hotmail,
        "client_id": item.client_id,
        "proxy": item.proxy,
        "profile_path": profile_path,
        "login_status": "not_logged_in",
    }
    if owner:
        account = AccountRepo.upsert(db, data, owner_username=owner)
    else:
        account = AccountRepo.upsert(db, data)
    broadcast("success", f"💾 Đã lưu thông tin tài khoản UID: {item.uid}")
    return {"success": True, "uid": account.uid}


@router.get("/accounts/{uid}")
async def get_account_detail(uid: str, request: Request = None, owner_username: Optional[str] = None, db: Session = Depends(get_db)):
    """Lấy chi tiết 1 tài khoản đầy đủ 10 trường (có giải mã pass/2fa/passmail)."""
    owner = get_owner_username(request, owner_username)
    account = AccountRepo.get_by_uid(db, uid, owner_username=owner)
    if not account:
        raise HTTPException(status_code=404, detail="Account not found")

    password_plain = ""
    two_fa_plain = ""
    pass_mail_plain = ""

    if account.password:
        try:
            password_plain = decrypt(account.password, HWID)
        except Exception:
            password_plain = ""
    if account.two_fa:
        try:
            two_fa_plain = decrypt(account.two_fa, HWID)
        except Exception:
            two_fa_plain = ""
    if account.pass_mail:
        try:
            pass_mail_plain = decrypt(account.pass_mail, HWID)
        except Exception:
            pass_mail_plain = ""

    return {
        "id": account.id,
        "owner_username": account.owner_username,
        "uid": account.uid,
        "password": password_plain,
        "two_fa": two_fa_plain,
        "cookie": account.cookie or "",
        "token": account.token or "",
        "email": account.email or "",
        "pass_mail": pass_mail_plain,
        "mail_recovery": account.mail_recovery or "",
        "token_hotmail": account.token_hotmail or "",
        "client_id": account.client_id or "",
        "proxy": account.proxy or "",
        "profile_name": account.profile_name or "",
        "login_status": account.login_status or "not_logged_in",
    }


@router.post("/accounts/bulk-delete")
async def bulk_delete_accounts(req: BulkDeleteRequest, request: Request = None, db: Session = Depends(get_db)):
    """Xóa nhiều tài khoản và các browser profile có UID tương ứng theo owner."""
    owner = get_owner_username(request, req.owner_username)
    deleted_count = 0
    deleted_profile_count = 0
    errors = []

    for uid in req.uids:
        account_exists = AccountRepo.get_by_uid(db, uid, owner_username=owner) is not None

        try:
            removed_profiles = delete_profiles_by_uid(uid)
            deleted_profile_count += len(removed_profiles)
        except (ValueError, RuntimeError) as exc:
            errors.append({"uid": uid, "error": str(exc)})
            continue

        if account_exists:
            if AccountRepo.delete(db, uid, owner_username=owner):
                deleted_count += 1
            else:
                errors.append({"uid": uid, "error": "Không thể xóa tài khoản khỏi cơ sở dữ liệu"})
        elif not removed_profiles:
            errors.append({"uid": uid, "error": "Không tìm thấy tài khoản hoặc thư mục profile"})

    broadcast("info", f"🗑️ Đã xóa {deleted_count} tài khoản khỏi danh sách")
    return {
        "deleted": deleted_count,
        "profiles_deleted": deleted_profile_count,
        "errors": errors,
    }


@router.delete("/accounts/{uid}")
async def delete_account(uid: str, request: Request = None, owner_username: Optional[str] = None, db: Session = Depends(get_db)):
    """Xóa tài khoản và folder UID tại cả hai nơi lưu browser profile theo owner."""
    owner = get_owner_username(request, owner_username)
    account_exists = AccountRepo.get_by_uid(db, uid, owner_username=owner) is not None

    try:
        deleted_profiles = delete_profiles_by_uid(uid)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    except RuntimeError as exc:
        raise HTTPException(
            status_code=500,
            detail=f"Không thể xóa folder profile của UID {uid}: {exc}",
        ) from exc

    deleted = AccountRepo.delete(db, uid, owner_username=owner) if account_exists else False
    if account_exists and not deleted:
        raise HTTPException(status_code=500, detail="Không thể xóa tài khoản khỏi cơ sở dữ liệu")
    if not deleted and not deleted_profiles:
        raise HTTPException(status_code=404, detail="Account not found")
    broadcast("info", f"🗑️ Đã xóa tài khoản và/hoặc browser profile UID: {uid}")
    return {"deleted": deleted, "profiles_deleted": deleted_profiles}


@router.post("/accounts/{uid}/sync-cookies")
async def sync_account_cookies(uid: str, db: Session = Depends(get_db)):
    """Trích xuất cookies từ Chrome đang mở hoặc từ profile SQLite để lưu vào DB."""
    from app.automation.browser_manager import _active_drivers, _active_drivers_lock, extract_cookies_as_string
    extracted = None
    with _active_drivers_lock:
        for d, info in _active_drivers.items():
            if (isinstance(info, dict) and info.get("uid") == str(uid)) or info == str(uid):
                try:
                    c = extract_cookies_as_string(d)
                    if c and "c_user=" in c:
                        extracted = c
                        break
                except Exception:
                    pass

    if extracted:
        AccountRepo.update_cookies(db, uid, extracted)
        AccountRepo.update_login_status(db, uid, "logged_in")
        broadcast("success", f"✅ Đăng nhập thành công: Đã đồng bộ cookie từ trình duyệt cho UID {uid}!", uid=uid)
        return {"success": True, "uid": uid, "source": "active_driver"}

    # Thử kiểm tra profile Chrome trên đĩa
    from app.utils.paths import get_profile_path
    import sqlite3
    profile_dir = get_profile_path(uid)
    cookie_db_path = os.path.join(profile_dir, "Default", "Network", "Cookies")
    if not os.path.exists(cookie_db_path):
        cookie_db_path = os.path.join(profile_dir, "Default", "Cookies")

    if os.path.exists(cookie_db_path):
        try:
            conn = sqlite3.connect(f"file:{cookie_db_path}?mode=ro", uri=True)
            cur = conn.cursor()
            cur.execute("SELECT name, value, host_key FROM cookies WHERE host_key LIKE '%facebook.com%'")
            rows = cur.fetchall()
            conn.close()
            found_names = [r[0] for r in rows]
            if "c_user" in found_names:
                AccountRepo.update_login_status(db, uid, "logged_in")
                broadcast("info", f"ℹ️ Profile Chrome có chứa session c_user cho UID {uid}.", uid=uid)
                return {"success": True, "uid": uid, "source": "profile_disk"}
        except Exception as e:
            logger.debug(f"Read profile cookies db error: {e}")

    return {"success": False, "uid": uid, "message": "Không tìm thấy session đang hoạt động."}


# ── Nút Auto-Login (Mở Live Chrome Browser) ──

def _watch_open_browser_login(driver, uid: str, checks: int = 150, interval: float = 2.0):
    """
    Theo dõi trong nền khi người dùng tự đăng nhập thủ công trên Chrome live.
    checks=150 * 2.0s = 300 giây (5 phút). Tự động lưu cookies và cập nhật login_status.
    """
    from app.automation.login_flow import _check_logged_in, _get_profile_name, is_checkpoint_url
    from app.automation.browser_manager import extract_cookies_as_string
    from app.database.local_db import SessionLocal, AccountRepo

    for _ in range(checks):
        time.sleep(interval)
        try:
            # Kiểm tra xem trình duyệt còn mở không
            if not getattr(driver, "window_handles", None):
                logger.info(f"[{uid}] Trình duyệt live đã được đóng.")
                return

            curr_url = ""
            try:
                curr_url = driver.current_url or ""
            except Exception:
                return

            if is_checkpoint_url(curr_url):
                db = SessionLocal()
                try:
                    AccountRepo.update_login_status(db, uid, "failed")
                finally:
                    db.close()
                broadcast("error", f"❌ Đăng nhập lỗi (checkpoint): {uid}", uid=uid)
                return

            if not _check_logged_in(driver):
                continue

            # Đã phát hiện c_user đăng nhập thành công
            profile_name = _get_profile_name(driver)
            c_str = extract_cookies_as_string(driver)

            db = SessionLocal()
            try:
                AccountRepo.update_login_status(db, uid, "logged_in", profile_name)
                if c_str and "c_user" in c_str:
                    AccountRepo.update_cookies(db, uid, c_str)
                    logger.info(f"[{uid}] Live watcher: Đã đồng bộ cookie vào DB ({len(c_str)} ký tự)")
            finally:
                db.close()

            display_name = f" — {profile_name}" if profile_name else ""
            broadcast("success", f"✅ Đăng nhập thành công: Nick {uid}{display_name} đã sẵn sàng và lưu cookie!", uid=uid)
            return

        except Exception as exc:
            logger.debug(f"[{uid}] Live watcher dừng: {exc}")
            return


def _open_live_browser_worker(uid: str):
    """Mở Chrome với profile của nick, tự động login và giữ trình duyệt chạy trên màn hình."""
    from app.automation.browser_manager import create_driver, human_sleep, get_profile_lock
    from app.database.local_db import SessionLocal, AccountRepo

    profile_lock = get_profile_lock(uid)
    acquired = profile_lock.acquire(timeout=5)
    if not acquired:
        broadcast("warning", f"⚠️ Tài khoản {uid} đang bận xử lý bởi tiến trình khác (Tạo Page / Đăng nhập), vui lòng chờ!", uid=uid)
        with _open_browser_pending_lock:
            _open_browser_pending.discard(uid)
        return

    db = SessionLocal()
    try:
        account = AccountRepo.get_by_uid(db, uid)
        if not account:
            broadcast("error", f"❌ Không tìm thấy thông tin tài khoản UID: {uid}")
            return

        broadcast("info", f"🌐 Đang mở trình duyệt Chrome cho nick: {uid}...")

        # Gọi create_driver với detach=True để giữ trình duyệt mở trên màn hình
        driver = create_driver(uid, detach=True, proxy=account.proxy if account else None, scope="live")
        driver.get("https://www.facebook.com")
        human_sleep(2.0, 3.0)

        # Nếu chưa login, thực hiện auto-login nếu có mật khẩu/cookie
        from app.automation.login_flow import _check_logged_in, _try_cookie_login, _is_2fa_required, _handle_2fa, _handle_post_login_popups, is_checkpoint_url, _get_profile_name
        from app.automation.locators import LOGIN
        from app.automation.browser_manager import wait_and_find, human_type

        attempted_login = False
        if not _check_logged_in(driver):
            if account.cookie:
                attempted_login = True
                try:
                    _try_cookie_login(driver, account.cookie)
                except Exception as cookie_error:
                    logger.warning(f"[{uid}] Cookie login attempt failed: {cookie_error}")

            if not _check_logged_in(driver) and account.password and not is_checkpoint_url(driver.current_url or ""):
                attempted_login = True
                try:
                    password_plain = decrypt(account.password, HWID)
                    email_el = wait_and_find(driver, LOGIN["email_input"], timeout=5)
                    human_type(email_el, uid)
                    pass_el = wait_and_find(driver, LOGIN["password_input"], timeout=5)
                    human_type(pass_el, password_plain)
                    human_sleep(0.5, 1.0)

                    clicked = False
                    try:
                        login_btn = wait_and_find(driver, LOGIN["login_button"], timeout=5)
                        try:
                            login_btn.click()
                            clicked = True
                        except Exception:
                            driver.execute_script("arguments[0].click();", login_btn)
                            clicked = True
                    except Exception as err:
                        logger.info(f"[{uid}] Live browser login button click note: {err}")

                    if not clicked:
                        from selenium.webdriver.common.keys import Keys
                        pass_el.send_keys(Keys.ENTER)

                    human_sleep(4.0, 6.0)

                    if _is_2fa_required(driver) and account.two_fa:
                        _handle_2fa(driver, decrypt(account.two_fa, HWID))
                except Exception as e:
                    logger.warning(f"Auto-login form attempt note: {e}")

            # Tự động đóng popup Dismiss nếu xuất hiện sau khi mở trình duyệt
            _handle_post_login_popups(driver)

        if _check_logged_in(driver):
            profile_name = _get_profile_name(driver)
            AccountRepo.update_login_status(db, uid, "logged_in", profile_name)
            from app.automation.browser_manager import extract_cookies_as_string
            c_str = extract_cookies_as_string(driver)
            if c_str and "c_user" in c_str:
                AccountRepo.update_cookies(db, uid, c_str)
                logger.info(f"[{uid}] Đã đồng bộ cookie phiên đăng nhập vào database")
            display_name = f" — {profile_name}" if profile_name else ""
            broadcast("success", f"✅ Đăng nhập thành công: Nick {uid}{display_name} đã sẵn sàng!", uid=uid)
        else:
            login_status = "failed" if attempted_login or is_checkpoint_url(driver.current_url or "") else "not_logged_in"
            AccountRepo.update_login_status(db, uid, login_status)
            broadcast("warning", f"⚠️ Trình duyệt nick {uid} đã mở. Bạn có thể tự đăng nhập trực tiếp trên Chrome, hệ thống sẽ tự động bắt cookie.")
            if not is_checkpoint_url(driver.current_url or ""):
                # Chạy watcher trong daemon thread nền để không giữ profile_lock và kết nối DB
                threading.Thread(target=_watch_open_browser_login, args=(driver, uid), daemon=True).start()

    except Exception as e:
        logger.exception(f"Lỗi mở trình duyệt cho {uid}: {e}")
        broadcast("error", f"❌ Không thể mở trình duyệt cho {uid}: {e}")
    finally:
        db.close()
        profile_lock.release()
        with _open_browser_pending_lock:
            _open_browser_pending.discard(uid)


@router.post("/tasks/open-browser")
async def open_live_browser(req: OpenBrowserRequest, background_tasks: BackgroundTasks):
    """API kích hoạt nút Auto-Login mở Chrome live cho nick."""
    uid = req.uid

    # Chống spam: Từ chối nếu nick đang bận hoặc đã có trong hàng đợi
    profile_lock = get_profile_lock(uid)
    if profile_lock.locked():
        raise HTTPException(
            status_code=409,
            detail=f"Tài khoản {uid} đang bận xử lý bởi tiến trình khác, vui lòng chờ vài giây!"
        )
    with _open_browser_pending_lock:
        if uid in _open_browser_pending:
            raise HTTPException(
                status_code=409,
                detail=f"Tài khoản {uid} đang trong hàng đợi mở trình duyệt!"
            )
        _open_browser_pending.add(uid)

    background_tasks.add_task(executor.submit, _open_live_browser_worker, req.uid)
    return {"started": True, "uid": req.uid}



# ── Đăng nhập ──

def _login_worker(uid: str, db_session):
    """Worker đăng nhập chạy trong thread pool."""
    from app.automation.login_flow import run_login
    from app.database.local_db import SessionLocal, AccountRepo
    from app.database.encryption import decrypt
    from app.automation.browser_manager import get_profile_lock

    profile_lock = get_profile_lock(uid)
    with profile_lock:
        db = SessionLocal()
        try:
            account = AccountRepo.get_by_uid(db, uid)
            if not account:
                broadcast("error", f"❌ Không tìm thấy tài khoản UID: {uid}", uid=uid)
                return

            broadcast("info", f"🔐 Đang đăng nhập UID: {uid}...", uid=uid)

            try:
                password = decrypt(account.password, HWID) if account.password else ""
            except ValueError:
                password = ""
                logger.warning(f"[{uid}] Saved password cannot be decrypted; checking existing cookie session")
            try:
                two_fa = decrypt(account.two_fa, HWID) if account.two_fa else None
            except ValueError:
                two_fa = None
                logger.warning(f"[{uid}] Saved 2FA secret cannot be decrypted")

            result = run_login(
                uid=uid,
                password=password,
                two_fa=two_fa,
                cookie=account.cookie,
                proxy=account.proxy,
            )

            if result["success"]:
                AccountRepo.update_login_status(
                    db, uid, "logged_in", result.get("profile_name", "")
                )
                broadcast("success", f"✅ Đăng nhập thành công: {uid} — {result['profile_name']}", uid=uid)
            else:
                AccountRepo.update_login_status(db, uid, "failed")
                broadcast("error", f"❌ Đăng nhập thất bại: {uid} — {result['error']}", uid=uid)

        finally:
            db.close()


@router.post("/tasks/login")
async def login_accounts(req: LoginRequest, background_tasks: BackgroundTasks, request: Request = None):
    """Bắt đầu login hàng loạt trong background thread pool."""
    owner = get_owner_username(request)
    if owner and not check_user_license_valid(owner):
        raise HTTPException(
            status_code=403,
            detail="Tài khoản của bạn đã hết hạn bản quyền! Vui lòng liên hệ Quản trị viên để gia hạn tiếp tục sử dụng."
        )
    broadcast("info", f"🚀 Bắt đầu đăng nhập {len(req.uids)} tài khoản ({req.threads} luồng)...")

    async def run():
        loop = asyncio.get_event_loop()
        tasks = []
        semaphore = asyncio.Semaphore(req.threads)

        async def login_with_semaphore(uid):
            if stop_task_requested:
                return
            if owner and not check_user_license_valid(owner):
                broadcast(
                    "warning",
                    f"🛑 Bản quyền tài khoản [{owner}] đã hết hạn! Dừng tiến trình đăng nhập để bảo vệ nick Facebook."
                )
                return
            async with semaphore:
                await loop.run_in_executor(executor, _login_worker, uid, None)

        await asyncio.gather(*[login_with_semaphore(uid) for uid in req.uids])
        broadcast("success", f"🏁 Hoàn tất đăng nhập tất cả tài khoản!")

    background_tasks.add_task(run)
    return {"started": True, "count": len(req.uids)}


# ── Bù biến cờ dừng & tạm dừng tác vụ toàn cục & Quản lý Webdriver ──
stop_task_requested = False
pause_task_requested = False
_stop_broadcasted = False
_open_browser_pending = set()
_open_browser_pending_lock = threading.Lock()
active_creator_task: Optional[asyncio.Task] = None
_active_round_queues: Optional[dict] = None
_active_round_queues_lock = threading.Lock()
_current_batch_logs: list = []
_current_batch_logs_lock = threading.Lock()
_MAX_BATCH_LOGS = 1000


def _record_batch_log(level: str, message: str, uid: Optional[str] = None, extra: Optional[dict] = None):
    from datetime import datetime
    now_iso = datetime.now(timezone.utc).isoformat()
    entry = {
        "time": now_iso,
        "timestamp": now_iso,
        "level": level,
        "type": level,
        "message": message,
        "uid": uid,
        "extra": dict(extra) if isinstance(extra, dict) else {},
    }
    with _current_batch_logs_lock:
        _current_batch_logs.append(entry)
        if len(_current_batch_logs) > _MAX_BATCH_LOGS:
            del _current_batch_logs[: len(_current_batch_logs) - _MAX_BATCH_LOGS]


def _broadcast_creator(level: str, message: str, uid: Optional[str] = None, extra: Optional[dict] = None, *, force: bool = False):
    if not force and stop_task_requested:
        return None
    _record_batch_log(level, message, uid=uid, extra=extra)
    kwargs = {}
    if uid is not None:
        kwargs["uid"] = uid
    if extra is not None:
        kwargs["extra"] = extra
    return broadcast(level, message, **kwargs)


def format_creator_error(raw_err) -> str:
    """Chuẩn hóa & Việt hóa thông báo lỗi kỹ thuật (Selenium/DB/mạng), loại bỏ Stacktrace và HTML."""
    import re
    text = str(raw_err or "").strip()
    if not text:
        return "Lỗi không xác định"

    low = text.lower()
    if "element click intercepted" in low or "is not clickable at point" in low:
        return "Không thể nhấn nút thao tác do bị phần tử khác trên giao diện Facebook che khuất."
    if "none of" in low and "locators matched" in low:
        return "Không tìm thấy nút hoặc biểu mẫu cần thao tác trên giao diện Facebook (hết thời gian chờ)."
    if "timeoutexception" in low or "timed out" in low:
        return "Quá thời gian chờ phản hồi từ Facebook hoặc trình duyệt."
    if "nosuchelementexception" in low:
        return "Không tìm thấy thành phần giao diện Facebook cần thao tác."
    if "staleelementreferenceexception" in low:
        return "Giao diện Facebook vừa thay đổi trong lúc thao tác."
    if "target window already closed" in low or "no such window" in low or "chrome not reachable" in low or "webdriverexception" in low:
        return "Trình duyệt Chrome đã bị đóng hoặc mất kết nối."
    if "invalid transaction is rolled back" in low or "pendingrollbackerror" in low:
        return "Kết nối cơ sở dữ liệu tạm thời bị gián đoạn."

    cleaned = re.split(r"(?:Stacktrace:|For documentation on this error|\(Session info:)", text, maxsplit=1)[0]
    cleaned = re.sub(r"<[^>]+>", "", cleaned)
    cleaned = re.sub(r"\s+", " ", cleaned).strip()
    return cleaned[:220] or "Lỗi không xác định"


class CreatorStopRequested(Exception):
    """Worker bị cắt bởi Dừng khẩn cấp."""


def raise_if_creator_stopped():
    if stop_task_requested:
        raise CreatorStopRequested("stopped")


def drain_active_round_queues():
    """Xóa toàn bộ page chưa chạy để worker không bốc thêm việc."""
    with _active_round_queues_lock:
        queues = _active_round_queues
        if not queues:
            return 0
        drained = 0
        for pages_list in queues.values():
            drained += len(pages_list)
            pages_list.clear()
        return drained

from app.automation.browser_manager import (
    register_active_driver,
    unregister_active_driver,
    close_all_active_drivers,
    close_scoped_active_drivers,
    close_driver_for_uid,
    get_profile_lock,
)


def wait_if_paused():
    """Chờ nếu tiến trình đang ở trạng thái Tạm dừng (Pause). Thoát ngay nếu Dừng khẩn cấp."""
    global pause_task_requested, stop_task_requested
    import time
    while pause_task_requested and not stop_task_requested:
        time.sleep(0.5)


# ── Tạo Page ──

def _create_page_worker(item: dict, target_admin_uid: str, country_code: str = "+84", owner_username: Optional[str] = None):
    """Worker tạo Page chạy trong thread pool."""
    from app.automation.browser_manager import create_driver, human_sleep, get_profile_lock, close_driver_for_uid, force_kill_driver
    from app.automation.page_flow import run_page_creation, finalize_page, clean_facebook_page_url
    from app.automation.share_admin_flow import run_share_admin
    from app.integrations.gemini_client import GeminiClient
    from app.integrations.media_downloader import generate_all_page_media
    from app.database.local_db import SessionLocal, AccountRepo, PageRepo, SettingRepo
    from app.database.encryption import decrypt

    if stop_task_requested:
        return {"success": False, "reason": "stopped"}
    wait_if_paused()
    if stop_task_requested:
        return {"success": False, "reason": "stopped"}

    owner = owner_username or item.get("owner_username")
    uid = item["uid"]
    page_name = item["page_name"]
    run_log_lines = []

    def emit_log(level, message, uid=None, extra=None):
        if stop_task_requested:
            return None
        from datetime import datetime, timedelta
        stamp = datetime.now(timezone(timedelta(hours=7))).strftime("%H:%M:%S")
        run_log_lines.append(f"[{stamp}] {message}")
        return _broadcast_creator(level, message, uid=uid, extra=extra)

    def run_log_text():
        return "\n".join(run_log_lines) or None

    emit_log("info", f"🤖 [{uid}] Bắt đầu xử lý page: '{page_name}' (Mã QG: {country_code})", uid=uid, extra={"action": "step", "page_name": page_name, "step": "Bước 1/5: Bắt đầu xử lý & kết nối nick", "subStage": "Khởi tạo môi trường", "percent": 15})

    # Tự động đóng trình duyệt Live cũ của nick (nếu có) để nhường quyền ưu tiên cho tiến trình Tạo Page
    wait_if_paused()
    if stop_task_requested:
        return {"success": False, "reason": "stopped"}
    close_driver_for_uid(uid)

    profile_lock = get_profile_lock(uid)
    profile_lock.acquire()

    db = SessionLocal()
    driver = None
    admin_name = ""
    try:
        raise_if_creator_stopped()
        account = AccountRepo.get_by_uid(db, uid, owner_username=owner) or AccountRepo.get_by_uid(db, uid)
        if not account:
            emit_log("error", f"❌ [{uid}] Không tìm thấy tài khoản", uid=uid, extra={"action": "failed", "page_name": page_name, "percent": 100})
            return {"success": False, "reason": "not_found"}

        try:
            password = decrypt(account.password, HWID) if account.password else ""
        except Exception as dec_err:
            password = account.password or ""
            logger.warning(f"[{uid}] Decrypt password fallback note: {dec_err}")

        # Log thông tin đầu vào bóc tách được
        input_phone = item.get("phone", "")
        input_email = item.get("email", "")
        input_address = item.get("address", "")
        emit_log("info", f"📋 [{uid}] Dữ liệu bóc tách: Page='{page_name}' | SĐT='{input_phone}' | Mail='{input_email}' | Địa chỉ='{input_address}' | Mã QG='{country_code}'", uid=uid)

        # ── Bước AI: Gọi Gemini ──
        wait_if_paused()
        raise_if_creator_stopped()
        gemini_key = SettingRepo.get(db, "gemini_api_key")
        gemini_model = SettingRepo.get(db, "gemini_model") or "gemini-2.5-flash"
        ai_data = {}
        if gemini_key and not stop_task_requested:
            try:
                emit_log("info", f"🧠 [{uid}] Đang gọi Gemini AI (Model: {gemini_model}) cho Page '{page_name}'...", uid=uid, extra={"action": "step", "page_name": page_name, "step": "Bước 2/5: Gemini AI đang sinh nội dung Bio & Prompt", "subStage": "Sinh nội dung AI", "percent": 35})
                client = GeminiClient(gemini_key)
                ai_data = client.generate_page_content(page_name, preferred_model=gemini_model, stop_checker=lambda: stop_task_requested)
                raise_if_creator_stopped()
                used_model = ai_data.get("_used_model", gemini_model)
                if ai_data.get("_fallback_from"):
                    fb_from = ai_data.get("_fallback_from")
                    fb_reason = str(ai_data.get("_fallback_reason", "Quá tải hoặc không phản hồi"))
                    if "429" in fb_reason or "ResourceExhausted" in fb_reason:
                        short_reason = "Đạt giới hạn Quota / Rate limit (429)"
                    elif "404" in fb_reason or "NotFound" in fb_reason:
                        short_reason = "Model không tồn tại hoặc đã ngừng phục vụ (404)"
                    else:
                        short_reason = fb_reason[:70]
                    emit_log("warning", f"⚠️ [{uid}] Model '{fb_from}' gặp sự cố ({short_reason}). Đã tự động chuyển sang '{used_model}' thành công!", uid=uid)
                emit_log("success", f"✨ [{uid}] Gemini AI ({used_model}) đã sinh thành công các trường:", uid=uid)
                emit_log("info", f"   ├── 📌 Hạng mục (Category): {ai_data.get('category')}", uid=uid)
                emit_log("info", f"   ├── 📝 Tiểu sử (Bio): {ai_data.get('bio')}", uid=uid)
                emit_log("info", f"   ├── 📰 Nội dung bài viết: {ai_data.get('post_content')[:90]}...", uid=uid)
                emit_log("info", f"   ├── 🖼️ Avatar Prompt: {ai_data.get('avatar_prompt')}", uid=uid)
                emit_log("info", f"   ├── 🏙️ Cover Prompt: {ai_data.get('cover_prompt')}", uid=uid)
                emit_log("info", f"   └── 🖼️ Post Image Prompt: {ai_data.get('post_image_prompt')}", uid=uid)
            except CreatorStopRequested:
                raise
            except InterruptedError:
                raise CreatorStopRequested("stopped")
            except Exception as e:
                raise_if_creator_stopped()
                logger.warning(f"[{uid}] Gemini AI error: {e}")
                emit_log("warning", f"⚠️ [{uid}] Gọi Gemini AI thất bại ({e}). Chuyển sang dữ liệu mặc định.", uid=uid)
        else:
            emit_log("info", f"ℹ️ [{uid}] Chưa cấu hình Gemini API Key. Sử dụng nội dung mặc định.", uid=uid)

        raise_if_creator_stopped()

        category = ai_data.get("category", "Dịch vụ kinh doanh")
        bio = ai_data.get("bio", f"Chào mừng bạn đến với {page_name}!")
        post_content = ai_data.get("post_content", f"Chào mừng đến với {page_name}! 🎉")
        post_image_prompt = ai_data.get("post_image_prompt", f"High quality promotional poster illustration for {page_name} matching {category} concept")

        # ── Sinh/Tải song song 3 ảnh AI chuẩn tỉ lệ FB ──
        emit_log("info", f"🎨 [{uid}] Đang khởi tạo bộ nhận diện thương hiệu AI (Avatar Emblem Logo 800x800, Cover Banner 1640x624 & Post Image 1080x1080)...", uid=uid, extra={"action": "step", "page_name": page_name, "step": "Bước 3/5: Tải & Tối ưu Avatar, Cover Banner Spintax AI", "subStage": "Media Branding AI", "percent": 55})
        raise_if_creator_stopped()
        avatar_path, cover_path, post_img_path = generate_all_page_media(
            uid=uid,
            page_name=page_name,
            avatar_prompt=ai_data.get("avatar_prompt", ""),
            cover_prompt=ai_data.get("cover_prompt", ""),
            post_prompt=post_image_prompt,
            stop_checker=lambda: stop_task_requested,
        )
        raise_if_creator_stopped()

        # ── Mở Chrome & Tạo Page ──
        emit_log("info", f"🌐 [{uid}] Mở Chrome & Tạo Page '{page_name}'...", uid=uid, extra={"action": "step", "page_name": page_name, "step": "Bước 4/5: Mở Chromium Headless & Điền Form Page", "subStage": "Đang ghi đè Bio", "percent": 75})
        driver = create_driver(uid, proxy=account.proxy if account else None, scope="creator")
        if stop_task_requested:
            try:
                force_kill_driver(driver)
            except Exception:
                pass
            driver = None
            raise CreatorStopRequested("stopped")
        register_active_driver(driver, uid=uid, scope="creator")

        raise_if_creator_stopped()

        # ── ĐẢM BẢO ĐÃ ĐĂNG NHẬP (Tự động đăng nhập lại nếu phiên bị hết hạn) ──
        from app.automation.login_flow import ensure_logged_in
        try:
            two_fa_plain = decrypt(account.two_fa, HWID) if account.two_fa else None
        except Exception:
            two_fa_plain = account.two_fa or None
        login_check = ensure_logged_in(
            driver=driver,
            uid=uid,
            password=password,
            two_fa=two_fa_plain,
            cookie=account.cookie,
        )

        if not login_check["success"]:
            clean_login_err = format_creator_error(login_check.get("error"))
            emit_log("error", f"❌ [{uid}] Phiên đăng nhập không hợp lệ: {clean_login_err}", uid=uid, extra={"action": "failed", "page_name": page_name, "percent": 100})
            try:
                db.rollback()
            except Exception:
                pass
            AccountRepo.update_login_status(db, uid, "failed")
            PageRepo.create(db, {
                "owner_username": owner,
                "creator_fb_uid": uid,
                "shared_admin_uid": target_admin_uid,
                "page_name": page_name,
                "status": "FAILED",
                "log_detail": f"Lỗi đăng nhập: {clean_login_err}",
                "run_log": run_log_text(),
            }, owner_username=owner)
            return {"success": False, "reason": "login_failed", "error": clean_login_err}

        if login_check.get("reloaded"):
            AccountRepo.update_login_status(db, uid, "logged_in")
            emit_log("success", f"✅ [{uid}] Đã tự động phục hồi phiên đăng nhập thành công!", uid=uid)

        # Lưu lại cookies mới nhất vào database
        try:
            from app.automation.browser_manager import extract_cookies_as_string
            fresh_cookie = extract_cookies_as_string(driver)
            if fresh_cookie and "c_user" in fresh_cookie:
                AccountRepo.update_cookies(db, uid, fresh_cookie)
        except Exception:
            pass

        # ── Đảm bảo trình duyệt luôn ở tài khoản cá nhân gốc trước khi tạo Page ──
        try:
            from app.automation.login_flow import ensure_personal_profile
            ensure_personal_profile(driver, uid)
        except Exception as pe:
            logger.debug(f"[{uid}] ensure_personal_profile note: {pe}")

        raise_if_creator_stopped()
        page_result = run_page_creation(
            driver=driver,
            page_name=page_name,
            category=category,
            bio=bio,
            phone=item.get("phone", ""),
            email=item.get("email", ""),
            address=item.get("address", ""),
            avatar_path=avatar_path,
            cover_path=cover_path,
            country_code=country_code,
        )

        wait_if_paused()
        raise_if_creator_stopped()

        if not page_result["success"]:
            raw_err = page_result.get("error") or ""
            if stop_task_requested or "dừng khẩn cấp" in raw_err.lower():
                raise CreatorStopRequested("stopped")
            err_msg = format_creator_error(raw_err)
            emit_log("error", f"❌ [{uid}] Tạo page thất bại: {err_msg}", uid=uid, extra={"action": "failed", "page_name": page_name, "percent": 100})
            try:
                db.rollback()
            except Exception:
                pass
            PageRepo.create(db, {
                "owner_username": owner,
                "creator_fb_uid": uid,
                "shared_admin_uid": target_admin_uid,
                "page_name": page_name,
                "status": "FAILED",
                "log_detail": err_msg,
                "run_log": run_log_text(),
            }, owner_username=owner)
            return {"success": False, "reason": "page_create_failed", "error": err_msg}

        # Hoàn tất (Skip WhatsApp, Done)
        actual_page_url = finalize_page(driver)
        if actual_page_url and "pages/creation" not in actual_page_url:
            page_result["page_url"] = actual_page_url
            logger.info(f"[{uid}] Finalized page URL: {actual_page_url}")
        else:
            cur = clean_facebook_page_url(driver.current_url or "")
            if cur:
                page_result["page_url"] = cur
                logger.info(f"[{uid}] Fallback captured page URL: {cur}")

        final_url_so_far = clean_facebook_page_url(page_result.get("page_url", ""))
        emit_log("info", f"📄 [{uid}] Page tạo xong. Tiến hành cấp quyền Admin...", uid=uid, extra={
            "action": "step",
            "page_name": page_name,
            "page_url": final_url_so_far,
            "step": "Bước 5/5: Phân quyền Quản trị viên Full Control",
            "subStage": "Final Handshake",
            "percent": 85
        })

        wait_if_paused()
        if stop_task_requested:
            PageRepo.create(db, {
                "owner_username": owner,
                "creator_fb_uid": uid,
                "shared_admin_uid": target_admin_uid,
                "page_name": page_name,
                "page_category": category,
                "page_url": final_url_so_far,
                "status": "PARTIAL",
                "log_detail": "Đã dừng trước khi cấp quyền admin.",
                "run_log": run_log_text(),
            }, owner_username=owner)
            return {"success": False, "reason": "stopped"}

        # ── Phân quyền Admin & Đăng bài viết chào mừng (nội dung + ảnh AI) ──
        clean_admin = (target_admin_uid or "").strip()
        is_same_uid = bool(clean_admin and clean_admin == uid.strip())

        if is_same_uid:
            emit_log(
                "info",
                f"ℹ️ [{uid}] Nick nhận Admin trùng với nick tạo ({uid}). Đã có sẵn Full Control, bỏ qua bước phân quyền.",
                uid=uid,
                extra={
                    "action": "step",
                    "page_name": page_name,
                    "page_url": final_url_so_far,
                    "step": "Bước 5/5: Đã có sẵn quyền Admin Full Control",
                    "subStage": "Admin sẵn có",
                    "percent": 88,
                }
            )

        def on_share_log(level, message, extra=None):
            merged_extra = {
                "page_name": page_name,
                "page_url": final_url_so_far,
                **(extra or {}),
            } if extra else None
            prefixed = message if str(message).startswith(f"[{uid}]") or f"[{uid}]" in str(message) else f"[{uid}] {message}"
            emit_log(level, prefixed, uid=uid, extra=merged_extra)

        raise_if_creator_stopped()
        admin_result = run_share_admin(
            driver=driver,
            target_admin_uid=target_admin_uid,
            creator_password=password,
            post_content=post_content,
            image_path=post_img_path or avatar_path or cover_path,
            creator_uid=uid,
            on_log=on_share_log,
            page_url=final_url_so_far,
        )
        if stop_task_requested or "dừng khẩn cấp" in (admin_result.get("error") or "").lower():
            raise CreatorStopRequested("stopped")

        if not admin_result.get("admin_success", admin_result.get("success", False)):
            clean_admin_err = format_creator_error(admin_result.get("error"))
            emit_log(
                "warning",
                f"⚠️ [{uid}] Gán Quản trị viên thất bại — vẫn đã chuyển sang bước đăng bài chào mừng. Chi tiết: {clean_admin_err}",
                uid=uid,
                extra={
                    "action": "step",
                    "page_name": page_name,
                    "page_url": final_url_so_far,
                    "step": "Bước 6/6: Quản trị viên lỗi — đã chạy bước đăng bài",
                    "subStage": "Hoàn tất đăng bài",
                    "percent": 96,
                },
            )

        raw_admin_name = admin_result.get("admin_name")
        admin_name = raw_admin_name.strip() if isinstance(raw_admin_name, str) else ""
        if not admin_name and is_same_uid and account is not None:
            prof_name = getattr(account, "profile_name", None)
            if isinstance(prof_name, str):
                admin_name = prof_name.strip()
        if admin_name:
            try:
                PageRepo.remember_admin_name(db, target_admin_uid, admin_name)
            except Exception as rem_err:
                logger.debug(f"[{uid}] remember_admin_name note: {rem_err}")

        if not final_url_so_far and admin_result.get("page_url"):
            final_url_so_far = clean_facebook_page_url(admin_result["page_url"])

        if not final_url_so_far and driver:
            try:
                from selenium.webdriver.common.by import By
                for meta_xp in ['//meta[@property="og:url"]', '//link[@rel="canonical"]', '//a[contains(@href, "/profile.php?id=")]']:
                    elems = driver.find_elements(By.XPATH, meta_xp)
                    for el in elems:
                        val = el.get_attribute("content") or el.get_attribute("href") or ""
                        c = clean_facebook_page_url(val)
                        if c:
                            final_url_so_far = c
                            break
                    if final_url_so_far:
                        break
            except Exception:
                pass

        # ── Phân loại trạng thái: Admin fail vẫn coi page đã tạo (PARTIAL), không dừng nick ──
        admin_ok = bool(admin_result.get("admin_success", admin_result.get("success", False)))
        posted_ok = bool(admin_result.get("posted", False))
        if not final_url_so_far:
            status = "FAILED"
            log = "Không lấy được liên kết Fanpage sau khi tạo"
            worker_ok = False
        elif not admin_ok:
            status = "PARTIAL"
            admin_err = format_creator_error(admin_result.get("error"))
            if posted_ok:
                log = f"Tạo trang OK, cấp quyền Admin thất bại ({admin_err}), đã tiếp tục đăng bài chào mừng."
            elif post_content:
                log = f"Tạo trang OK, cấp quyền Admin thất bại ({admin_err}), bước đăng bài cũng không hoàn tất."
            else:
                log = f"Tạo trang OK nhưng cấp quyền Admin thất bại: {admin_err}"
            worker_ok = True
        else:
            status = "SUCCESS"
            log = None
            worker_ok = True

        # Phát dòng tổng kết TRƯỚC khi lưu để run_log trong DB có đủ dòng cuối
        url_msg = f" ({final_url_so_far})" if final_url_so_far else ""
        post_note = " | Đã đăng bài chào mừng" if posted_ok else (" | Đăng bài chưa thành công" if post_content else "")
        if status == "SUCCESS":
            emit_log("success", f"🎉 [{uid}] Hoàn tất! Page '{page_name}'{url_msg} - Status: {status}{post_note}", uid=uid, extra={"action": "completed", "page_name": page_name, "page_url": final_url_so_far, "percent": 100})
        elif status == "PARTIAL":
            emit_log(
                "warning",
                f"⚠️ [{uid}] Page '{page_name}'{url_msg} — {log}",
                uid=uid,
                extra={
                    "action": "failed",
                    "status": "PARTIAL",
                    "page_name": page_name,
                    "page_url": final_url_so_far,
                    "percent": 100,
                    "error": log,
                },
            )
        else:
            emit_log("error", f"❌ [{uid}] {log}{url_msg}", uid=uid, extra={"action": "failed", "page_name": page_name, "page_url": final_url_so_far, "percent": 100, "error": log})

        # ── Lưu kết quả vào DB ──
        PageRepo.create(db, {
            "owner_username": owner,
            "creator_fb_uid": uid,
            "shared_admin_uid": target_admin_uid,
            "shared_admin_name": admin_name,
            "page_name": page_name,
            "page_category": category,
            "page_url": final_url_so_far,
            "status": status,
            "log_detail": log,
            "run_log": run_log_text(),
        }, owner_username=owner)

        return {"success": worker_ok, "page_url": final_url_so_far, "status": status, "reason": log}

    except CreatorStopRequested:
        return {"success": False, "reason": "stopped"}
    except Exception as e:
        if stop_task_requested:
            return {"success": False, "reason": "stopped"}
        logger.exception(f"[{uid}] Create page worker crashed: {e}")
        clean_crash = format_creator_error(e)
        emit_log("error", f"💥 [{uid}] Lỗi nghiêm trọng: {clean_crash}", uid=uid, extra={"action": "failed", "page_name": page_name, "percent": 100})
        try:
            db.rollback()
            PageRepo.create(db, {
                "owner_username": owner,
                "creator_fb_uid": uid,
                "shared_admin_uid": target_admin_uid,
                "shared_admin_name": admin_name,
                "page_name": page_name,
                "status": "FAILED",
                "log_detail": clean_crash,
                "run_log": run_log_text(),
            }, owner_username=owner)
        except Exception:
            pass
        return {"success": False, "error": clean_crash, "reason": "error"}

    finally:
        if driver:
            unregister_active_driver(driver)
            try:
                driver.quit()
            except Exception:
                pass
        db.close()
        profile_lock.release()


@router.post("/tasks/pause")
async def pause_tasks():
    """API tạm dừng tất cả tác vụ đang chạy."""
    global pause_task_requested
    pause_task_requested = True
    _broadcast_creator(
        "warning",
        "⏸️ ĐÃ TẠM DỪNG TIẾN TRÌNH! Bấm 'Tiếp tục chạy' để tiến trình chạy tiếp.",
        extra={"action": "paused", "paused": True},
    )
    return {"paused": True}


@router.post("/tasks/resume")
async def resume_tasks():
    """API tiếp tục chạy tất cả tác vụ đang tạm dừng."""
    global pause_task_requested
    pause_task_requested = False
    _broadcast_creator(
        "info",
        "▶️ ĐÃ TIẾP TỤC CHẠY TIẾN TRÌNH!",
        extra={"action": "resumed", "paused": False},
    )
    return {"resumed": True}


# ── Biến theo dõi trạng thái tác vụ toàn cục ──
current_task_status = {
    "running": False,
    "total_pages": 0,
    "repeat_count": 1,
    "threads": 2,
    "target_admin_uid": "",
    "pages": [],
    "account_names": {},
    "start_time": 0,
    "batch_id": "",
    "finished_time": 0,
    "owner_username": "",
}


@router.get("/tasks/status")
async def get_task_status(request: Request = None, owner_username: Optional[str] = None):
    """Lấy trạng thái thực thi hiện tại của Local Engine."""
    global current_task_status, pause_task_requested, stop_task_requested
    owner = get_owner_username(request, owner_username)
    status_owner = current_task_status.get("owner_username", "")
    if owner and status_owner and status_owner != owner:
        return {
            "running": False,
            "total_pages": 0,
            "repeat_count": 1,
            "threads": 2,
            "target_admin_uid": "",
            "pages": [],
            "account_names": {},
            "logs": [],
            "start_time": 0,
            "batch_id": "",
            "finished_time": 0,
            "owner_username": owner,
            "paused": False,
            "stopped": False,
        }
    with _current_batch_logs_lock:
        logs_snapshot = list(_current_batch_logs)
    return {
        **current_task_status,
        "logs": logs_snapshot,
        "paused": pause_task_requested,
        "stopped": stop_task_requested,
    }


@router.post("/tasks/stop")
async def stop_tasks():
    """API dừng khẩn cấp: cắt ngay mọi luồng tạo Page (kill Chrome + xả queue + hủy asyncio)."""
    global stop_task_requested, pause_task_requested, _stop_broadcasted, current_task_status, active_creator_task
    stop_task_requested = True
    pause_task_requested = False
    now_finished = int(time.time() * 1000)
    batch_id = current_task_status.get("batch_id") or ""
    current_task_status["running"] = False
    current_task_status["finished_time"] = now_finished

    # 1. Xả hàng đợi — không cho worker bốc page mới
    drained = drain_active_round_queues()

    # 2. Kill Chrome trước để Selenium trong ThreadPool bị ngắt ngay
    closed_uids = close_scoped_active_drivers(scope="creator", force=True)

    # 3. Hủy asyncio orchestrator (delay / gather)
    task = active_creator_task
    if task and not task.done():
        task.cancel()

    _stop_broadcasted = True
    _broadcast_creator(
        "warning",
        f"🛑 ĐÃ DỪNG KHẨN CẤP TOÀN BỘ TẠO PAGE. Đã đóng {len(closed_uids)} trình duyệt, hủy {drained} page còn trong hàng đợi.",
        extra={
            "action": "all_finished",
            "running": False,
            "stopped": True,
            "batch_id": batch_id,
            "finished_time": now_finished,
        },
        force=True,
    )
    return {"stopped": True, "closed_uids": closed_uids, "drained_pages": drained}


@router.post("/tasks/start")
async def start_create_pages(req: CreatePageRequest, background_tasks: BackgroundTasks, request: Request = None):
    """Bắt đầu tạo Page hàng loạt trong background với hỗ trợ dừng, delay ngẫu nhiên & số lần lặp."""
    global stop_task_requested, pause_task_requested, _stop_broadcasted, current_task_status, active_creator_task
    stop_task_requested = False
    pause_task_requested = False
    _stop_broadcasted = False
    with _current_batch_logs_lock:
        _current_batch_logs.clear()

    owner = get_owner_username(request, req.owner_username)
    if owner and not check_user_license_valid(owner):
        raise HTTPException(
            status_code=403,
            detail="Tài khoản của bạn đã hết hạn bản quyền! Vui lòng liên hệ Quản trị viên để gia hạn tiếp tục sử dụng."
        )
    req.threads = max(1, min(10, req.threads))
    total_pages_per_run = len(req.pages)
    now_ts = int(time.time() * 1000)
    batch_id = req.batch_id or f"batch_{now_ts}"

    account_names = {}
    try:
        from app.database.local_db import SessionLocal
        with SessionLocal() as name_db:
            for u in {p.uid for p in req.pages if p.uid}:
                acc = AccountRepo.get_by_uid(name_db, u, owner_username=owner) or AccountRepo.get_by_uid(name_db, u)
                if acc and acc.profile_name:
                    account_names[u] = acc.profile_name
    except Exception:
        pass

    current_task_status["running"] = True
    current_task_status["total_pages"] = total_pages_per_run
    current_task_status["repeat_count"] = req.repeat_count
    current_task_status["threads"] = req.threads
    current_task_status["target_admin_uid"] = req.target_admin_uid
    current_task_status["pages"] = [p.dict() for p in req.pages]
    current_task_status["account_names"] = account_names
    current_task_status["start_time"] = now_ts
    current_task_status["batch_id"] = batch_id
    current_task_status["finished_time"] = 0
    current_task_status["owner_username"] = owner or ""

    _broadcast_creator("info", f"🚀 Bắt đầu tạo {total_pages_per_run} Page ({req.repeat_count} vòng lặp, {req.threads} luồng, Delay random: {req.delay_min}-{req.delay_max}s)...")

    async def run():
        global stop_task_requested, pause_task_requested, current_task_status
        import random, time
        loop = asyncio.get_event_loop()
        semaphore = asyncio.Semaphore(req.threads)

        # Tách danh sách pages thành hàng đợi động theo từng vòng lặp (Round 1, Round 2, ...)
        pages_by_round = {}
        for idx, p in enumerate(req.pages):
            if getattr(p, "loop_round", None) and p.loop_round > 1:
                rnd = p.loop_round
            else:
                uid_seen_count = sum(1 for prev_p in req.pages[:idx] if prev_p.uid == p.uid)
                rnd = uid_seen_count + 1
            pages_by_round.setdefault(rnd, []).append(p)

        # Nếu danh sách truyền vào chưa đủ số vòng lặp theo req.repeat_count: nhân bản
        if len(pages_by_round) < req.repeat_count and not any((getattr(p, 'loop_round', 1) or 1) > 1 for p in req.pages):
            base_pages = list(pages_by_round.get(1, []))
            for rep in range(len(pages_by_round) + 1, req.repeat_count + 1):
                pages_by_round[rep] = [bp.model_copy(update={"loop_round": rep}) for bp in base_pages]

        max_rounds = max(req.repeat_count, max(pages_by_round.keys(), default=1))
        round_locks = {rnd: asyncio.Lock() for rnd in range(1, max_rounds + 1)}
        uids = list(dict.fromkeys(p.uid for p in req.pages))

        global _active_round_queues
        with _active_round_queues_lock:
            _active_round_queues = pages_by_round

        async def account_worker(uid):
            global stop_task_requested
            for r in range(1, max_rounds + 1):
                if stop_task_requested:
                    break
                while pause_task_requested and not stop_task_requested:
                    await asyncio.sleep(0.5)
                if stop_task_requested:
                    break

                if r not in pages_by_round:
                    break

                # ── KIỂM TRA BẢN QUYỀN TRƯỚC KHI BỐC PAGE MỚI: DỪNG AN TOÀN NẾU HẾT HẠN ──
                if owner and not check_user_license_valid(owner):
                    broadcast(
                        "warning",
                        f"🛑 Bản quyền tài khoản [{owner}] đã hết hạn! Dừng an toàn hàng đợi tạo Page để bảo vệ nick Facebook không bị Checkpoint.",
                        extra={"action": "license_expired_drain"}
                    )
                    stop_task_requested = True
                    break

                # Bốc page tiếp theo trong hàng đợi của vòng r
                page_item = None
                async with round_locks[r]:
                    if stop_task_requested:
                        break
                    if pages_by_round[r]:
                        page_item = pages_by_round[r].pop(0)

                # Nếu vòng này đã hết page để bốc -> nick này dừng
                if not page_item:
                    break
                if stop_task_requested:
                    break

                page_dict = page_item.model_dump() if hasattr(page_item, "model_dump") else page_item.dict()
                page_dict["uid"] = uid
                if owner:
                    page_dict["owner_username"] = owner
                page_name = page_item.page_name

                # Thông báo cho FE cập nhật dòng page này gán cho UID này
                broadcast(
                    "info",
                    f"🎬 [{uid}] Bốc page '{page_name}' (Vòng {r})...",
                    uid=uid,
                    extra={
                        "action": "claim",
                        "page_name": page_name,
                        "uid": uid,
                        "loop_round": r,
                    },
                )

                worker_succeeded = False
                async with semaphore:
                    if stop_task_requested:
                        break
                    while pause_task_requested and not stop_task_requested:
                        await asyncio.sleep(0.5)
                    if stop_task_requested:
                        break

                    try:
                        res = await loop.run_in_executor(
                            executor,
                            _create_page_worker,
                            page_dict,
                            req.target_admin_uid,
                            req.country_code,
                            owner,
                        )
                        if isinstance(res, dict):
                            worker_succeeded = res.get("success", False)
                        else:
                            worker_succeeded = True
                    except asyncio.CancelledError:
                        return
                    except Exception as worker_err:
                        logger.info(f"Worker task error: {worker_err}")
                        worker_succeeded = False

                # Nếu dừng khẩn cấp hoặc nick gặp lỗi checkpoint/die/thất bại: dừng nick này
                if stop_task_requested:
                    break
                if not worker_succeeded:
                    broadcast("warning", f"🛑 [{uid}] Gặp lỗi khi tạo page, dừng nick này không tiếp tục các vòng sau.", uid=uid)
                    break

                # Nếu còn vòng tiếp theo và vòng tiếp theo còn page trong pool, nghỉ delay
                next_round = r + 1
                has_next_pages = False
                if next_round in pages_by_round:
                    async with round_locks[next_round]:
                        has_next_pages = len(pages_by_round[next_round]) > 0

                if not stop_task_requested and worker_succeeded and has_next_pages:
                    delay_sec = round(random.uniform(req.delay_min, req.delay_max), 1) if req.delay_max > 0 else 0
                    if delay_sec > 0:
                        broadcast("info", f"⏳ Nick [{uid}] hoàn tất Vòng {r}, tạm nghỉ {delay_sec}s trước khi bốc page Vòng {next_round}...")
                        slept = 0.0
                        while slept < delay_sec and not stop_task_requested:
                            while pause_task_requested and not stop_task_requested:
                                await asyncio.sleep(0.5)
                            step_sleep = min(0.5, delay_sec - slept)
                            await asyncio.sleep(step_sleep)
                            slept += step_sleep

        try:
            account_tasks = [account_worker(uid) for uid in uids]
            await asyncio.gather(*account_tasks)
        except asyncio.CancelledError:
            logger.info("Main create pages task was cancelled.")
        finally:
            with _active_round_queues_lock:
                if _active_round_queues is pages_by_round:
                    _active_round_queues = None
            # Dọn sạch và thông báo hủy cho toàn bộ các page còn tồn đọng trong hàng đợi chưa kịp chạy
            remaining_unprocessed_pages = []
            for rnd_key, pages_list in pages_by_round.items():
                while pages_list:
                    remaining_unprocessed_pages.append(pages_list.pop(0))

            for rem_page in remaining_unprocessed_pages:
                if stop_task_requested and _stop_broadcasted:
                    break
                rem_name = getattr(rem_page, 'page_name', '') or (rem_page.get('page_name') if isinstance(rem_page, dict) else '')
                rem_uid = getattr(rem_page, 'uid', '') or (rem_page.get('uid') if isinstance(rem_page, dict) else '')
                reason = "Bị hủy do người dùng dừng khẩn cấp" if stop_task_requested else "Bị hủy do tài khoản phụ trách gặp lỗi ở vòng trước"
                _broadcast_creator(
                    "warning",
                    f"⚠️ Page '{rem_name}' {reason}.",
                    uid=rem_uid,
                    extra={
                        "action": "failed",
                        "page_name": rem_name,
                        "uid": rem_uid,
                        "error": reason,
                        "percent": 100,
                    }
                )

            now_finished = int(time.time() * 1000)
            if not current_task_status.get("finished_time"):
                current_task_status["finished_time"] = now_finished
            is_stopped_run = bool(stop_task_requested)
            if is_stopped_run:
                if not _stop_broadcasted:
                    _broadcast_creator(
                        "warning",
                        "🛑 TẤT CẢ TÁC VỤ TẠO PAGE ĐÃ ĐƯỢC DỪNG HOÀN TOÀN.",
                        extra={
                            "action": "all_finished",
                            "running": False,
                            "stopped": True,
                            "batch_id": batch_id,
                            "finished_time": current_task_status["finished_time"],
                        },
                        force=True,
                    )
            else:
                _broadcast_creator(
                    "success",
                    "🏁 Hoàn tất tất cả tác vụ tạo Page!",
                    extra={
                        "action": "all_finished",
                        "running": False,
                        "stopped": False,
                        "batch_id": batch_id,
                        "finished_time": now_finished,
                    }
                )
            current_task_status["running"] = False
            close_scoped_active_drivers(scope="creator", force=is_stopped_run)
            # Giữ stop_task_requested=True đến khi /tasks/start job mới — worker thread còn đọc cờ
            pause_task_requested = False

    active_creator_task = asyncio.create_task(run())
    return {"started": True, "count": total_pages_per_run, "repeat_count": req.repeat_count}


# ── Lịch sử Page ──

@router.get("/pages/history")
async def page_history(request: Request = None, owner_username: Optional[str] = None, db: Session = Depends(get_db)):
    """Lấy toàn bộ lịch sử Page đã tạo theo owner_username."""
    from app.automation.page_flow import clean_facebook_page_url
    from app.database.local_db import FbAccount, to_vn_iso
    owner = get_owner_username(request, owner_username)
    pages = PageRepo.get_all(db, owner_username=owner)
    creator_uids = {(p.creator_fb_uid or "").strip() for p in pages if p.creator_fb_uid}
    creator_names = {}
    if creator_uids:
        q = db.query(FbAccount).filter(FbAccount.uid.in_(creator_uids))
        if owner:
            q = q.filter((FbAccount.owner_username == owner) | (FbAccount.owner_username.is_(None)))
        for acc in q.all():
            if acc.profile_name:
                creator_names[acc.uid] = acc.profile_name
    return [
        {
            "id": p.id,
            "owner_username": p.owner_username,
            "creator_fb_uid": p.creator_fb_uid,
            "creator_name": creator_names.get((p.creator_fb_uid or "").strip(), ""),
            "shared_admin_uid": p.shared_admin_uid,
            "shared_admin_name": getattr(p, "shared_admin_name", "") or "",
            "page_name": p.page_name,
            "page_category": p.page_category,
            "page_url": clean_facebook_page_url(p.page_url) if p.page_url else None,
            "status": p.status,
            "log_detail": p.log_detail,
            "run_log": getattr(p, "run_log", None),
            "created_at": to_vn_iso(p.created_at),
        }
        for p in pages
    ]


# ── Cài đặt ──

@router.get("/settings")
async def get_settings(db: Session = Depends(get_db)):
    return SettingRepo.get_all(db)


@router.post("/settings")
async def save_setting(item: SettingItem, db: Session = Depends(get_db)):
    SettingRepo.set(db, item.key, item.value)
    return {"saved": True}
