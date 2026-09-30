"""
Migration script: Thêm cột last_hwid_reset_at và hwid_reset_count vào bảng users.

Chạy: python -m app.migrations.add_hwid_reset_fields
"""
import sys
from pathlib import Path

# Add project root to path
sys.path.insert(0, str(Path(__file__).parent.parent.parent))

from app.core.database import SessionLocal
from sqlalchemy import text


def run_migration():
    """Thực hiện migration: thêm cột last_hwid_reset_at và hwid_reset_count vào users."""
    db = SessionLocal()

    try:
        # Check existing columns in users table
        result = db.execute(text("PRAGMA table_info(users)"))
        existing_cols = [row[1] for row in result.fetchall()]

        # Add last_hwid_reset_at column if not exist
        if "last_hwid_reset_at" not in existing_cols:
            db.execute(text("ALTER TABLE users ADD COLUMN last_hwid_reset_at DATETIME DEFAULT NULL"))
            print("[OK] Added column: last_hwid_reset_at (DATETIME NULL)")
        else:
            print("[SKIP] Column last_hwid_reset_at already exists")

        db.commit()
        print("\nMigration add_hwid_reset_fields completed successfully!")

    except Exception as e:
        db.rollback()
        print(f"[FAIL] Migration failed: {e}")
        raise
    finally:
        db.close()


if __name__ == "__main__":
    print("=" * 60)
    print("  Migration: Add HWID Reset Tracking Fields (users table)")
    print("=" * 60)
    run_migration()
