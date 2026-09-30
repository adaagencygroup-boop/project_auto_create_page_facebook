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

set "PYTHON_CMD=python"
if exist "venv\Scripts\python.exe" (
    set "PYTHON_CMD=venv\Scripts\python.exe"
)

echo Using Python:
%PYTHON_CMD% --version
echo.

echo ============================================================
echo   Running Migrations...
echo ============================================================
echo.

REM Migration 1: Add Login Sessions
if exist "app\migrations\add_login_sessions.py" (
    echo Running: add_login_sessions.py
    echo -----------------------------------------------------------
    %PYTHON_CMD% -m app.migrations.add_login_sessions
    set MIGRATION1=%ERRORLEVEL%
    echo.
)

REM Migration 2: Add Notification Target
if exist "app\migrations\add_notification_target.py" (
    echo Running: add_notification_target.py
    echo -----------------------------------------------------------
    %PYTHON_CMD% -m app.migrations.add_notification_target
    set MIGRATION2=%ERRORLEVEL%
    echo.
)

REM Migration 3: Add HWID Reset Fields
if exist "app\migrations\add_hwid_reset_fields.py" (
    echo Running: add_hwid_reset_fields.py
    echo -----------------------------------------------------------
    %PYTHON_CMD% -m app.migrations.add_hwid_reset_fields
    set MIGRATION3=%ERRORLEVEL%
    echo.
)

REM Migration 4: Add Admin Activity Logs
if exist "app\migrations\add_admin_activity_logs.py" (
    echo Running: add_admin_activity_logs.py
    echo -----------------------------------------------------------
    %PYTHON_CMD% -m app.migrations.add_admin_activity_logs
    set MIGRATION4=%ERRORLEVEL%
    echo.
)

echo ============================================================
echo   Migration Summary
echo ============================================================
if defined MIGRATION1 (
    if "%MIGRATION1%"=="0" (echo [OK] add_login_sessions.py) else (echo [FAIL] add_login_sessions.py)
)
if defined MIGRATION2 (
    if "%MIGRATION2%"=="0" (echo [OK] add_notification_target.py) else (echo [FAIL] add_notification_target.py)
)
if defined MIGRATION3 (
    if "%MIGRATION3%"=="0" (echo [OK] add_hwid_reset_fields.py) else (echo [FAIL] add_hwid_reset_fields.py)
)
if defined MIGRATION4 (
    if "%MIGRATION4%"=="0" (echo [OK] add_admin_activity_logs.py) else (echo [FAIL] add_admin_activity_logs.py)
)
echo.
echo ============================================================
echo   Done!
echo ============================================================
pause
