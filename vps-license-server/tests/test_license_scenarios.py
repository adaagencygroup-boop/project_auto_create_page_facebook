"""
test_license_scenarios.py
Kiểm thử toàn diện các luồng nghiệp vụ trên VPS License Server:
1. Xác thực bản quyền (active user, expired user, hwid mismatch, banned user, pending user)
2. Tra cứu profile và tự động đồng bộ trạng thái hết hạn (/me)
3. Gia hạn bản quyền (admin extend) tự động kích hoạt lại user hết hạn -> approved
4. Trừ ngày bản quyền (admin deduct) làm hết hạn user -> expired
5. Kiểm tra thông báo hệ thống (SystemNotification) được tạo tương ứng
"""
import unittest
import asyncio
from datetime import datetime, timedelta
from unittest.mock import MagicMock, patch
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from fastapi import HTTPException
from starlette.requests import Request

from app.core.database import Base
from app.models.user import User
from app.models.notification import SystemNotification
from app.models.user_session import UserSession
from app.models.admin_activity_log import AdminActivityLog
from app.core.security import hash_password
from app.schemas.auth_schema import LicenseVerifyRequest
from app.schemas.admin_schema import ExtendDaysPayload
from app.api.v1 import auth, admin


class VPSLicenseScenariosTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        # Dùng SQLite In-Memory Database hoàn toàn độc lập cho test
        cls.engine = create_engine(
            "sqlite:///:memory:",
            connect_args={"check_same_thread": False}
        )
        cls.Session = sessionmaker(autocommit=False, autoflush=False, bind=cls.engine)
        Base.metadata.create_all(bind=cls.engine)

    def setUp(self):
        # Dọn dẹp dữ liệu trước mỗi test case
        self.db = self.Session()
        self.db.query(AdminActivityLog).delete()
        self.db.query(SystemNotification).delete()
        self.db.query(UserSession).delete()
        self.db.query(User).delete()
        self.db.commit()

        # Tạo request mock
        self.mock_req = MagicMock(spec=Request)
        self.mock_req.headers = {"user-agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64)"}
        self.mock_req.client = MagicMock()
        self.mock_req.client.host = "127.0.0.1"

    def tearDown(self):
        self.db.close()

    def test_verify_license_active_user(self):
        """User hợp lệ và còn hạn sử dụng: Đăng nhập thành công, status=approved, days_remaining > 0."""
        future_dt = datetime.utcnow() + timedelta(days=15)
        user = User(
            username="active_user",
            password_hash=hash_password("secret123"),
            contact_info="active@fb.com",
            hwid="HWID_TEST_01",
            status="approved",
            role="user",
            expired_at=future_dt,
        )
        self.db.add(user)
        self.db.commit()

        req = LicenseVerifyRequest(
            username="active_user",
            password="secret123",
            hwid="HWID_TEST_01"
        )
        res = asyncio.run(auth.verify_license(req, self.mock_req, self.db))

        self.assertEqual(res.status, "approved")
        self.assertGreater(res.days_remaining, 10)
        self.assertTrue(bool(res.access_token))
        self.assertEqual(res.username, "active_user")

    def test_verify_license_expired_user_allows_login_with_status_expired(self):
        """User hết hạn bản quyền: Vẫn cho phép đăng nhập lấy token, status cập nhật 'expired', days_remaining=0."""
        past_dt = datetime.utcnow() - timedelta(days=2)
        user = User(
            username="expired_user",
            password_hash=hash_password("secret123"),
            contact_info="expired@fb.com",
            hwid="HWID_TEST_02",
            status="approved",  # Vốn là approved nhưng expired_at ở quá khứ
            role="user",
            expired_at=past_dt,
        )
        self.db.add(user)
        self.db.commit()

        req = LicenseVerifyRequest(
            username="expired_user",
            password="secret123",
            hwid="HWID_TEST_02"
        )
        res = asyncio.run(auth.verify_license(req, self.mock_req, self.db))

        # Phải cho login thành công để vào xem trang Hết Hạn
        self.assertEqual(res.status, "expired")
        self.assertEqual(res.days_remaining, 0)
        self.assertTrue(bool(res.access_token))

        # Database phải được đồng bộ status sang 'expired'
        db_user = self.db.query(User).filter(User.username == "expired_user").first()
        self.assertEqual(db_user.status, "expired")

    def test_verify_license_banned_user_blocked(self):
        """User bị banned/khóa: Bị từ chối đăng nhập với mã 403."""
        user = User(
            username="banned_user",
            password_hash=hash_password("secret123"),
            contact_info="banned@fb.com",
            hwid="HWID_TEST_03",
            status="banned",
            role="user",
        )
        self.db.add(user)
        self.db.commit()

        req = LicenseVerifyRequest(
            username="banned_user",
            password="secret123",
            hwid="HWID_TEST_03"
        )
        with self.assertRaises(HTTPException) as ctx:
            asyncio.run(auth.verify_license(req, self.mock_req, self.db))

        self.assertEqual(ctx.exception.status_code, 403)
        self.assertIn("BANNED", ctx.exception.detail)

    def test_verify_license_pending_user_blocked(self):
        """User đang chờ duyệt (pending): Bị từ chối đăng nhập với mã 403 ACCOUNT_PENDING."""
        user = User(
            username="pending_user",
            password_hash=hash_password("secret123"),
            contact_info="pending@fb.com",
            hwid="HWID_TEST_04",
            status="pending",
            role="user",
        )
        self.db.add(user)
        self.db.commit()

        req = LicenseVerifyRequest(
            username="pending_user",
            password="secret123",
            hwid="HWID_TEST_04"
        )
        with self.assertRaises(HTTPException) as ctx:
            asyncio.run(auth.verify_license(req, self.mock_req, self.db))

        self.assertEqual(ctx.exception.status_code, 403)
        self.assertIn("PENDING", ctx.exception.detail)

    def test_verify_license_hwid_mismatch_blocked(self):
        """Sai HWID máy tính: Bị từ chối đăng nhập với mã 403 ERR_HWID_MISMATCH."""
        user = User(
            username="hwid_user",
            password_hash=hash_password("secret123"),
            contact_info="hwid@fb.com",
            hwid="ORIGINAL_MACHINE_HWID",
            status="approved",
            role="user",
            expired_at=datetime.utcnow() + timedelta(days=30),
        )
        self.db.add(user)
        self.db.commit()

        req = LicenseVerifyRequest(
            username="hwid_user",
            password="secret123",
            hwid="DIFFERENT_MACHINE_HWID"
        )
        with self.assertRaises(HTTPException) as ctx:
            asyncio.run(auth.verify_license(req, self.mock_req, self.db))

        self.assertEqual(ctx.exception.status_code, 403)
        self.assertIn("ERR_HWID_MISMATCH", ctx.exception.detail)

    def test_get_my_profile_auto_syncs_expiration(self):
        """API /me tự động chuyển trạng thái user thành expired khi expired_at ở quá khứ."""
        past_dt = datetime.utcnow() - timedelta(days=1)
        user = User(
            username="profile_user",
            password_hash=hash_password("secret123"),
            contact_info="profile@fb.com",
            hwid="HWID_05",
            status="approved",
            role="user",
            expired_at=past_dt,
        )
        self.db.add(user)
        self.db.commit()

        profile = asyncio.run(auth.get_my_profile(username="profile_user", authorization=None, db=self.db))
        self.assertEqual(profile.status, "expired")
        self.assertEqual(profile.days_remaining, 0)

    @patch("app.api.v1.admin.broadcast_client_event")
    def test_admin_extend_user_reactivates_expired_license(self, mock_broadcast):
        """Admin gia hạn (+30 ngày): User hết hạn được tự động mở lại trạng thái approved."""
        past_dt = datetime.utcnow() - timedelta(days=5)
        user = User(
            username="renew_user",
            password_hash=hash_password("secret123"),
            contact_info="renew@fb.com",
            status="expired",
            role="user",
            expired_at=past_dt,
        )
        self.db.add(user)
        self.db.commit()

        payload = ExtendDaysPayload(days=30)
        asyncio.run(admin.extend_user(self.mock_req, user.id, payload, self.db))

        self.db.refresh(user)
        self.assertEqual(user.status, "approved")
        self.assertGreater(user.expired_at, datetime.utcnow())

        # Kiểm tra thông báo tạo ra cho user
        notif = self.db.query(SystemNotification).filter(SystemNotification.user_id == user.id).first()
        self.assertIsNotNone(notif)
        self.assertEqual(notif.type, "LICENSE_EXTENDED")
        self.assertIn("+30 ngày", notif.message)

        # Kiểm tra SSE broadcast được gọi với action='extended'
        mock_broadcast.assert_called_once()
        args, kwargs = mock_broadcast.call_args
        self.assertEqual(args[0], "renew_user")
        self.assertEqual(kwargs.get("action"), "extended")

    @patch("app.api.v1.admin.broadcast_client_event")
    def test_admin_deduct_days_expires_user(self, mock_broadcast):
        """Admin trừ ngày khiến expired_at lùi về quá khứ: Trạng thái tự động chuyển thành expired."""
        user = User(
            username="deduct_user",
            password_hash=hash_password("secret123"),
            contact_info="deduct@fb.com",
            status="approved",
            role="user",
            expired_at=datetime.utcnow() + timedelta(days=2),
        )
        self.db.add(user)
        self.db.commit()

        # Trừ 10 ngày
        payload = ExtendDaysPayload(days=-10)
        asyncio.run(admin.extend_user(self.mock_req, user.id, payload, self.db))

        self.db.refresh(user)
        self.assertEqual(user.status, "expired")
        self.assertLess(user.expired_at, datetime.utcnow())

        # Kiểm tra thông báo
        notif = self.db.query(SystemNotification).filter(SystemNotification.user_id == user.id).first()
        self.assertIsNotNone(notif)
        self.assertEqual(notif.type, "ACCOUNT_ALERT")

        # Kiểm tra SSE broadcast được gọi với action='expired'
        mock_broadcast.assert_called_once()
        args, kwargs = mock_broadcast.call_args
        self.assertEqual(args[0], "deduct_user")
        self.assertEqual(kwargs.get("action"), "expired")

    def test_days_remaining_rounding_consistency_under_24h(self):
        """Khi hạn còn dưới 24h (ví dụ 18 tiếng nữa tới ngày mai), cả User và Admin đều tính ra 1 ngày."""
        # 18 tiếng nữa
        tomorrow_18h = datetime.utcnow() + timedelta(hours=18)
        user = User(
            username="last_day_user",
            password_hash=hash_password("secret123"),
            contact_info="last@fb.com",
            hwid="HWID_LAST_01",
            status="approved",
            role="user",
            expired_at=tomorrow_18h,
        )
        self.db.add(user)
        self.db.commit()

        # 1. User verify_license
        req = LicenseVerifyRequest(
            username="last_day_user",
            password="secret123",
            hwid="HWID_LAST_01"
        )
        verify_res = asyncio.run(auth.verify_license(req, self.mock_req, self.db))
        self.assertEqual(verify_res.days_remaining, 1, "User verify-license phải trả về 1 ngày khi còn 18h")
        self.assertEqual(verify_res.status, "approved")

        # 2. User get_my_profile
        profile_res = asyncio.run(auth.get_my_profile(username="last_day_user", authorization=None, db=self.db))
        self.assertEqual(profile_res.days_remaining, 1, "User /me phải trả về 1 ngày khi còn 18h")
        self.assertEqual(profile_res.status, "approved")

        # 3. Admin _days_remaining
        admin_days = admin._days_remaining(user)
        self.assertEqual(admin_days, 1, "Admin _days_remaining phải trả về 1 ngày khi còn 18h")


if __name__ == "__main__":
    unittest.main()
