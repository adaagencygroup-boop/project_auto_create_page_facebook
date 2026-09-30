"""
test_timezone.py
Kiểm thử chuẩn hóa múi giờ Việt Nam (UTC+7 / Asia/Ho_Chi_Minh) cho Backend:
- Helper to_vn_iso
- CreatedPage created_at default và serialization
- SSE Broadcaster time format
"""
import re
import unittest
from datetime import datetime, timezone, timedelta
from app.database.local_db import (
    Base, engine, SessionLocal, CreatedPage, PageRepo, to_vn_iso, VN_TZ, utc_now
)
from app.local_api.sse_broadcaster import broadcast, _event_queue


class TimezoneStandardizationTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        Base.metadata.create_all(bind=engine)

    def setUp(self):
        self.db = SessionLocal()

    def tearDown(self):
        self.db.close()

    def test_to_vn_iso_with_none(self):
        """to_vn_iso(None) phải trả về None mà không gây lỗi."""
        self.assertIsNone(to_vn_iso(None))

    def test_to_vn_iso_converts_naive_utc_to_vietnam_time(self):
        """Datetime naive lưu dạng UTC phải được chuyển đổi đúng +7 tiếng và có đuôi +07:00."""
        # 15:30:00 UTC = 22:30:00 Vietnam time
        utc_naive = datetime(2026, 9, 29, 15, 30, 0)
        vn_iso = to_vn_iso(utc_naive)
        self.assertEqual(vn_iso, "2026-09-29T22:30:00+07:00")

    def test_to_vn_iso_converts_aware_utc_to_vietnam_time(self):
        """Datetime UTC có timezone info phải được chuyển đổi chính xác sang +07:00."""
        utc_aware = datetime(2026, 9, 29, 15, 30, 0, tzinfo=timezone.utc)
        vn_iso = to_vn_iso(utc_aware)
        self.assertEqual(vn_iso, "2026-09-29T22:30:00+07:00")

    def test_to_vn_iso_midnight_crossing(self):
        """Kiểm tra thời điểm giao ngày: 20:00 UTC ngày 28 phải là 03:00 sáng ngày 29 tại VN."""
        utc_crossing = datetime(2026, 9, 28, 20, 0, 0)
        vn_iso = to_vn_iso(utc_crossing)
        self.assertEqual(vn_iso, "2026-09-29T03:00:00+07:00")

    def test_created_page_model_created_at_default_and_serialization(self):
        """CreatedPage mặc định lưu datetime hợp lệ và khi serialize qua to_vn_iso mang đuôi +07:00."""
        page = PageRepo.create(self.db, {
            "creator_fb_uid": "test_uid_tz",
            "shared_admin_uid": "test_admin_tz",
            "page_name": "Test TZ Fanpage",
            "page_category": "Doanh nghiệp",
            "page_url": "https://facebook.com/test-tz",
            "status": "SUCCESS",
            "log_detail": "Tạo thành công",
        })
        self.assertIsNotNone(page.id)
        self.assertIsNotNone(page.created_at)

        serialized = to_vn_iso(page.created_at)
        self.assertIsNotNone(serialized)
        self.assertTrue(serialized.endswith("+07:00"), f"Expected string to end with +07:00, got {serialized}")

        # Dọn dẹp bản ghi test
        self.db.delete(page)
        self.db.commit()

    def test_sse_broadcaster_generates_vietnam_time(self):
        """SSE broadcast phải sinh trường 'time' theo định dạng HH:mm:ss khớp với giờ VN hiện tại."""
        broadcast("info", "Test timezone log", uid="test_uid")
        self.assertFalse(_event_queue.empty())
        event = _event_queue.get_nowait()
        self.assertIn("time", event)

        # Định dạng HH:MM:SS
        self.assertTrue(re.match(r"^\d{2}:\d{2}:\d{2}$", event["time"]), f"Invalid time format: {event['time']}")

        # Giờ hiện tại theo VN_TZ
        expected_hour = datetime.now(VN_TZ).strftime("%H")
        self.assertEqual(event["time"].split(":")[0], expected_hour)


if __name__ == "__main__":
    unittest.main()
