@echo off
chcp 65001 >nul
set "PATH=%USERPROFILE%\.cargo\bin;%PATH%"
set "CARGO_BUILD_JOBS=4"
cd /d "%~dp0"
taskkill /F /IM "FB Page Automator.exe" /T >nul 2>&1
taskkill /F /IM "fb-page-automator.exe" /T >nul 2>&1
taskkill /F /IM "local_engine.exe" /T >nul 2>&1

echo ========================================================
echo   FB PAGE AUTOMATOR - BUILD TOAN BO DESKTOP APP (.EXE)
echo ========================================================

echo.
echo [1/4] Build Backend Engine (PyInstaller)...
cd /d "%~dp0\..\local-engine"
call .\venv\Scripts\pyinstaller.exe build_engine.spec
if errorlevel 1 (
    echo [ERROR] Build local_engine that bai!
    pause
    exit /b 1
)

echo.
echo [2/4] Dong bo Engine vao Tauri Sidecar...
cd /d "%~dp0"
if not exist "src-tauri\binaries" mkdir "src-tauri\binaries"
copy /y "..\local-engine\dist\local_engine.exe" "src-tauri\binaries\local_engine-x86_64-pc-windows-msvc.exe" >nul
echo   + Sidecar binary: OK

echo.
echo [3/4] Build Giao dien Tinh Next.js (src-ui)...
cd /d "%~dp0\src-ui"
call npm run build
if errorlevel 1 (
    echo [ERROR] Build giao dien Next.js that bai!
    pause
    exit /b 1
)

echo.
echo [4/4] Dong goi Tauri Desktop (.exe)...
cd /d "%~dp0"
rem Truyen dia chi VPS (tu src-ui\.env) vao binary Tauri de Local Engine dung khi check license
for /f "usebackq tokens=1,* delims==" %%a in ("src-ui\.env") do (
    if "%%a"=="NEXT_PUBLIC_VPS_API_URL" set "FB_VPS_API_URL=%%b"
)
echo   + VPS URL: %FB_VPS_API_URL%
call npx -y @tauri-apps/cli@1.6.0 build
if errorlevel 1 (
    echo [ERROR] Build Tauri that bai!
    pause
    exit /b 1
)

echo.
echo ========================================================
echo   BUILD HOAN TAT XUAT SAC!
echo.
echo   1. BAN 1 FILE .EXE DUY NHAT (PORTABLE - CHAY NGAY):
echo      desktop-client-app\src-tauri\target\release\FB Page Automator.exe
echo.
echo   2. HOAC BO CAI DAT SETUP (INSTALLER):
echo      desktop-client-app\src-tauri\target\release\bundle\nsis\FB Page Automator_3.0.0_x64-setup.exe
echo ========================================================
pause
