"""
hwid_collector.py
Thu thập Mainboard UUID và CPU Serial Number, tạo HWID bằng SHA-256.
Hoạt động trên Windows qua lệnh wmic.
"""
import subprocess
import hashlib
import logging

logger = logging.getLogger(__name__)


def _run_wmic(query: str) -> str:
    """Chạy lệnh wmic và trả về output sạch."""
    try:
        result = subprocess.run(
            query,
            shell=True,
            capture_output=True,
            text=True,
            timeout=10
        )
        lines = result.stdout.strip().splitlines()
        # Lọc dòng rỗng và tiêu đề
        for line in lines:
            line = line.strip()
            if line and line.lower() not in ("uuid", "processorid", "serialnumber", ""):
                return line
    except Exception as e:
        logger.warning(f"wmic query failed: {e}")
    return "UNKNOWN"


def get_mainboard_uuid() -> str:
    """Lấy UUID của mainboard."""
    return _run_wmic("wmic csproduct get uuid")


def get_cpu_serial() -> str:
    """Lấy ProcessorId của CPU."""
    return _run_wmic("wmic cpu get processorid")


def get_hwid() -> str:
    """
    Tạo HWID bằng cách kết hợp UUID mainboard + CPU ID rồi băm SHA-256.
    Trả về chuỗi hex 64 ký tự.
    """
    uuid = get_mainboard_uuid()
    cpu_id = get_cpu_serial()
    raw = f"{uuid}::{cpu_id}"
    hwid = hashlib.sha256(raw.encode("utf-8")).hexdigest()
    logger.info(f"HWID generated from raw='{raw[:20]}...' -> {hwid[:16]}...")
    return hwid


if __name__ == "__main__":
    print(f"Mainboard UUID : {get_mainboard_uuid()}")
    print(f"CPU Serial     : {get_cpu_serial()}")
    print(f"HWID (SHA-256) : {get_hwid()}")
