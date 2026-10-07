"""
config.py — Đọc cấu hình từ file .env trên VPS.
"""
from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    SECRET_KEY: str = "change-me-in-production"
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 525600  # 365 ngày (1 năm)

    DATABASE_URL: str = "postgresql://postgres:postgres@localhost:5432/postgres"

    ADMIN_USERNAME: str = "admin"
    ADMIN_PASSWORD: str = "Admin@123456"

    SUPPORT_TELEGRAM: str = "https://t.me/admin"
    SUPPORT_ZALO: str = "0900000000"

    ALLOWED_ORIGINS: str = "http://localhost:3000,http://localhost:3001,http://127.0.0.1:3000,http://127.0.0.1:3001,http://172.16.64.3:3000,http://172.16.64.3:3001,http://172.16.64.3:8000,http://172.26.64.1:3000,http://172.26.64.1:3001,http://172.26.64.1:8000"

    class Config:
        env_file = ".env"
        env_file_encoding = "utf-8"


settings = Settings()
