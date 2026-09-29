"""
local_engine.py
Entry point chính của Local Python Worker.
Chạy FastAPI server tại http://127.0.0.1:28129
"""
import logging
import os
import sys
from contextlib import asynccontextmanager

import uvicorn
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

# Thêm thư mục gốc vào sys.path để import được tất cả module
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from app.database.local_db import init_db
from app.local_api.routes import router

# ─── Cấu hình logging ───
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
    handlers=[
        logging.StreamHandler(),
        logging.FileHandler("local_engine.log", encoding="utf-8"),
    ]
)
logger = logging.getLogger(__name__)


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Startup / Shutdown lifecycle."""
    logger.info("=" * 60)
    logger.info("  Local Engine starting up on http://127.0.0.1:28129")
    logger.info("=" * 60)

    # Khởi tạo database khi startup
    init_db()
    logger.info("✅ Local database initialized")

    # Tạo thư mục cần thiết
    for folder in ["browser_profiles", "generated_assets"]:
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
    current_dir = os.path.dirname(os.path.abspath(__file__))
    uvicorn.run(
        "local_engine:app",
        host="127.0.0.1",
        port=28129,
        reload=True,
        reload_dirs=[os.path.join(current_dir, "app")],
        reload_excludes=[
            "*.log",
            "*.db*",
            "*.sqlite*",
            "*browser_profiles*",
            "*generated_assets*",
        ],
        log_level="info",
    )
