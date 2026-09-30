"""
Migration script: Tao bang admin_activity_logs ghi lai lich su hoat dong cua admin.

Chay: python -m app.migrations.add_admin_activity_logs
"""
import sys
from pathlib import Path

# Add project root to path
sys.path.insert(0, str(Path(__file__).parent.parent.parent))

from app.core.database import SessionLocal
from sqlalchemy import text


def run_migration():
    """Thuc hien migration: tao bang admin_activity_logs va cac index neu chua co."""
    db = SessionLocal()

    try:
        # Create admin_activity_logs table if not exists
        db.execute(text("""
            CREATE TABLE IF NOT EXISTS admin_activity_logs (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                admin_username VARCHAR(100) NOT NULL,
                admin_role VARCHAR(50),
                action_type VARCHAR(50) NOT NULL,
                target_username VARCHAR(100),
                target_uid INTEGER,
                target_role VARCHAR(50),
                change_detail TEXT,
                result VARCHAR(20) NOT NULL DEFAULT 'success',
                error_message TEXT,
                ip_address VARCHAR(45),
                user_agent TEXT,
                note TEXT,
                created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
            )
        """))
        print("[OK] Created table: admin_activity_logs (or already exists)")

        # Create indexes for fast querying and filtering
        db.execute(text("CREATE INDEX IF NOT EXISTS idx_activity_logs_admin_username ON admin_activity_logs(admin_username)"))
        db.execute(text("CREATE INDEX IF NOT EXISTS idx_activity_logs_action_type ON admin_activity_logs(action_type)"))
        db.execute(text("CREATE INDEX IF NOT EXISTS idx_activity_logs_created_at ON admin_activity_logs(created_at)"))
        print("[OK] Created indexes on admin_activity_logs")

        db.commit()
        print("\nMigration add_admin_activity_logs completed successfully!")

    except Exception as e:
        db.rollback()
        print(f"[FAIL] Migration failed: {e}")
        raise
    finally:
        db.close()


if __name__ == "__main__":
    print("=" * 60)
    print("  Migration: Add Admin Activity Logs Table")
    print("=" * 60)
    run_migration()
