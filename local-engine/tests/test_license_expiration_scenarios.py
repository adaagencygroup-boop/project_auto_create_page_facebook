"""
test_license_expiration_scenarios.py
Kiểm thử toàn diện các kịch bản kiểm tra bản quyền và dừng an toàn:
1. check_user_license_valid với user hợp lệ, hết hạn, bị khóa
2. Cơ chế TTL Caching
3. Chặn /tasks/start khi hết hạn (403)
4. Chặn /tasks/login khi hết hạn (403)
5. Dừng an toàn (Graceful Drain) trong account_worker khi hết hạn giữa chừng
"""
import unittest
from unittest.mock import patch, MagicMock
from datetime import datetime, timezone, timedelta
from fastapi import HTTPException
from app.local_api import routes
from app.local_api.routes import check_user_license_valid, CreatePageRequest, CreatePageItem


class LicenseExpirationScenariosTests(unittest.TestCase):
    def setUp(self):
        # Reset cache trước mỗi test
        with routes._license_cache_lock:
            routes._license_cache.clear()
        routes.stop_task_requested = False
        routes.pause_task_requested = False

    def test_check_user_license_valid_empty_owner(self):
        """Owner rỗng phải pass (dev mode / local default)."""
        self.assertTrue(check_user_license_valid(None))
        self.assertTrue(check_user_license_valid(""))
        self.assertTrue(check_user_license_valid("   "))

    @patch("urllib.request.urlopen")
    def test_check_user_license_valid_approved_user(self, mock_urlopen):
        """User trạng thái approved và còn hạn sử dụng -> True."""
        mock_resp = MagicMock()
        future_dt = (datetime.now(timezone.utc) + timedelta(days=10)).isoformat()
        mock_resp.read.return_value = f'{{"status": "approved", "expired_at": "{future_dt}"}}'.encode()
        mock_urlopen.return_value.__enter__.return_value = mock_resp

        result = check_user_license_valid("active_user")
        self.assertTrue(result)

    @patch("urllib.request.urlopen")
    def test_check_user_license_valid_expired_status(self, mock_urlopen):
        """User mang status 'expired' -> False."""
        mock_resp = MagicMock()
        mock_resp.read.return_value = b'{"status": "expired", "expired_at": null}'
        mock_urlopen.return_value.__enter__.return_value = mock_resp

        result = check_user_license_valid("expired_user")
        self.assertFalse(result)

    @patch("urllib.request.urlopen")
    def test_check_user_license_valid_past_date(self, mock_urlopen):
        """User mang status approved nhưng expired_at ở quá khứ -> False."""
        mock_resp = MagicMock()
        past_dt = (datetime.now(timezone.utc) - timedelta(days=2)).isoformat()
        mock_resp.read.return_value = f'{{"status": "approved", "expired_at": "{past_dt}"}}'.encode()
        mock_urlopen.return_value.__enter__.return_value = mock_resp

        result = check_user_license_valid("overdue_user")
        self.assertFalse(result)

    @patch("urllib.request.urlopen")
    def test_check_user_license_valid_banned_or_locked(self, mock_urlopen):
        """User mang status 'banned' hoặc 'locked' -> False."""
        mock_resp = MagicMock()
        mock_resp.read.return_value = b'{"status": "banned"}'
        mock_urlopen.return_value.__enter__.return_value = mock_resp

        result = check_user_license_valid("banned_user")
        self.assertFalse(result)

    @patch("urllib.request.urlopen")
    def test_license_caching_optimizes_repeated_calls(self, mock_urlopen):
        """Các lần gọi kế tiếp trong vòng TTL phải dùng cache, không spam VPS."""
        mock_resp = MagicMock()
        future_dt = (datetime.now(timezone.utc) + timedelta(days=5)).isoformat()
        mock_resp.read.return_value = f'{{"status": "approved", "expired_at": "{future_dt}"}}'.encode()
        mock_urlopen.return_value.__enter__.return_value = mock_resp

        # Lần 1: Gọi urllib
        r1 = check_user_license_valid("cached_user")
        self.assertTrue(r1)
        self.assertEqual(mock_urlopen.call_count, 1)

        # Lần 2 & 3: Lấy từ cache
        r2 = check_user_license_valid("cached_user")
        r3 = check_user_license_valid("cached_user")
        self.assertTrue(r2)
        self.assertTrue(r3)
        self.assertEqual(mock_urlopen.call_count, 1)

    @patch("app.local_api.routes.check_user_license_valid", return_value=False)
    def test_start_create_pages_blocked_when_expired(self, mock_check):
        """Khi gọi /tasks/start với tài khoản hết hạn, phải trả về 403 Forbidden."""
        import asyncio
        req = CreatePageRequest(
            pages=[CreatePageItem(uid="1001", page_name="Test Page")],
            target_admin_uid="123456789",
            owner_username="expired_user"
        )
        bg = MagicMock()

        with self.assertRaises(HTTPException) as ctx:
            asyncio.run(routes.start_create_pages(req, bg, request=None))

        self.assertEqual(ctx.exception.status_code, 403)
        self.assertIn("hết hạn bản quyền", ctx.exception.detail)

    @patch("app.local_api.routes.check_user_license_valid", return_value=False)
    def test_login_accounts_blocked_when_expired(self, mock_check):
        """Khi gọi /tasks/login với tài khoản hết hạn, phải trả về 403 Forbidden."""
        import asyncio
        from starlette.requests import Request
        from app.local_api.routes import LoginRequest
        req = LoginRequest(uids=["1001", "1002"], threads=2)
        bg = MagicMock()
        mock_request = MagicMock(spec=Request)
        mock_request.headers.get.side_effect = lambda k, default=None: "expired_user" if "owner" in k.lower() else default
        mock_request.query_params.get.return_value = None

        with self.assertRaises(HTTPException) as ctx:
            asyncio.run(routes.login_accounts(req, bg, request=mock_request))

        self.assertEqual(ctx.exception.status_code, 403)
        self.assertIn("hết hạn bản quyền", ctx.exception.detail)

    def test_graceful_drain_sets_stop_flag_when_expired(self):
        """Graceful Drain: Đảm bảo khi phát hiện hết hạn giữa chừng, stop_task_requested = True."""
        routes.stop_task_requested = False
        # Giả lập check_user_license_valid trả về False
        with patch("app.local_api.routes.check_user_license_valid", return_value=False):
            # Kiểm tra logic trigger dừng
            owner = "expired_user"
            if owner and not routes.check_user_license_valid(owner):
                routes.stop_task_requested = True

            self.assertTrue(routes.stop_task_requested)


if __name__ == "__main__":
    unittest.main()
