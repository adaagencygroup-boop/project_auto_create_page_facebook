"""
paths.py
Quản lý tập trung toàn bộ đường dẫn lưu trữ dữ liệu (DB, Profiles, Assets, Logs).
Đảm bảo khi đóng gói (.exe) hay chạy dev (local) dữ liệu luôn được lưu bền vững (persistent)
tại thư mục chuẩn của ứng dụng và không bao giờ bị mất hoặc phân tán.
"""
import os
import sys
import shutil
import logging
from pathlib import Path

logger = logging.getLogger(__name__)


def get_base_dir() -> str:
    """
    Trả về thư mục dữ liệu gốc (persistent) cho app.
    Khi chạy ở dạng đóng gói (.exe frozen):
        1. Ưu tiên biến môi trường FB_PAGE_AUTOMATOR_DATA_DIR nếu được thiết lập.
        2. Dùng %LOCALAPPDATA%\\FBPageAutomator (Ví dụ: C:\\Users\\<user>\\AppData\\Local\\FBPageAutomator).
        3. Fallback thư mục chứa file .exe thực thi.
    Khi chạy ở dạng local dev (Python script):
        Dùng thư mục local-engine hiện tại.
    """
    env_dir = os.environ.get("FB_PAGE_AUTOMATOR_DATA_DIR")
    if env_dir and os.path.isdir(env_dir):
        return os.path.abspath(env_dir)

    if getattr(sys, "frozen", False):
        local_app_data = os.environ.get("LOCALAPPDATA")
        if local_app_data:
            base = os.path.join(local_app_data, "FBPageAutomator")
        else:
            base = os.path.dirname(os.path.abspath(sys.executable))
    else:
        # local-engine/app/utils/paths.py -> 3 cấp thư mục lên là local-engine
        base = str(Path(__file__).resolve().parents[2])

    os.makedirs(base, exist_ok=True)
    return os.path.abspath(base)


BASE_DIR = get_base_dir()
DB_PATH = os.path.join(BASE_DIR, "local_data.db")
PROFILES_DIR = os.path.join(BASE_DIR, "browser_profiles")
ASSETS_DIR = os.path.join(BASE_DIR, "generated_assets")
LOG_PATH = os.path.join(BASE_DIR, "local_engine.log")

os.makedirs(PROFILES_DIR, exist_ok=True)
os.makedirs(ASSETS_DIR, exist_ok=True)


def get_profile_path(uid: str) -> str:
    """Trả về đường dẫn tuyệt đối đến thư mục profile Chrome của UID."""
    uid_str = str(uid).strip()
    path = os.path.join(PROFILES_DIR, uid_str)
    os.makedirs(path, exist_ok=True)
    return os.path.abspath(path)


def sync_dev_data_if_needed():
    """
    Khi chạy bản đóng gói .exe lần đầu, tự động copy local_data.db và các browser_profiles
    từ thư mục dev (nếu có) để người dùng không bị mất danh sách tài khoản và phiên đăng nhập.
    """
    if getattr(sys, "frozen", False):
        target_db = DB_PATH
        is_empty_db = True
        if os.path.exists(target_db):
            try:
                import sqlite3
                con = sqlite3.connect(target_db)
                tables = con.execute("SELECT name FROM sqlite_master WHERE type='table'").fetchall()
                con.close()
                if len(tables) > 0:
                    is_empty_db = False
            except Exception:
                is_empty_db = True

        candidates = [
            os.path.join(os.getcwd(), "local_data.db"),
            os.path.join(os.getcwd(), "local-engine", "local_data.db"),
            r"f:\app\tool py\project_auto_create_page_facebook\local-engine\local_data.db",
        ]

        if is_empty_db:
            for cand in candidates:
                if os.path.exists(cand) and os.path.getsize(cand) > 0:
                    try:
                        shutil.copy2(cand, target_db)
                        logger.info(f"Đã tự động sao chép cơ sở dữ liệu từ {cand} sang {target_db}")
                        break
                    except Exception as e:
                        logger.warning(f"Không thể sao chép dữ liệu từ {cand}: {e}")

        # Đồng bộ browser_profiles từ dev nếu target chưa có profile tương ứng
        dev_profile_candidates = [
            os.path.join(os.getcwd(), "browser_profiles"),
            os.path.join(os.getcwd(), "local-engine", "browser_profiles"),
            r"f:\app\tool py\project_auto_create_page_facebook\local-engine\browser_profiles",
            r"f:\app\tool py\project_auto_create_page_facebook\browser_profiles",
        ]
        for dev_p in dev_profile_candidates:
            if os.path.exists(dev_p) and os.path.isdir(dev_p):
                try:
                    for item in os.listdir(dev_p):
                        src_item = os.path.join(dev_p, item)
                        dst_item = os.path.join(PROFILES_DIR, item)
                        if os.path.isdir(src_item) and not os.path.exists(dst_item):
                            shutil.copytree(src_item, dst_item)
                            logger.info(f"Đã sao chép profile {item} sang {dst_item}")
                except Exception as pe:
                    logger.warning(f"Lỗi đồng bộ profiles từ {dev_p}: {pe}")

