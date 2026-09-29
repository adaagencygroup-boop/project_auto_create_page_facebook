"""
Migration script: Thêm cột target vào bảng system_notifications để phân biệt thông báo của admin và user.

Chạy: python -m app.migrations.add_notification_target
"""
import sys
from pathlib import Path

# Add project root to path
sys.path.insert(0, str(Path(__file__).parent.parent.parent))

from app.core.database import SessionLocal
from sqlalchemy import text


def run_migration():
    """Thực hiện migration: thêm cột target vào system_notifications."""
    db = SessionLocal()

    try:
        # Check existing columns in system_notifications table
        result = db.execute(text("PRAGMA table_info(system_notifications)"))
        existing_cols = [row[1] for row in result.fetchall()]

        # Add target column if not exist
        if "target" not in existing_cols:
            db.execute(text("ALTER TABLE system_notifications ADD COLUMN target VARCHAR(20) NOT NULL DEFAULT 'admin'"))
            print("[OK] Added column: target (default 'admin')")
        else:
            print("[SKIP] Column target already exists")

        # Create index for target filtering
        db.execute(text("CREATE INDEX IF NOT EXISTS idx_notifications_target ON system_notifications(target)"))
        db.execute(text("CREATE INDEX IF NOT EXISTS idx_notifications_user_target ON system_notifications(user_id, target)"))
        print("[OK] Created indexes on system_notifications(target)")

        # Update target for existing user-facing notifications based on type
        db.execute(text("""
            UPDATE system_notifications
            SET target = 'user'
            WHERE type IN ('LICENSE_EXTENDED', 'ACCOUNT_ALERT', 'HWID_RESET', 'SYSTEM_UPDATE')
               OR message LIKE '%Tài khoản của bạn%'
               OR message LIKE '%Mã máy của bạn%'
        """))
        print("[OK] Synchronized target values for existing notifications")

        db.commit()
        print("\nMigration add_notification_target completed successfully!")

    except Exception as e:
        db.rollback()
        print(f"[FAIL] Migration failed: {e}")
        raise
    finally:
        db.close()


if __name__ == "__main__":
    print("=" * 60)
    print("  Migration: Add Notification Target (admin vs user)")
    print("=" * 60)
    run_migration()
