"""
local_engine.py
Entry point chính của Local Python Worker.
Chạy FastAPI server tại http://127.0.0.1:28129
"""
import copy
import io
import logging
import os
import sys

# ─── SafeStream chống crash AttributeError: 'NoneType' object has no attribute 'isatty' khi đóng gói GUI .exe ───
class SafeStream:
    encoding = "utf-8"
    errors = "replace"

    def __init__(self, log_path=None):
        self._log_path = log_path

    def write(self, s):
        if not s:
            return 0
        if self._log_path:
            try:
                with open(self._log_path, "a", encoding="utf-8", errors="replace") as f:
                    f.write(s)
            except Exception:
                pass
        return len(s)

    def flush(self):
        pass

    def isatty(self):
        return False

    def reconfigure(self, **kwargs):
        pass

if sys.stdout is None:
    sys.stdout = SafeStream()
elif hasattr(sys.stdout, "reconfigure"):
    try:
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    except Exception:
        pass

if sys.stderr is None:
    sys.stderr = SafeStream()
elif hasattr(sys.stderr, "reconfigure"):
    try:
        sys.stderr.reconfigure(encoding="utf-8", errors="replace")
    except Exception:
        pass

if sys.stdin is None:
    sys.stdin = io.StringIO()

from contextlib import asynccontextmanager

import uvicorn
from uvicorn.config import LOGGING_CONFIG
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

# Thêm thư mục gốc vào sys.path để import được tất cả module
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from app.utils.paths import LOG_PATH, PROFILES_DIR, ASSETS_DIR, BASE_DIR
from app.database.local_db import init_db
from app.local_api.routes import router

# ─── Cấu hình logging ───
handlers = [logging.FileHandler(LOG_PATH, encoding="utf-8")]
if sys.stdout and not isinstance(sys.stdout, SafeStream):
    handlers.append(logging.StreamHandler(sys.stdout))
else:
    handlers.append(logging.StreamHandler(SafeStream()))

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
    handlers=handlers,
)
logger = logging.getLogger(__name__)


def get_safe_uvicorn_log_config():
    """Tạo cấu hình log uvicorn an toàn, tắt màu sắc hoàn toàn để không bao giờ gọi isatty() trên stdout."""
    cfg = copy.deepcopy(LOGGING_CONFIG)
    if "formatters" in cfg:
        for fmt in cfg["formatters"].values():
            if isinstance(fmt, dict):
                fmt["use_colors"] = False
    return cfg


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Startup / Shutdown lifecycle."""
    logger.info("=" * 60)
    logger.info("  Local Engine starting up on http://127.0.0.1:28129")
    logger.info(f"  Persistent Storage Root: {BASE_DIR}")
    logger.info("=" * 60)

    # Khởi tạo database khi startup
    init_db()
    logger.info("✅ Local database initialized")

    # Tạo thư mục cần thiết
    for folder in [PROFILES_DIR, ASSETS_DIR]:
        os.makedirs(folder, exist_ok=True)

    yield

    logger.info("Local Engine shutting down...")


app = FastAPI(
    title="Facebook Page Automator — Local Engine",
    description="API cục bộ điều phối tự động hóa trình duyệt Facebook",
    version="1.0.0",
    lifespan=lifespan,
    docs_url="/docs",
)

# CORS — cho phép tất cả domain / IP nội bộ (Desktop UI, Web Admin, Localhost, Card mạng ảo)
app.add_middleware(
    CORSMiddleware,
    allow_origin_regex=".*",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(router, prefix="")


if __name__ == "__main__":
    import argparse

    parser = argparse.ArgumentParser(description="Facebook Page Automator Local Engine")
    parser.add_argument("--reload", action="store_true", help="Bật auto-reload khi phát triển code")
    parser.add_argument("--port", type=int, default=28129, help="Cổng chạy engine (mặc định 28129)")
    parser.add_argument("--host", type=str, default="127.0.0.1", help="Địa chỉ host (mặc định 127.0.0.1)")
    args, unknown = parser.parse_known_args()

    current_dir = os.path.dirname(os.path.abspath(__file__))
    reload_enabled = args.reload or os.getenv("ENGINE_RELOAD", "").lower() in ("1", "true", "yes")

    if reload_enabled:
        logger.info("⚠️ Auto-reload is ENABLED (Development Mode)")
        uvicorn.run(
            "local_engine:app",
            host=args.host,
            port=args.port,
            reload=True,
            reload_dirs=[os.path.join(current_dir, "app")],
            reload_includes=["*.py"],
            reload_excludes=[
                "*.log",
                "*.db*",
                "*.sqlite*",
                "*__pycache__*",
                "*.pyc",
                "*.pyo",
                "*browser_profiles*",
                "*generated_assets*",
                "*.tmp",
                "*.cache",
            ],
            log_level="info",
        )
    else:
        logger.info("🚀 Automation Mode (Reload: DISABLED for maximum stability)")
        uvicorn.run(
            app,
            host=args.host,
            port=args.port,
            reload=False,
            log_level="info",
            log_config=get_safe_uvicorn_log_config(),
        )

