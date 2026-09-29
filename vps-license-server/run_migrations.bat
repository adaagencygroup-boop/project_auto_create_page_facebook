@echo off
echo ============================================================
echo   VPS License Server - Migration Runner
echo ============================================================
echo.

cd /d "%~dp0"

echo Checking Python environment...
where python >nul 2>&1
if %ERRORLEVEL% neq 0 (
    echo ERROR: Python not found in PATH
    echo Please install Python or activate venv first
    pause
    exit /b 1
)

echo Using Python:
python --version
echo.

echo ============================================================
echo   Running Migrations...
echo ============================================================
echo.

REM Migration 1: Add Login Sessions
echo [1/1] Running: add_login_sessions.py
echo -----------------------------------------------------------
python -m app.migrations.add_login_sessions
set MIGRATION1=%ERRORLEVEL%

echo.
echo ============================================================
echo   Migration Summary
echo ============================================================
if %MIGRATION1% equ 0 (
    echo [OK] add_login_sessions.py
) else (
    echo [FAIL] add_login_sessions.py
)
echo.
echo ============================================================
echo   Done!
echo ============================================================
pause
