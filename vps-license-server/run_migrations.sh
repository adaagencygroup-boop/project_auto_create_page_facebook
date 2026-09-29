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
if ! command -v python3 &> /dev/null; then
    echo "ERROR: Python3 not found"
    exit 1
fi

echo "Using Python:"
python3 --version
echo ""

echo "============================================================"
echo "  Running Migrations..."
echo "============================================================"
echo ""

# Migration 1: Add Login Sessions
echo "[1/1] Running: add_login_sessions.py"
echo "-----------------------------------------------------------"
python3 -m app.migrations.add_login_sessions
MIGRATION1=$?

echo ""
echo "============================================================"
echo "  Migration Summary"
echo "============================================================"
if [ $MIGRATION1 -eq 0 ]; then
    echo "[OK] add_login_sessions.py"
else
    echo "[FAIL] add_login_sessions.py"
fi
echo ""
echo "============================================================"
echo "  Done!"
echo "============================================================"
