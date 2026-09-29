"""
Migration script: Thêm các cột login session tracking vào bảng users và tạo bảng user_sessions.

Chạy: python -m app.migrations.add_login_sessions
"""
import sys
from pathlib import Path

# Add project root to path
sys.path.insert(0, str(Path(__file__).parent.parent.parent))

from app.core.database import engine, SessionLocal
from app.models.user import User
from app.models.user_session import UserSession
from sqlalchemy import text


def run_migration():
    """Thực hiện migration: thêm cột last_login_at, last_login_ip vào users + tạo user_sessions."""
    db = SessionLocal()
    
    try:
        # Check existing columns in users table
        result = db.execute(text("PRAGMA table_info(users)"))
        existing_cols = [row[1] for row in result.fetchall()]
        
        # Add columns if not exist
        if "last_login_at" not in existing_cols:
            db.execute(text("ALTER TABLE users ADD COLUMN last_login_at TIMESTAMP"))
            print("[OK] Added column: last_login_at")
        else:
            print("[SKIP] Column last_login_at already exists")
            
        if "last_login_ip" not in existing_cols:
            db.execute(text("ALTER TABLE users ADD COLUMN last_login_ip VARCHAR(45)"))
            print("[OK] Added column: last_login_ip")
        else:
            print("[SKIP] Column last_login_ip already exists")
        
        # Create user_sessions table if not exists
        db.execute(text("""
            CREATE TABLE IF NOT EXISTS user_sessions (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER NOT NULL,
                ip_address VARCHAR(45),
                device_type VARCHAR(50),
                browser VARCHAR(100),
                os VARCHAR(100),
                user_agent TEXT,
                login_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
                last_active_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
                logout_at TIMESTAMP,
                is_active BOOLEAN NOT NULL DEFAULT 1,
                token_hash VARCHAR(64),
                FOREIGN KEY (user_id) REFERENCES users(id)
            )
        """))
        print("[OK] Created table: user_sessions")
        
        # Create index for faster queries
        db.execute(text("CREATE INDEX IF NOT EXISTS idx_user_sessions_user_id ON user_sessions(user_id)"))
        db.execute(text("CREATE INDEX IF NOT EXISTS idx_user_sessions_active ON user_sessions(is_active)"))
        print("[OK] Created indexes on user_sessions")
        
        db.commit()
        print("\nMigration completed successfully!")
        
    except Exception as e:
        db.rollback()
        print(f"[FAIL] Migration failed: {e}")
        raise
    finally:
        db.close()


if __name__ == "__main__":
    print("=" * 60)
    print("  Migration: Add Login Sessions Tracking")
    print("=" * 60)
    run_migration()
