"""
Runner cho tat ca migrations: python -m app.migrations
"""
import sys
from pathlib import Path

# Add project root to path
sys.path.insert(0, str(Path(__file__).parent.parent.parent))

from app.migrations.add_login_sessions import run_migration as run_login_sessions
from app.migrations.add_notification_target import run_migration as run_notification_target
from app.migrations.add_hwid_reset_fields import run_migration as run_hwid_reset_fields
from app.migrations.add_admin_activity_logs import run_migration as run_admin_activity_logs

MIGRATIONS = [
    ("1. add_login_sessions", run_login_sessions),
    ("2. add_notification_target", run_notification_target),
    ("3. add_hwid_reset_fields", run_hwid_reset_fields),
    ("4. add_admin_activity_logs", run_admin_activity_logs),
]


def run_all():
    print("=" * 60)
    print("  VPS License Server - Running All Migrations")
    print("=" * 60)
    results = {}
    for name, func in MIGRATIONS:
        print(f"\n>>> Running migration: {name}")
        try:
            func()
            results[name] = "OK"
        except Exception as e:
            results[name] = f"FAIL ({e})"
            print(f"Error during {name}: {e}")

    print("\n" + "=" * 60)
    print("  Migration Summary")
    print("=" * 60)
    for name, status in results.items():
        print(f"[{status}] {name}")
    print("=" * 60 + "\n")


if __name__ == "__main__":
    run_all()
