#!/bin/bash

# ============================================================
#   VPS License Server - Migration Runner
# ============================================================

set -e  # Exit on error

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$SCRIPT_DIR"

echo "============================================================"
echo "  VPS License Server - Migration Runner"
echo "============================================================"
echo ""

# Check Python
if command -v python3 &> /dev/null; then
    PYTHON_CMD=python3
elif command -v python &> /dev/null; then
    PYTHON_CMD=python
else
    echo "ERROR: Python not found"
    exit 1
fi

if [ -f "venv/bin/python" ]; then
    PYTHON_CMD="venv/bin/python"
fi

echo "Using Python:"
$PYTHON_CMD --version
echo ""

echo "============================================================"
echo "  Running Migrations..."
echo "============================================================"
echo ""

# Migration 1: Add Login Sessions
echo "[1/4] Running: add_login_sessions.py"
echo "-----------------------------------------------------------"
$PYTHON_CMD -m app.migrations.add_login_sessions
MIGRATION1=$?
echo ""

# Migration 2: Add Notification Target
echo "[2/4] Running: add_notification_target.py"
echo "-----------------------------------------------------------"
$PYTHON_CMD -m app.migrations.add_notification_target
MIGRATION2=$?
echo ""

# Migration 3: Add HWID Reset Fields
echo "[3/4] Running: add_hwid_reset_fields.py"
echo "-----------------------------------------------------------"
$PYTHON_CMD -m app.migrations.add_hwid_reset_fields
MIGRATION3=$?
echo ""

# Migration 4: Add Admin Activity Logs
echo "[4/4] Running: add_admin_activity_logs.py"
echo "-----------------------------------------------------------"
$PYTHON_CMD -m app.migrations.add_admin_activity_logs
MIGRATION4=$?
echo ""

echo "============================================================"
echo "  Migration Summary"
echo "============================================================"
[ $MIGRATION1 -eq 0 ] && echo "[OK] add_login_sessions.py" || echo "[FAIL] add_login_sessions.py"
[ $MIGRATION2 -eq 0 ] && echo "[OK] add_notification_target.py" || echo "[FAIL] add_notification_target.py"
[ $MIGRATION3 -eq 0 ] && echo "[OK] add_hwid_reset_fields.py" || echo "[FAIL] add_hwid_reset_fields.py"
[ $MIGRATION4 -eq 0 ] && echo "[OK] add_admin_activity_logs.py" || echo "[FAIL] add_admin_activity_logs.py"
echo ""
echo "============================================================"
echo "  Done!"
echo "============================================================"
