"""
test_page_creator_flow.py
Unit & Integration test suite cho toàn bộ luồng Tạo Page Backend (local-engine):
  1. Thành công chuẩn (Standard Success Flow với Gemini AI & phân quyền Admin)
  2. Xử lý khi Admin trùng UID nick tạo (Matching UID) - Cấp quyền bỏ qua UI delegation
  3. Tự động Fallback khi Gemini AI lỗi hoặc thiếu API key
  4. Nick không tồn tại trong Local DB
  5. Đóng trình duyệt Live cũ để nhường quyền ưu tiên (Preempt Live Browser)
  6. Mất phiên Facebook / Checkpoint khiến ensure_logged_in thất bại -> Ghi nhận FAILED
  7. Dừng khẩn cấp trước khi mở trình duyệt
  8. Dừng khẩn cấp giữa chừng trước khi phân quyền Admin -> Ghi nhận PARTIAL
  9. Cơ chế Dừng chỉ đóng driver scope="creator" (Isolate stop scope)
  10. Tạm dừng (Pause) và Tiếp tục (Resume)
  11. Trạng thái tác vụ (/tasks/status)
  12. Bắt đầu tác vụ với threads clamp [1, 10] và repeat_count
  13. Phân quyền Admin trực tiếp (run_share_admin): matching UID tự động bỏ qua UI modal
  14. Làm sạch Page URL trả về chuẩn xác
"""
import asyncio
import unittest
from unittest.mock import Mock, patch, MagicMock

import app.local_api.routes as routes
from app.automation.page_flow import clean_facebook_page_url
from app.automation.share_admin_flow import run_share_admin


class PageCreatorFlowTests(unittest.TestCase):

    def setUp(self):
        routes.stop_task_requested = False
        routes.pause_task_requested = False
        routes.current_task_status["running"] = False

        # Mock giải mã mật khẩu bằng HWID để không phụ thuộc vào machine key
        self.decrypt_patcher = patch("app.database.encryption.decrypt", return_value="dummy_decrypted_pwd")
        self.mock_decrypt = self.decrypt_patcher.start()

        # Mock AccountRepo.update_login_status để không đụng DB disk
        self.update_status_patcher = patch("app.database.local_db.AccountRepo.update_login_status")
        self.mock_update_status = self.update_status_patcher.start()

        # Mock validate_image & media downloader để chạy siêu tốc, không IO/Pillow
        self.val_img_patcher = patch("app.integrations.media_downloader.validate_image", return_value=True)
        self.mock_val_img = self.val_img_patcher.start()

        self.gen_media_patcher = patch("app.integrations.media_downloader.generate_ai_page_media", return_value="dummy.jpg")
        self.mock_gen_media = self.gen_media_patcher.start()

        self.placeholder_patcher = patch("app.integrations.media_downloader.create_placeholder_image", return_value="dummy.jpg")
        self.mock_placeholder = self.placeholder_patcher.start()

        # Mock finalize_page mặc định trả về Facebook profile page
        self.finalize_patcher = patch(
            "app.automation.page_flow.finalize_page",
            return_value="https://www.facebook.com/profile.php?id=61599988887777",
        )
        self.mock_finalize = self.finalize_patcher.start()

    def tearDown(self):
        routes.stop_task_requested = False
        routes.pause_task_requested = False
        self.decrypt_patcher.stop()
        self.update_status_patcher.stop()
        self.val_img_patcher.stop()
        self.gen_media_patcher.stop()
        self.placeholder_patcher.stop()
        self.finalize_patcher.stop()

    # ── Test Case 1: Luồng tạo Page thành công chuẩn (Happy Path) ──
    @patch("app.local_api.sse_broadcaster.broadcast")
    @patch("app.database.local_db.PageRepo.create")
    @patch("app.database.local_db.AccountRepo.get_by_uid")
    @patch("app.database.local_db.SettingRepo.get")
    @patch("app.integrations.gemini_client.GeminiClient")
    @patch("app.automation.browser_manager.create_driver")
    @patch("app.automation.browser_manager.close_driver_for_uid")
    @patch("app.automation.browser_manager.get_profile_lock")
    @patch("app.automation.login_flow.ensure_logged_in")
    @patch("app.automation.page_flow.run_page_creation")
    @patch("app.automation.share_admin_flow.run_share_admin")
    def test_create_page_standard_success(
        self,
        mock_share_admin,
        mock_run_page,
        mock_ensure_login,
        mock_get_lock,
        mock_close_driver,
        mock_create_driver,
        mock_gemini,
        mock_setting_get,
        mock_get_account,
        mock_page_create,
        mock_broadcast,
    ):
        lock_mock = MagicMock()
        mock_get_lock.return_value = lock_mock

        acc = Mock()
        acc.uid = "10001"
        acc.password = "encrypted_pass"
        acc.two_fa = None
        acc.proxy = None
        acc.cookie = "c_user=10001"
        mock_get_account.return_value = acc

        mock_setting_get.side_effect = lambda db, k: "dummy_gemini_key" if k == "gemini_api_key" else "gemini-3.8-flash"
        mock_ai_instance = mock_gemini.return_value
        mock_ai_instance.generate_page_content.return_value = {
            "category": "Thời trang & Phụ kiện",
            "bio": "Cửa hàng thời trang cao cấp",
            "post_content": "Chào mừng đến với shop!",
            "avatar_prompt": "fashion logo",
            "cover_prompt": "fashion banner",
            "post_image_prompt": "fashion product",
        }

        driver_mock = MagicMock()
        mock_create_driver.return_value = driver_mock
        mock_ensure_login.return_value = {"success": True, "reloaded": False}

        mock_run_page.return_value = {
            "success": True,
            "page_url": "https://www.facebook.com/profile.php?id=61599988887777",
            "page_name": "Shop Thoi Trang",
        }
        mock_share_admin.return_value = {"success": True}

        page_item = {"uid": "10001", "page_name": "Shop Thoi Trang", "phone": "0987654321"}
        routes._create_page_worker(page_item, target_admin_uid="20002", country_code="+84")

        # 1. create_driver được gọi với scope="creator"
        mock_create_driver.assert_called_once_with("10001", proxy=None, scope="creator")
        # 2. Phân quyền admin được gọi cho target_admin_uid
        mock_share_admin.assert_called_once()
        # 3. PageRepo.create lưu trạng thái SUCCESS
        mock_page_create.assert_called_once()
        saved_data = mock_page_create.call_args[0][1]
        self.assertEqual(saved_data["status"], "SUCCESS")
        self.assertEqual(saved_data["creator_fb_uid"], "10001")
        self.assertEqual(saved_data["shared_admin_uid"], "20002")
        self.assertEqual(saved_data["page_url"], "https://www.facebook.com/profile.php?id=61599988887777")
        driver_mock.quit.assert_called()

    # ── Test Case 2: Admin trùng nick tạo (Matching UID) -> Pass creator_uid vào share_admin ──
    @patch("app.local_api.sse_broadcaster.broadcast")
    @patch("app.database.local_db.PageRepo.create")
    @patch("app.database.local_db.AccountRepo.get_by_uid")
    @patch("app.database.local_db.SettingRepo.get", return_value=None)
    @patch("app.automation.browser_manager.create_driver")
    @patch("app.automation.browser_manager.close_driver_for_uid")
    @patch("app.automation.browser_manager.get_profile_lock")
    @patch("app.automation.login_flow.ensure_logged_in", return_value={"success": True})
    @patch("app.automation.page_flow.run_page_creation")
    @patch("app.automation.share_admin_flow.run_share_admin")
    def test_create_page_matching_admin_uid_passes_same_uid(
        self,
        mock_share_admin,
        mock_run_page,
        mock_ensure_login,
        mock_get_lock,
        mock_close_driver,
        mock_create_driver,
        mock_setting_get,
        mock_get_account,
        mock_page_create,
        mock_broadcast,
    ):
        mock_get_lock.return_value = MagicMock()
        acc = Mock(uid="10001", password="enc", two_fa=None, proxy=None, cookie="")
        mock_get_account.return_value = acc

        mock_create_driver.return_value = MagicMock()
        mock_run_page.return_value = {
            "success": True,
            "page_url": "https://www.facebook.com/MySameUidPage",
            "page_name": "My Same UID Page",
        }
        mock_share_admin.return_value = {"success": True, "page_url": "https://www.facebook.com/MySameUidPage"}

        page_item = {"uid": "10001", "page_name": "My Same UID Page"}
        routes._create_page_worker(page_item, target_admin_uid="10001", country_code="+84")

        # Phân quyền admin được gọi với creator_uid=10001 và target_admin_uid=10001
        mock_share_admin.assert_called_once()
        _, kwargs = mock_share_admin.call_args
        self.assertEqual(kwargs["creator_uid"], "10001")
        self.assertEqual(kwargs["target_admin_uid"], "10001")

        mock_page_create.assert_called_once()
        saved = mock_page_create.call_args[0][1]
        self.assertEqual(saved["status"], "SUCCESS")

    # ── Test Case 3: Fallback khi Gemini AI lỗi / Không có Key ──
    @patch("app.local_api.sse_broadcaster.broadcast")
    @patch("app.database.local_db.PageRepo.create")
    @patch("app.database.local_db.AccountRepo.get_by_uid")
    @patch("app.database.local_db.SettingRepo.get", return_value="dummy_key")
    @patch("app.integrations.gemini_client.GeminiClient")
    @patch("app.automation.browser_manager.create_driver")
    @patch("app.automation.browser_manager.close_driver_for_uid")
    @patch("app.automation.browser_manager.get_profile_lock")
    @patch("app.automation.login_flow.ensure_logged_in", return_value={"success": True})
    @patch("app.automation.page_flow.run_page_creation")
    @patch("app.automation.share_admin_flow.run_share_admin", return_value={"success": True})
    def test_create_page_gemini_fallback_on_error(
        self,
        mock_share_admin,
        mock_run_page,
        mock_ensure_login,
        mock_get_lock,
        mock_close_driver,
        mock_create_driver,
        mock_gemini,
        mock_setting_get,
        mock_get_account,
        mock_page_create,
        mock_broadcast,
    ):
        mock_get_lock.return_value = MagicMock()
        acc = Mock(uid="10001", password="enc", two_fa=None, proxy=None, cookie="")
        mock_get_account.return_value = acc

        ai_mock = mock_gemini.return_value
        ai_mock.generate_page_content.side_effect = RuntimeError("429 Resource Exhausted")

        mock_create_driver.return_value = MagicMock()
        mock_run_page.return_value = {"success": True, "page_url": "https://facebook.com/fallback-page"}

        page_item = {"uid": "10001", "page_name": "Fallback Test"}
        routes._create_page_worker(page_item, target_admin_uid="10001")

        mock_run_page.assert_called_once()
        args, kwargs = mock_run_page.call_args
        self.assertEqual(kwargs.get("category") or args[2], "Dịch vụ kinh doanh")
        self.assertEqual(kwargs.get("page_name") or args[1], "Fallback Test")

    # ── Test Case 4: Đóng trình duyệt Live cũ trước khi tạo Page (Preempt) ──
    @patch("app.local_api.sse_broadcaster.broadcast")
    @patch("app.database.local_db.AccountRepo.get_by_uid", return_value=None)
    @patch("app.automation.browser_manager.close_driver_for_uid")
    @patch("app.automation.browser_manager.get_profile_lock")
    def test_create_page_preempts_live_browser(
        self,
        mock_get_lock,
        mock_close_driver,
        mock_get_account,
        mock_broadcast,
    ):
        mock_get_lock.return_value = MagicMock()
        page_item = {"uid": "61594904154052", "page_name": "Test Preempt"}
        routes._create_page_worker(page_item, target_admin_uid="61594904154052")

        mock_close_driver.assert_called_once_with("61594904154052")

    # ── Test Case 5: Hết hạn phiên Facebook và tự đăng nhập lại thất bại ──
    @patch("app.local_api.sse_broadcaster.broadcast")
    @patch("app.database.local_db.PageRepo.create")
    @patch("app.database.local_db.AccountRepo.get_by_uid")
    @patch("app.database.local_db.SettingRepo.get", return_value=None)
    @patch("app.automation.browser_manager.create_driver")
    @patch("app.automation.browser_manager.close_driver_for_uid")
    @patch("app.automation.browser_manager.get_profile_lock")
    @patch("app.automation.login_flow.ensure_logged_in")
    @patch("app.automation.page_flow.run_page_creation")
    def test_create_page_session_expired_fails(
        self,
        mock_run_page,
        mock_ensure_login,
        mock_get_lock,
        mock_close_driver,
        mock_create_driver,
        mock_setting_get,
        mock_get_account,
        mock_page_create,
        mock_broadcast,
    ):
        mock_get_lock.return_value = MagicMock()
        acc = Mock(uid="10001", password="enc", two_fa=None, proxy=None, cookie="")
        mock_get_account.return_value = acc

        driver_mock = MagicMock()
        mock_create_driver.return_value = driver_mock

        mock_ensure_login.return_value = {"success": False, "error": "Account checkpointed"}

        page_item = {"uid": "10001", "page_name": "Fail Test"}
        routes._create_page_worker(page_item, target_admin_uid="10001")

        mock_run_page.assert_not_called()
        mock_page_create.assert_called_once()
        saved = mock_page_create.call_args[0][1]
        self.assertEqual(saved["status"], "FAILED")
        self.assertIn("checkpointed", saved["log_detail"])

    # ── Test Case 6: Dừng khẩn cấp trước khi mở trình duyệt ──
    @patch("app.local_api.sse_broadcaster.broadcast")
    @patch("app.database.local_db.AccountRepo.get_by_uid")
    @patch("app.automation.browser_manager.create_driver")
    @patch("app.automation.browser_manager.get_profile_lock")
    def test_create_page_stop_requested_early_abort(
        self,
        mock_get_lock,
        mock_create_driver,
        mock_get_account,
        mock_broadcast,
    ):
        mock_get_lock.return_value = MagicMock()
        routes.stop_task_requested = True

        page_item = {"uid": "10001", "page_name": "Abort Test"}
        routes._create_page_worker(page_item, target_admin_uid="10001")

        mock_create_driver.assert_not_called()

    # ── Test Case 7: Dừng khẩn cấp trước khi cấp quyền Admin -> Lưu trạng thái PARTIAL ──
    @patch("app.local_api.sse_broadcaster.broadcast")
    @patch("app.database.local_db.PageRepo.create")
    @patch("app.database.local_db.AccountRepo.get_by_uid")
    @patch("app.database.local_db.SettingRepo.get", return_value=None)
    @patch("app.automation.browser_manager.create_driver")
    @patch("app.automation.browser_manager.close_driver_for_uid")
    @patch("app.automation.browser_manager.get_profile_lock")
    @patch("app.automation.login_flow.ensure_logged_in", return_value={"success": True})
    @patch("app.automation.page_flow.run_page_creation", return_value={"success": True, "page_url": "https://facebook.com/partial-page"})
    @patch("app.automation.share_admin_flow.run_share_admin")
    def test_create_page_stop_mid_wizard_records_partial(
        self,
        mock_share_admin,
        mock_run_page,
        mock_ensure_login,
        mock_get_lock,
        mock_close_driver,
        mock_create_driver,
        mock_setting_get,
        mock_get_account,
        mock_page_create,
        mock_broadcast,
    ):
        mock_get_lock.return_value = MagicMock()
        acc = Mock(uid="10001", password="enc", two_fa=None, proxy=None, cookie="")
        mock_get_account.return_value = acc
        mock_create_driver.return_value = MagicMock()

        # Khi finalize_page chạy xong, người dùng bấm Dừng khẩn cấp
        def simulate_finalize_then_stop(*args, **kwargs):
            routes.stop_task_requested = True
            return "https://facebook.com/partial-page"

        self.mock_finalize.side_effect = simulate_finalize_then_stop

        page_item = {"uid": "10001", "page_name": "Partial Page"}
        routes._create_page_worker(page_item, target_admin_uid="20002")

        mock_share_admin.assert_not_called()
        mock_page_create.assert_called_once()
        saved = mock_page_create.call_args[0][1]
        self.assertEqual(saved["status"], "PARTIAL")
        self.assertEqual(saved["page_name"], "Partial Page")

    # ── Test Case 8: Dừng khẩn cấp CHỈ đóng driver scope="creator" ──
    @patch("app.local_api.sse_broadcaster.broadcast")
    @patch("app.local_api.routes.close_scoped_active_drivers")
    def test_stop_tasks_closes_only_creator_scope(
        self,
        mock_close_scoped,
        mock_broadcast,
    ):
        res = asyncio.run(routes.stop_tasks())
        self.assertTrue(res["stopped"])
        self.assertTrue(routes.stop_task_requested)
        self.assertFalse(routes.pause_task_requested)
        mock_close_scoped.assert_called_once_with(scope="creator", force=True)

    # ── Test Case 9: Tạm dừng (Pause) và Tiếp tục (Resume) ──
    @patch("app.local_api.sse_broadcaster.broadcast")
    def test_pause_and_resume_tasks(self, mock_broadcast):
        # Pause
        res_pause = asyncio.run(routes.pause_tasks())
        self.assertTrue(res_pause["paused"])
        self.assertTrue(routes.pause_task_requested)

        # Resume
        res_resume = asyncio.run(routes.resume_tasks())
        self.assertTrue(res_resume["resumed"])
        self.assertFalse(routes.pause_task_requested)

    # ── Test Case 10: Task Status Endpoint ──
    def test_get_task_status(self):
        routes.current_task_status["running"] = True
        routes.pause_task_requested = True
        routes.stop_task_requested = False

        status = asyncio.run(routes.get_task_status())
        self.assertTrue(status["running"])
        self.assertTrue(status["paused"])
        self.assertFalse(status["stopped"])

    # ── Test Case 11: start_create_pages validate Threads clamp [1, 10] ──
    @patch("asyncio.create_task")
    @patch("app.local_api.sse_broadcaster.broadcast")
    def test_start_create_pages_clamps_threads_and_sets_status(self, mock_broadcast, mock_create_task):
        mock_bg = MagicMock()
        req = routes.CreatePageRequest(
            pages=[routes.CreatePageItem(uid="10001", page_name="Page 1")],
            target_admin_uid="20002",
            threads=99,  # Vượt quá 10 luồng -> Phải tự động kẹp về 10
            repeat_count=3,
            delay_min=2,
            delay_max=5,
        )
        res = asyncio.run(routes.start_create_pages(req, mock_bg))
        self.assertTrue(res["started"])
        self.assertEqual(res["count"], 1)
        self.assertEqual(routes.current_task_status["threads"], 10)
        self.assertEqual(routes.current_task_status["repeat_count"], 3)
        self.assertTrue(routes.current_task_status["running"])
        mock_create_task.assert_called_once()

    # ── Test Case 12: Phân quyền admin trực tiếp (run_share_admin) bỏ qua UI khi matching UID ──
    @patch("app.automation.share_admin_flow._post_welcome_content")
    @patch("app.automation.share_admin_flow.human_sleep")
    def test_run_share_admin_matching_uid_skips_ui(self, mock_sleep, mock_post_welcome):
        driver = MagicMock()
        driver.current_url = "https://www.facebook.com/profile.php?id=615988887777"

        res = run_share_admin(
            driver=driver,
            target_admin_uid="10001",
            creator_password="plain_password",
            post_content="Welcome everyone!",
            creator_uid="10001",
        )

        self.assertTrue(res["success"])
        self.assertEqual(res["page_url"], "https://www.facebook.com/profile.php?id=615988887777")
        # Không điều hướng vào trang quản lý phân quyền FB
        driver.get.assert_not_called()
        # Đã gọi đăng bài chào mừng
        mock_post_welcome.assert_called_once_with(driver, "Welcome everyone!", None)

    # ── Test Case 13: Làm sạch Page URL trả về chuẩn xác ──
    def test_clean_facebook_page_url(self):
        self.assertEqual(
            clean_facebook_page_url("https://www.facebook.com/profile.php?id=61594528997640&sk=about"),
            "https://www.facebook.com/profile.php?id=61594528997640",
        )
        self.assertEqual(
            clean_facebook_page_url("https://www.facebook.com/cuahangthoitrang123/?ref=pages_manager"),
            "https://www.facebook.com/cuahangthoitrang123",
        )
        self.assertEqual(
            clean_facebook_page_url("https://www.facebook.com/pages/creation/?ref_type=launch_point"),
            "",
        )


class PageCreatorConcurrencyTests(unittest.IsolatedAsyncioTestCase):
    """
    Kịch bản kiểm thử Chạy song song nhiều luồng & nhiều tài khoản (Concurrency & Multi-threading):
      C1. Semaphore giới hạn số luồng thực thi đồng thời (không vượt quá threads cấu hình).
      C2. Profile Lock: Các page cùng 1 UID phải chạy tuần tự, không bao giờ mở 2 trình duyệt cùng UID một lúc.
      C3. Cô lập lỗi (Fault Isolation): 1 luồng bị lỗi/crash không làm sập hoặc chặn các luồng khác.
      C4. Vòng lặp nhiều lần (repeat_count > 1): Thực thi đầy đủ tất cả các page qua từng vòng lặp.
      C5. Dừng khẩn cấp giữa chừng khi nhiều luồng đang chạy: Huỷ task asyncio và ngắt hàng đợi còn lại.
    """

    def setUp(self):
        routes.stop_task_requested = False
        routes.pause_task_requested = False
        routes.current_task_status["running"] = False

        self.decrypt_patcher = patch("app.database.encryption.decrypt", return_value="dummy_decrypted_pwd")
        self.mock_decrypt = self.decrypt_patcher.start()

        self.update_status_patcher = patch("app.database.local_db.AccountRepo.update_login_status")
        self.mock_update_status = self.update_status_patcher.start()

        self.val_img_patcher = patch("app.integrations.media_downloader.validate_image", return_value=True)
        self.mock_val_img = self.val_img_patcher.start()

        self.gen_media_patcher = patch("app.integrations.media_downloader.generate_ai_page_media", return_value="dummy.jpg")
        self.mock_gen_media = self.gen_media_patcher.start()

        self.placeholder_patcher = patch("app.integrations.media_downloader.create_placeholder_image", return_value="dummy.jpg")
        self.mock_placeholder = self.placeholder_patcher.start()

        self.setting_patcher = patch("app.database.local_db.SettingRepo.get", return_value=None)
        self.mock_setting = self.setting_patcher.start()

        self.gemini_patcher = patch("app.integrations.gemini_client.GeminiClient")
        self.mock_gemini = self.gemini_patcher.start()

        self.finalize_patcher = patch(
            "app.automation.page_flow.finalize_page",
            return_value="https://www.facebook.com/profile.php?id=61599988887777",
        )
        self.mock_finalize = self.finalize_patcher.start()

    def tearDown(self):
        routes.stop_task_requested = False
        routes.pause_task_requested = False
        self.decrypt_patcher.stop()
        self.update_status_patcher.stop()
        self.val_img_patcher.stop()
        self.gen_media_patcher.stop()
        self.placeholder_patcher.stop()
        self.setting_patcher.stop()
        self.gemini_patcher.stop()
        self.finalize_patcher.stop()

    # ── Test C1: Semaphore giới hạn số luồng đồng thời ──
    @patch("app.local_api.sse_broadcaster.broadcast")
    @patch("app.local_api.routes._create_page_worker")
    async def test_concurrency_semaphore_limits_parallel_workers(self, mock_worker, mock_broadcast):
        import threading
        import time

        active_workers = 0
        max_concurrent_seen = 0
        lock = threading.Lock()

        def slow_worker(item, *args, **kwargs):
            nonlocal active_workers, max_concurrent_seen
            with lock:
                active_workers += 1
                if active_workers > max_concurrent_seen:
                    max_concurrent_seen = active_workers
            time.sleep(0.04)
            with lock:
                active_workers -= 1

        mock_worker.side_effect = slow_worker

        req = routes.CreatePageRequest(
            pages=[
                routes.CreatePageItem(uid=f"1000{i}", page_name=f"Page {i}")
                for i in range(6)
            ],
            target_admin_uid="20002",
            threads=3,  # Cấu hình 3 luồng song song
            delay_min=0,
            delay_max=0,
            repeat_count=1,
        )

        mock_bg = MagicMock()
        await routes.start_create_pages(req, mock_bg)
        self.assertIsNotNone(routes.active_creator_task)
        await routes.active_creator_task

        # Số worker chạy đồng thời tối đa chính xác bằng 3 (không vượt quá 3 luồng)
        self.assertEqual(max_concurrent_seen, 3)
        self.assertEqual(mock_worker.call_count, 6)
        self.assertFalse(routes.current_task_status["running"])

    # ── Test C2: Profile Lock tuần tự hoá các Page trùng UID ──
    @patch("app.local_api.sse_broadcaster.broadcast")
    @patch("app.automation.browser_manager.create_driver")
    @patch("app.automation.login_flow.ensure_logged_in", return_value={"success": True})
    @patch("app.automation.page_flow.run_page_creation", return_value={"success": True, "page_url": "https://fb.com/page"})
    @patch("app.automation.share_admin_flow.run_share_admin", return_value={"success": True})
    @patch("app.database.local_db.PageRepo.create")
    @patch("app.database.local_db.AccountRepo.get_by_uid")
    @patch("app.database.encryption.decrypt", return_value="plain_pwd")
    async def test_concurrency_same_uid_serialized_by_profile_lock(
        self,
        mock_decrypt,
        mock_get_acc,
        mock_page_create,
        mock_share_admin,
        mock_run_page,
        mock_ensure_login,
        mock_create_driver,
        mock_broadcast,
    ):
        import threading
        import time

        acc = Mock(uid="10001", password="enc", two_fa=None, proxy=None, cookie="")
        mock_get_acc.return_value = acc

        active_same_uid = 0
        max_same_uid_seen = 0
        lock = threading.Lock()

        def slow_page_creation(*args, **kwargs):
            nonlocal active_same_uid, max_same_uid_seen
            with lock:
                active_same_uid += 1
                if active_same_uid > max_same_uid_seen:
                    max_same_uid_seen = active_same_uid
            time.sleep(0.04)
            with lock:
                active_same_uid -= 1
            return {"success": True, "page_url": "https://fb.com/page"}

        mock_run_page.side_effect = slow_page_creation

        # 2 pages cùng 1 UID '10001', dù cấu hình 2 luồng
        req = routes.CreatePageRequest(
            pages=[
                routes.CreatePageItem(uid="10001", page_name="Page 1A"),
                routes.CreatePageItem(uid="10001", page_name="Page 1B"),
            ],
            target_admin_uid="20002",
            threads=2,
            delay_min=0,
            delay_max=0,
            repeat_count=1,
        )

        mock_bg = MagicMock()
        await routes.start_create_pages(req, mock_bg)
        await routes.active_creator_task

        # Nhờ Profile Lock của nick 10001, tại 1 thời điểm chỉ có ĐÚNG 1 worker chạy
        self.assertEqual(max_same_uid_seen, 1)
        self.assertEqual(mock_page_create.call_count, 2)

    # ── Test C3: Cô lập lỗi giữa các luồng (Fault Isolation) ──
    @patch("app.local_api.sse_broadcaster.broadcast")
    @patch("app.local_api.routes._create_page_worker")
    async def test_concurrency_fault_isolation_one_crash_does_not_stop_others(
        self,
        mock_worker,
        mock_broadcast,
    ):
        results = []

        def worker_with_one_failure(item, *args, **kwargs):
            if item["uid"] == "10001":
                results.append((item["uid"], "CRASHED"))
                raise RuntimeError("Simulated crash for 10001")
            else:
                results.append((item["uid"], "SUCCESS"))

        mock_worker.side_effect = worker_with_one_failure

        req = routes.CreatePageRequest(
            pages=[
                routes.CreatePageItem(uid="10001", page_name="Crash Page"),
                routes.CreatePageItem(uid="10002", page_name="Success Page"),
            ],
            target_admin_uid="20002",
            threads=2,
            delay_min=0,
            delay_max=0,
            repeat_count=1,
        )

        mock_bg = MagicMock()
        await routes.start_create_pages(req, mock_bg)
        await routes.active_creator_task

        self.assertEqual(len(results), 2)
        self.assertIn(("10001", "CRASHED"), results)
        self.assertIn(("10002", "SUCCESS"), results)
        self.assertFalse(routes.current_task_status["running"])

    # ── Test C4: Vòng lặp nhiều lần (repeat_count > 1) với đa luồng ──
    @patch("app.local_api.sse_broadcaster.broadcast")
    @patch("app.local_api.routes._create_page_worker")
    async def test_concurrency_repeat_count_multiple_loops(
        self,
        mock_worker,
        mock_broadcast,
    ):
        processed_pages = []

        def tracking_worker(item, *args, **kwargs):
            processed_pages.append(item["page_name"])

        mock_worker.side_effect = tracking_worker

        req = routes.CreatePageRequest(
            pages=[
                routes.CreatePageItem(uid="10001", page_name="P1"),
                routes.CreatePageItem(uid="10002", page_name="P2"),
            ],
            target_admin_uid="20002",
            threads=2,
            delay_min=0,
            delay_max=0,
            repeat_count=3,  # 3 vòng lặp x 2 pages = 6 executions
        )

        mock_bg = MagicMock()
        await routes.start_create_pages(req, mock_bg)
        await routes.active_creator_task

        self.assertEqual(len(processed_pages), 6)
        self.assertEqual(processed_pages.count("P1"), 3)
        self.assertEqual(processed_pages.count("P2"), 3)

    # ── Test C4b: Kịch bản 10 page x 5 account (Vòng 1 chạy 5 page, Vòng 2 chạy 5 page tiếp theo) ──
    @patch("app.local_api.sse_broadcaster.broadcast")
    @patch("app.local_api.routes._create_page_worker")
    async def test_concurrency_repeat_rounds_five_accounts_ten_pages(
        self,
        mock_worker,
        mock_broadcast,
    ):
        execution_order = []

        def tracking_worker(item, *args, **kwargs):
            execution_order.append((item["uid"], item["page_name"], item.get("loop_round", 1)))

        mock_worker.side_effect = tracking_worker

        # 10 pages được frontend chia đều: 5 nick x 2 vòng
        pages = [
            routes.CreatePageItem(uid="10001", page_name="Page 1", loop_round=1),
            routes.CreatePageItem(uid="10002", page_name="Page 2", loop_round=1),
            routes.CreatePageItem(uid="10003", page_name="Page 3", loop_round=1),
            routes.CreatePageItem(uid="10004", page_name="Page 4", loop_round=1),
            routes.CreatePageItem(uid="10005", page_name="Page 5", loop_round=1),
            routes.CreatePageItem(uid="10001", page_name="Page 6", loop_round=2),
            routes.CreatePageItem(uid="10002", page_name="Page 7", loop_round=2),
            routes.CreatePageItem(uid="10003", page_name="Page 8", loop_round=2),
            routes.CreatePageItem(uid="10004", page_name="Page 9", loop_round=2),
            routes.CreatePageItem(uid="10005", page_name="Page 10", loop_round=2),
        ]

        req = routes.CreatePageRequest(
            pages=pages,
            target_admin_uid="20002",
            threads=3,
            delay_min=0,
            delay_max=0,
            repeat_count=2,
        )

        mock_bg = MagicMock()
        await routes.start_create_pages(req, mock_bg)
        await routes.active_creator_task

        self.assertEqual(len(execution_order), 10)
        # Kiểm tra mỗi nick 10001..10005 đều tạo đúng 2 page: 1 page ở Vòng 1, 1 page ở Vòng 2
        for uid in ["10001", "10002", "10003", "10004", "10005"]:
            nick_pages = [p for p in execution_order if p[0] == uid]
            self.assertEqual(len(nick_pages), 2)
            self.assertEqual(nick_pages[0][2], 1)  # Vòng 1
            self.assertEqual(nick_pages[1][2], 2)  # Vòng 2

    # ── Test C4c: Kịch bản số lẻ: 7 page x 5 account x 2 vòng lặp ──
    @patch("app.local_api.sse_broadcaster.broadcast")
    @patch("app.local_api.routes._create_page_worker")
    async def test_concurrency_odd_pages_seven_pages_five_accounts(
        self,
        mock_worker,
        mock_broadcast,
    ):
        execution_order = []

        def tracking_worker(item, *args, **kwargs):
            execution_order.append((item["uid"], item["page_name"], item.get("loop_round", 1)))

        mock_worker.side_effect = tracking_worker

        # 7 pages: Vòng 1 có 5 nick chạy, Vòng 2 chỉ còn 2 nick (10001, 10002) chạy
        pages = [
            routes.CreatePageItem(uid="10001", page_name="Page 1", loop_round=1),
            routes.CreatePageItem(uid="10002", page_name="Page 2", loop_round=1),
            routes.CreatePageItem(uid="10003", page_name="Page 3", loop_round=1),
            routes.CreatePageItem(uid="10004", page_name="Page 4", loop_round=1),
            routes.CreatePageItem(uid="10005", page_name="Page 5", loop_round=1),
            routes.CreatePageItem(uid="10001", page_name="Page 6", loop_round=2),
            routes.CreatePageItem(uid="10002", page_name="Page 7", loop_round=2),
        ]

        req = routes.CreatePageRequest(
            pages=pages,
            target_admin_uid="20002",
            threads=3,
            delay_min=0,
            delay_max=0,
            repeat_count=2,
        )

        mock_bg = MagicMock()
        await routes.start_create_pages(req, mock_bg)
        await routes.active_creator_task

        self.assertEqual(len(execution_order), 7)
        # Vòng 1 có đủ 5 nick chạy 5 page
        round_1_items = [p for p in execution_order if p[2] == 1]
        self.assertEqual(len(round_1_items), 5)
        # Vòng 2 chỉ có đúng 2 nick chạy 2 page còn lại (vì danh sách chỉ có 7 page)
        round_2_items = [p for p in execution_order if p[2] == 2]
        self.assertEqual(len(round_2_items), 2)
        # 2 nick chạy vòng 2 là 2 nick khác nhau
        self.assertEqual(len(set(p[0] for p in round_2_items)), 2)

    # ── Test C4d: Nick 3 xong trước ở Vòng 1 sẽ bốc ngay Page 6 (Page đầu tiên của Vòng 2) ──
    @patch("app.local_api.sse_broadcaster.broadcast")
    @patch("app.local_api.routes._create_page_worker")
    async def test_concurrency_fastest_account_claims_first_page_of_round_2(
        self,
        mock_worker,
        mock_broadcast,
    ):
        import time
        execution_order = []

        def worker_func(item, *args, **kwargs):
            uid = item["uid"]
            page_name = item["page_name"]
            # Cho nick 10003 chạy siêu nhanh ở Vòng 1 (xong trước các nick khác)
            if uid == "10003" and page_name == "Page 3":
                time.sleep(0.001)
            elif item.get("loop_round", 1) == 1:
                time.sleep(0.03)
            execution_order.append((uid, page_name, item.get("loop_round", 1)))
            return {"success": True}

        mock_worker.side_effect = worker_func

        pages = [
            routes.CreatePageItem(uid="10001", page_name="Page 1", loop_round=1),
            routes.CreatePageItem(uid="10002", page_name="Page 2", loop_round=1),
            routes.CreatePageItem(uid="10003", page_name="Page 3", loop_round=1),
            routes.CreatePageItem(uid="10004", page_name="Page 4", loop_round=1),
            routes.CreatePageItem(uid="10005", page_name="Page 5", loop_round=1),
            routes.CreatePageItem(uid="10001", page_name="Page 6", loop_round=2),
            routes.CreatePageItem(uid="10002", page_name="Page 7", loop_round=2),
            routes.CreatePageItem(uid="10003", page_name="Page 8", loop_round=2),
            routes.CreatePageItem(uid="10004", page_name="Page 9", loop_round=2),
            routes.CreatePageItem(uid="10005", page_name="Page 10", loop_round=2),
        ]

        req = routes.CreatePageRequest(
            pages=pages,
            target_admin_uid="20002",
            threads=5,
            delay_min=0,
            delay_max=0,
            repeat_count=2,
        )

        mock_bg = MagicMock()
        await routes.start_create_pages(req, mock_bg)
        await routes.active_creator_task

        self.assertEqual(len(execution_order), 10)
        # Nick 10003 xong Vòng 1 trước tiên -> phải bốc được Page 6 ở Vòng 2!
        nick_3_pages = [p for p in execution_order if p[0] == "10003"]
        self.assertEqual(len(nick_3_pages), 2)
        self.assertEqual(nick_3_pages[0], ("10003", "Page 3", 1))  # Vòng 1
        self.assertEqual(nick_3_pages[1], ("10003", "Page 6", 2))  # Vòng 2: Bốc đúng Page 6!

    # ── Test C4e: Nick lỗi nặng ở Vòng 1 dừng lại, các nick sống khác tiếp tục bốc Vòng 2 ──
    @patch("app.local_api.sse_broadcaster.broadcast")
    @patch("app.local_api.routes._create_page_worker")
    async def test_concurrency_faulty_account_stops_healthy_accounts_continue_round2(
        self,
        mock_worker,
        mock_broadcast,
    ):
        execution_order = []

        def worker_func(item, *args, **kwargs):
            uid = item["uid"]
            if uid == "10002":
                execution_order.append((uid, item["page_name"], "FAILED"))
                return {"success": False, "reason": "checkpoint"}
            execution_order.append((uid, item["page_name"], item.get("loop_round", 1)))
            return {"success": True}

        mock_worker.side_effect = worker_func

        pages = [
            routes.CreatePageItem(uid="10001", page_name="Page 1", loop_round=1),
            routes.CreatePageItem(uid="10002", page_name="Page 2", loop_round=1),
            routes.CreatePageItem(uid="10003", page_name="Page 3", loop_round=1),
            routes.CreatePageItem(uid="10001", page_name="Page 4", loop_round=2),
            routes.CreatePageItem(uid="10002", page_name="Page 5", loop_round=2),
            routes.CreatePageItem(uid="10003", page_name="Page 6", loop_round=2),
        ]

        req = routes.CreatePageRequest(
            pages=pages,
            target_admin_uid="20002",
            threads=3,
            delay_min=0,
            delay_max=0,
            repeat_count=2,
        )

        mock_bg = MagicMock()
        await routes.start_create_pages(req, mock_bg)
        await routes.active_creator_task

        # Nick 10002 bị lỗi ở Vòng 1 -> không bao giờ nhận page ở Vòng 2
        nick_2_tasks = [p for p in execution_order if p[0] == "10002"]
        self.assertEqual(len(nick_2_tasks), 1)
        self.assertEqual(nick_2_tasks[0][2], "FAILED")

        # Các nick 10001 và 10003 sống bình thường -> hoàn tất cả Vòng 1 và Vòng 2
        self.assertEqual(len([p for p in execution_order if p[0] == "10001" and p[2] == 2]), 1)
        self.assertEqual(len([p for p in execution_order if p[0] == "10003" and p[2] == 2]), 1)

    # ── Test C4f: 2 hoặc nhiều nick cùng xong 1 lúc tuyệt đối không bao giờ bốc trùng 1 page ──
    @patch("app.local_api.sse_broadcaster.broadcast")
    @patch("app.local_api.routes._create_page_worker")
    async def test_concurrency_simultaneous_finish_cannot_claim_same_page(
        self,
        mock_worker,
        mock_broadcast,
    ):
        claimed_round_2 = []

        def worker_func(item, *args, **kwargs):
            # Tất cả các nick cùng hoàn thành Vòng 1 đồng thời và lao vào bốc Vòng 2
            if item.get("loop_round", 1) == 2:
                claimed_round_2.append((item["uid"], item["page_name"]))
            return {"success": True}

        mock_worker.side_effect = worker_func

        pages = [
            routes.CreatePageItem(uid="10001", page_name="P1", loop_round=1),
            routes.CreatePageItem(uid="10002", page_name="P2", loop_round=1),
            routes.CreatePageItem(uid="10003", page_name="P3", loop_round=1),
            routes.CreatePageItem(uid="10004", page_name="P4", loop_round=1),
            routes.CreatePageItem(uid="10005", page_name="P5", loop_round=1),
            routes.CreatePageItem(uid="10001", page_name="P6", loop_round=2),
            routes.CreatePageItem(uid="10002", page_name="P7", loop_round=2),
            routes.CreatePageItem(uid="10003", page_name="P8", loop_round=2),
            routes.CreatePageItem(uid="10004", page_name="P9", loop_round=2),
            routes.CreatePageItem(uid="10005", page_name="P10", loop_round=2),
        ]

        req = routes.CreatePageRequest(
            pages=pages,
            target_admin_uid="20002",
            threads=5,
            delay_min=0,
            delay_max=0,
            repeat_count=2,
        )

        mock_bg = MagicMock()
        await routes.start_create_pages(req, mock_bg)
        await routes.active_creator_task

        # Kiểm tra ở Vòng 2: Có đúng 5 page được bốc
        self.assertEqual(len(claimed_round_2), 5)
        # Các page được bốc ở Vòng 2 phải hoàn toàn duy nhất (tập hợp 5 phần tử khác nhau, không có trùng lặp)
        round_2_page_names = [p[1] for p in claimed_round_2]
        self.assertEqual(len(set(round_2_page_names)), 5)
        self.assertEqual(set(round_2_page_names), {"P6", "P7", "P8", "P9", "P10"})
        # Mỗi nick nhận đúng 1 page ở Vòng 2
        round_2_uids = [p[0] for p in claimed_round_2]
        self.assertEqual(len(set(round_2_uids)), 5)

    # ── Test C5: Dừng khẩn cấp giữa chừng khi nhiều luồng đang chạy ──
    @patch("app.local_api.sse_broadcaster.broadcast")
    @patch("app.local_api.routes.close_scoped_active_drivers")
    @patch("app.local_api.routes._create_page_worker")
    async def test_concurrency_emergency_stop_halts_queue(
        self,
        mock_worker,
        mock_close_scoped,
        mock_broadcast,
    ):
        import time

        started_items = []

        def worker_func(item, *args, **kwargs):
            started_items.append(item["page_name"])
            time.sleep(0.08)

        mock_worker.side_effect = worker_func

        req = routes.CreatePageRequest(
            pages=[
                routes.CreatePageItem(uid=f"1000{i}", page_name=f"Page {i}")
                for i in range(8)
            ],
            target_admin_uid="20002",
            threads=2,
            delay_min=0,
            delay_max=0,
            repeat_count=1,
        )

        mock_bg = MagicMock()
        await routes.start_create_pages(req, mock_bg)

        # Chờ batch đầu tiên khởi chạy, sau đó gọi stop_tasks()
        await asyncio.sleep(0.03)
        stop_res = await routes.stop_tasks()
        self.assertTrue(stop_res["stopped"])

        await routes.active_creator_task

        # Hàng đợi 8 task bị ngắt sớm, số task khởi chạy ít hơn 8
        self.assertLess(len(started_items), 8)
        self.assertFalse(routes.current_task_status["running"])
        mock_close_scoped.assert_called_with(scope="creator", force=True)

    # ── Test C6: Phân quyền admin thất bại -> Ghi nhận trạng thái FAILED ──
    @patch("app.local_api.sse_broadcaster.broadcast")
    @patch("app.database.local_db.PageRepo.create")
    @patch("app.database.local_db.AccountRepo.get_by_uid")
    @patch("app.database.local_db.SettingRepo.get", return_value=None)
    @patch("app.integrations.gemini_client.GeminiClient")
    @patch("app.automation.browser_manager.create_driver")
    @patch("app.automation.browser_manager.close_driver_for_uid")
    @patch("app.automation.browser_manager.get_profile_lock")
    @patch("app.automation.login_flow.ensure_logged_in", return_value={"success": True, "reloaded": False})
    @patch("app.automation.page_flow.run_page_creation")
    @patch("app.automation.share_admin_flow.run_share_admin")
    def test_failed_admin_delegation_records_failed_status(
        self,
        mock_share_admin,
        mock_run_page,
        mock_ensure_login,
        mock_get_lock,
        mock_close_driver,
        mock_create_driver,
        mock_gemini,
        mock_setting_get,
        mock_get_account,
        mock_page_create,
        mock_broadcast,
    ):
        mock_get_lock.return_value = MagicMock()
        acc = Mock(uid="10001", password="enc", two_fa=None, proxy=None, cookie="c_user=10001")
        mock_get_account.return_value = acc
        mock_create_driver.return_value = MagicMock()

        mock_run_page.return_value = {
            "success": True,
            "page_url": "https://www.facebook.com/MyNewPage",
            "page_name": "My New Page",
        }
        # Admin delegation thất bại do sai password hoặc Facebook chặn
        mock_share_admin.return_value = {"success": False, "error": "Sai mật khẩu xác nhận"}

        page_item = {"uid": "10001", "page_name": "My New Page"}
        res = routes._create_page_worker(page_item, target_admin_uid="20002", country_code="+84")

        self.assertTrue(res["success"])
        self.assertEqual(res["status"], "PARTIAL")
        mock_page_create.assert_called_once()
        saved = mock_page_create.call_args[0][1]
        self.assertEqual(saved["status"], "PARTIAL")
        self.assertIn("cấp quyền Admin thất bại", saved["log_detail"])

    # ── Test C7: ensure_personal_profile phát hiện và xóa cookie i_user ──
    def test_ensure_personal_profile_cleans_i_user_cookie(self):
        from app.automation.login_flow import ensure_personal_profile

        driver = MagicMock()
        driver.get_cookie.side_effect = lambda k: (
            {"name": "i_user", "value": "999888777"} if k == "i_user"
            else {"name": "c_user", "value": "10001"} if k == "c_user"
            else None
        )

        res = ensure_personal_profile(driver, uid="10001")
        self.assertTrue(res)
        driver.delete_cookie.assert_called_once_with("i_user")
        driver.get.assert_called_once_with("https://www.facebook.com")

    # ── Test C8: Khi nick lỗi ở vòng 1, các page vòng 2 tồn đọng được broadcast failed và all_finished ──
    @patch("app.local_api.routes.broadcast")
    @patch("app.local_api.routes._create_page_worker", return_value={"success": False, "reason": "checkpoint"})
    @patch("app.local_api.routes.close_scoped_active_drivers")
    async def test_unprocessed_round_pages_cancelled_on_early_failure(
        self,
        mock_close_scoped,
        mock_worker,
        mock_broadcast,
    ):
        req = routes.CreatePageRequest(
            pages=[
                routes.CreatePageItem(uid="10001", page_name="Page Round 1", loop_round=1),
                routes.CreatePageItem(uid="10001", page_name="Page Round 2", loop_round=2),
            ],
            target_admin_uid="20002",
            threads=1,
            delay_min=0,
            delay_max=0,
            repeat_count=2,
        )

        mock_bg = MagicMock()
        await routes.start_create_pages(req, mock_bg)
        await routes.active_creator_task

        # Worker chỉ được gọi 1 lần (vòng 1), vòng 2 không được gọi do nick đã dừng
        self.assertEqual(mock_worker.call_count, 1)

        # Kiểm tra broadcast có gửi action="failed" cho Page Round 2
        broadcast_extras = [call.kwargs.get("extra", {}) for call in mock_broadcast.call_args_list if call.kwargs]
        failed_extras = [ex for ex in broadcast_extras if ex.get("action") == "failed" and ex.get("page_name") == "Page Round 2"]
        self.assertTrue(len(failed_extras) > 0)
        self.assertIn("gặp lỗi ở vòng trước", failed_extras[0]["error"])

        # Kiểm tra broadcast có gửi action="all_finished"
        finished_extras = [ex for ex in broadcast_extras if ex.get("action") == "all_finished"]
        self.assertTrue(len(finished_extras) > 0)
        self.assertFalse(finished_extras[0]["running"])


if __name__ == "__main__":
    unittest.main()


