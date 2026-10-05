"""
start_all.py — Chạy đồng thời 4 service của FB Page Automator.

  1. VPS License Server   → http://127.0.0.1:8000
  2. Local Engine         → http://127.0.0.1:28129
  3. Web Admin            → http://127.0.0.1:3000
  4. Desktop UI           → http://127.0.0.1:3001

Cách dùng (từ thư mục project này):
  python start_all.py

Ctrl+C trong cửa sổ này sẽ gửi tín hiệu dừng; đóng từng cửa sổ service nếu cần kill hẳn.
"""
from __future__ import annotations

import os
import signal
import subprocess
import sys
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parent
IS_WIN = sys.platform == "win32"

# Tranh UnicodeEncodeError tren console Windows (cp1252)
if hasattr(sys.stdout, "reconfigure"):
    try:
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")
        sys.stderr.reconfigure(encoding="utf-8", errors="replace")
    except Exception:
        pass

VPS_DIR = ROOT / "vps-license-server"
ENGINE_DIR = ROOT / "local-engine"
ADMIN_DIR = VPS_DIR / "web-admin"
UI_DIR = ROOT / "desktop-client-app" / "src-ui"

VPS_PY = VPS_DIR / "venv" / "Scripts" / "python.exe" if IS_WIN else VPS_DIR / "venv" / "bin" / "python"
ENGINE_PY = ENGINE_DIR / "venv" / "Scripts" / "python.exe" if IS_WIN else ENGINE_DIR / "venv" / "bin" / "python"


def _npm() -> str:
    return "npm.cmd" if IS_WIN else "npm"


def _npx() -> str:
    return "npx.cmd" if IS_WIN else "npx"


def _check_prereqs() -> None:
    missing = []
    for label, path in [
        ("VPS venv python", VPS_PY),
        ("Local Engine venv python", ENGINE_PY),
        ("web-admin/package.json", ADMIN_DIR / "package.json"),
        ("src-ui/package.json", UI_DIR / "package.json"),
        ("vps app.main", VPS_DIR / "app" / "main.py"),
        ("local_engine.py", ENGINE_DIR / "local_engine.py"),
    ]:
        if not path.exists():
            missing.append(f"  - {label}: {path}")
    if missing:
        print("[FAIL] Thieu prerequisite:\n" + "\n".join(missing))
        print("\nChay lai sau khi da cai venv + npm install cho tung phan.")
        sys.exit(1)


def _spawn(title: str, args: list[str], cwd: Path) -> subprocess.Popen:
    print(f">> [{title}]  cwd={cwd}", flush=True)
    print(f"   {' '.join(args)}", flush=True)

    env = os.environ.copy()
    env.setdefault("PYTHONIOENCODING", "utf-8")

    if IS_WIN:
        # `start "title" <exe> <args...>` — chuoi quoted dau tien la title cua so.
        # Dung cmd /c start de mo console rieng, khong bi nuot lenh.
        cmd = ["cmd.exe", "/c", "start", title, *args]
        return subprocess.Popen(cmd, cwd=str(cwd), env=env)

    return subprocess.Popen(args, cwd=str(cwd), env=env)


def main() -> None:
    _check_prereqs()

    services: list[tuple[str, list[str], Path]] = [
        (
            "VPS License Server :8000",
            [str(VPS_PY), "-m", "uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000", "--reload", "--reload-dir", "app"],
            VPS_DIR,
        ),
        (
            "Local Engine :28129",
            [str(ENGINE_PY), "local_engine.py", "--reload"],
            ENGINE_DIR,
        ),
        (
            "Web Admin :3000",
            [_npm(), "run", "dev"],
            ADMIN_DIR,
        ),
        (
            "Desktop UI :3001",
            [_npx(), "next", "dev", "-H", "127.0.0.1", "-p", "3001"],
            UI_DIR,
        ),
    ]

    print("=" * 60)
    print("  FB Page Automator - start all services")
    print("=" * 60)

    procs: list[subprocess.Popen] = []
    for title, args, cwd in services:
        procs.append(_spawn(title, args, cwd))
        time.sleep(0.6)  # tránh đụng port / race lúc khởi động

    print()
    print("Da mo 4 cua so. URL:")
    print("  - VPS API      http://127.0.0.1:8000/docs")
    print("  - Local Engine http://127.0.0.1:28129/docs")
    print("  - Web Admin    http://127.0.0.1:3000")
    print("  - Desktop UI   http://127.0.0.1:3001")
    print()
    print("Giu cua so nay mo. Ctrl+C = thoat launcher (cua so service van chay).")
    print("Muon tat het: dong tung cua so service.")
    print("=" * 60)

    def _on_sigint(_sig, _frame):
        print("\nLauncher thoat. Cua so service van doc lap - dong tay neu muon dung.")
        sys.exit(0)

    signal.signal(signal.SIGINT, _on_sigint)
    if hasattr(signal, "SIGTERM"):
        signal.signal(signal.SIGTERM, _on_sigint)

    # `cmd /c start` tra ve ngay (code=0) sau khi mo cua so — khong poll Popen.
    # Chi giu launcher song de ban de theo doi.
    try:
        while True:
            time.sleep(3600)
    except KeyboardInterrupt:
        _on_sigint(None, None)


if __name__ == "__main__":
    main()
