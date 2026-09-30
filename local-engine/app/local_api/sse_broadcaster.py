"""
sse_broadcaster.py
SSE (Server-Sent Events) broadcaster.
Desktop UI lắng nghe stream này tại: GET http://127.0.0.1:28129/stream
"""
import asyncio
import json
import logging
from datetime import datetime, timezone, timedelta
from typing import AsyncGenerator

logger = logging.getLogger(__name__)

VN_TZ = timezone(timedelta(hours=7))

# Queue toàn cục chia sẻ giữa các module
_event_queue: asyncio.Queue = asyncio.Queue(maxsize=1000)


def broadcast(level: str, message: str, uid: str = None, extra: dict = None):
    """
    Đẩy một event vào queue để stream về Desktop UI.
    Hàm này có thể gọi từ bất kỳ thread nào (thread-safe).
    Args:
        level: 'info' | 'success' | 'warning' | 'error'
        message: Nội dung log hiển thị trên terminal UI.
        uid: UID tài khoản liên quan (nếu có).
        extra: Dữ liệu bổ sung tùy ý.
    """
    event = {
        "time": datetime.now(VN_TZ).strftime("%H:%M:%S"),
        "level": level,
        "message": message,
        "uid": uid,
        **(extra or {}),
    }
    try:
        _event_queue.put_nowait(event)
    except asyncio.QueueFull:
        logger.warning("SSE queue full, dropping event")


def broadcast_sync(level: str, message: str, uid: str = None, extra: dict = None):
    """
    Version đồng bộ của broadcast — dùng trong thread thông thường
    (không phải async context).
    """
    import threading

    def _push():
        asyncio.run(asyncio.sleep(0))
        broadcast(level, message, uid, extra)

    threading.Thread(target=_push, daemon=True).start()


async def event_stream() -> AsyncGenerator[str, None]:
    """
    Async generator phát SSE events về client.
    Được gắn vào route GET /stream của FastAPI.
    """
    # Gửi heartbeat ban đầu để xác nhận kết nối
    yield f"data: {json.dumps({'type': 'connected', 'message': 'SSE stream connected'})}\n\n"

    while True:
        try:
            # Chờ event mới tối đa 25 giây, sau đó gửi heartbeat
            event = await asyncio.wait_for(_event_queue.get(), timeout=25.0)
            payload = json.dumps(event, ensure_ascii=False)
            yield f"data: {payload}\n\n"
        except asyncio.TimeoutError:
            # Heartbeat để giữ kết nối không bị timeout
            yield f"data: {json.dumps({'type': 'heartbeat'})}\n\n"
        except asyncio.CancelledError:
            logger.info("SSE stream client disconnected")
            break
        except Exception as e:
            logger.error(f"SSE stream error: {e}")
            break
