import asyncio
import json
import os
import sys
import tempfile
import unittest
from pathlib import Path
from unittest.mock import MagicMock, patch

LOCAL_ENGINE_DIR = Path(__file__).resolve().parents[1]
if str(LOCAL_ENGINE_DIR) not in sys.path:
    sys.path.insert(0, str(LOCAL_ENGINE_DIR))


class TestCreatorBackendUpgrades(unittest.TestCase):
    def test_01_sqlite_migration_and_remember_admin_name(self):
        from sqlalchemy import create_engine, text
        from sqlalchemy.orm import sessionmaker
        from app.database.local_db import CreatedPage, PageRepo

        with tempfile.TemporaryDirectory() as tmpdir:
            db_file = os.path.join(tmpdir, "test_mig.db")
            eng = create_engine(f"sqlite:///{db_file}")
            with eng.begin() as conn:
                conn.execute(text(
                    """
                    CREATE TABLE created_pages (
                        id INTEGER PRIMARY KEY AUTOINCREMENT,
                        owner_username VARCHAR(100),
                        creator_fb_uid VARCHAR(50) NOT NULL,
                        shared_admin_uid VARCHAR(50) NOT NULL,
                        page_name VARCHAR(255) NOT NULL,
                        page_category VARCHAR(100),
                        page_url TEXT,
                        status VARCHAR(30) NOT NULL,
                        log_detail TEXT,
                        created_at DATETIME
                    )
                    """
                ))
                conn.execute(text(
                    "INSERT INTO created_pages (creator_fb_uid, shared_admin_uid, page_name, status) "
                    "VALUES ('1001', '9001', 'Old Page', 'SUCCESS')"
                ))

            with eng.connect() as conn:
                cols = [r[1] for r in conn.execute(text("PRAGMA table_info(created_pages)")).fetchall()]
                if "shared_admin_name" not in cols:
                    conn.execute(text("ALTER TABLE created_pages ADD COLUMN shared_admin_name VARCHAR(150) DEFAULT ''"))
                    conn.commit()
                if "run_log" not in cols:
                    conn.execute(text("ALTER TABLE created_pages ADD COLUMN run_log TEXT"))
                    conn.commit()

            Session = sessionmaker(bind=eng)
            with Session() as db:
                p = PageRepo.create(db, {
                    "creator_fb_uid": "1002",
                    "shared_admin_uid": "9001",
                    "page_name": "New Page",
                    "status": "PARTIAL",
                    "run_log": "[10:00:00] test log",
                })
                self.assertEqual(p.shared_admin_name, "")
                self.assertEqual(p.run_log, "[10:00:00] test log")

                updated = PageRepo.remember_admin_name(db, "9001", "Nguyen Van A")
                self.assertEqual(updated, 2)
                rows = db.query(CreatedPage).filter(CreatedPage.shared_admin_uid == "9001").all()
                self.assertTrue(all(r.shared_admin_name == "Nguyen Van A" for r in rows))
            eng.dispose()

    def test_02_page_flow_country_code_matches_and_xhr_error(self):
        from app.automation.page_flow import _country_code_matches, _wait_create_page_result
        from app.local_api import routes

        self.assertFalse(_country_code_matches("Country code, US +1", "+84"))
        self.assertFalse(_country_code_matches("Country code, BS +1242", "+1"))
        self.assertTrue(_country_code_matches("Country code, VN +84", "+84"))
        self.assertTrue(_country_code_matches("Mã quốc gia, Việt Nam +84", "+84"))

        driver = MagicMock()
        driver.execute_script.return_value = {"error": "You have created too many Pages recently"}
        routes.stop_task_requested = False
        routes.pause_task_requested = False
        with patch("time.sleep", return_value=None):
            with self.assertRaises(RuntimeError) as ctx:
                _wait_create_page_result(driver, timeout=2)
            self.assertIn("too many Pages", str(ctx.exception))

        routes.stop_task_requested = True
        try:
            with self.assertRaises(routes.CreatorStopRequested):
                _wait_create_page_result(driver, timeout=2)
        finally:
            routes.stop_task_requested = False

    def test_03_share_admin_fail_still_posts_welcome(self):
        from app.automation.share_admin_flow import (
            clean_admin_display_name,
            read_admin_display_name,
            run_share_admin,
        )
        from app.local_api import routes

        self.assertEqual(clean_admin_display_name("9001\nBạn bè\nTran Van B", "9001"), "Tran Van B")
        el = MagicMock()
        el.get_attribute.return_value = ""
        el.find_elements.return_value = []
        el.text = "9001\nTran Van B\n5 bạn chung"
        self.assertEqual(read_admin_display_name(el, "9001"), "Tran Van B")

        driver = MagicMock()
        driver.current_url = "https://www.facebook.com/MyTestPage"
        routes.stop_task_requested = False
        routes.pause_task_requested = False
        with patch("app.automation.share_admin_flow.wait_and_find", side_effect=RuntimeError("No add button")), \
             patch("app.automation.share_admin_flow._post_welcome_content", return_value=True) as mock_post, \
             patch("app.automation.share_admin_flow.human_sleep", return_value=None), \
             patch("app.automation.login_flow.ensure_personal_profile", return_value=True):
            res = run_share_admin(
                driver=driver,
                target_admin_uid="9001",
                creator_password="secret",
                post_content="Hello world",
                creator_uid="1001",
            )
            mock_post.assert_called_once()
            self.assertFalse(res["admin_success"])
            self.assertTrue(res["posted"])
            self.assertTrue(res["success"])

    def test_04_login_flow_checkpoint_fail_fast(self):
        from app.automation.login_flow import ensure_logged_in

        driver = MagicMock()
        driver.current_url = "https://www.facebook.com/checkpoint/?next"
        with patch("app.automation.login_flow._try_cookie_login") as mock_cookie:
            res = ensure_logged_in(driver, uid="1001", password="pw", cookie="c_user=1001")
            self.assertFalse(res["success"])
            self.assertTrue(res["checkpoint"])
            mock_cookie.assert_not_called()

    def test_05_gemini_httpx_and_parallel_media(self):
        from app.integrations.gemini_client import GeminiClient
        from app.integrations.media_downloader import generate_all_page_media

        client = GeminiClient("test-key-12345678901234567890")
        with self.assertRaises(InterruptedError):
            client.generate_page_content("Shop ABC", stop_checker=lambda: True)

        fake_resp = MagicMock()
        fake_resp.raise_for_status.return_value = None
        fake_resp.json.return_value = {
            "candidates": [{
                "content": {
                    "parts": [{
                        "text": json.dumps({
                            "category": "Cửa hàng",
                            "bio": "Mô tả ngắn",
                            "post_content": "Chào mừng",
                            "avatar_prompt": "logo",
                            "cover_prompt": "banner",
                        })
                    }]
                }
            }]
        }
        with patch("app.integrations.gemini_client.httpx.post", return_value=fake_resp) as mock_post:
            out = client.generate_page_content("Shop ABC", preferred_model="gemini-2.5-flash")
            self.assertEqual(out["category"], "Cửa hàng")
            self.assertEqual(out["_used_model"], "gemini-2.5-flash")
            self.assertIn("post_image_prompt", out)
            mock_post.assert_called_once()

        with patch("app.integrations.media_downloader.generate_ai_page_media", side_effect=["a.jpg", "c.jpg", "p.jpg"]), \
             patch("app.integrations.media_downloader.validate_image", return_value=True):
            a, c, p = generate_all_page_media("1001", "Shop ABC")
            self.assertEqual((a, c, p), ("a.jpg", "c.jpg", "p.jpg"))

        self.assertEqual(generate_all_page_media("1001", "Shop ABC", stop_checker=lambda: True), ("", "", ""))

    def test_06_routes_error_format_stop_and_drain(self):
        from app.local_api import routes

        raw = "TimeoutException: Message: timed out\nStacktrace:\n\tGetHandleVerifier [0x00]"
        cleaned = routes.format_creator_error(raw)
        self.assertNotIn("Stacktrace", cleaned)
        self.assertIn("Quá thời gian chờ", cleaned)

        with routes._active_round_queues_lock:
            routes._active_round_queues = {1: ["p1", "p2"], 2: ["p3"]}
        drained = routes.drain_active_round_queues()
        self.assertEqual(drained, 3)

        with patch("app.local_api.routes.close_scoped_active_drivers", return_value=["1001"]), \
             patch("app.local_api.routes.broadcast") as mock_bc:
            res = asyncio.run(routes.stop_tasks())
            self.assertTrue(res["stopped"])
            self.assertEqual(res["closed_uids"], ["1001"])
            self.assertTrue(routes.stop_task_requested)
            mock_bc.assert_called_once()

            mock_bc.reset_mock()
            self.assertIsNone(routes._broadcast_creator("info", "should be suppressed"))
            mock_bc.assert_not_called()
        routes.stop_task_requested = False

    def test_07_category_locators_exclude_banner_and_match_lowercase(self):
        from app.automation.locators import PAGE_CREATION

        for key in ("category_input", "page_name_input", "category_first_suggestion"):
            for xp in PAGE_CREATION[key]:
                self.assertIn('not(ancestor::*[@role="banner"])', xp, f"{key} missing banner guard: {xp}")

        cat_xpaths = " ".join(PAGE_CREATION["category_input"])
        self.assertIn("hạng mục", cat_xpaths)
        self.assertIn("Hạng mục", cat_xpaths)
        self.assertIn("Categories", cat_xpaths)
        self.assertTrue(len(PAGE_CREATION.get("popular_category_chips", [])) >= 1)

    def test_08_select_category_rejects_global_search_and_fallbacks_cleanly(self):
        from app.automation.page_flow import _select_category
        from app.local_api import routes

        routes.stop_task_requested = False
        routes.pause_task_requested = False

        # 1. Phải từ chối ngay nếu bắt nhầm ô Tìm kiếm trên Facebook
        banner_input = MagicMock()
        banner_input.get_attribute.side_effect = lambda k: "Tìm kiếm trên Facebook" if k == "aria-label" else ""
        driver = MagicMock()
        with patch("app.automation.page_flow._click_matching_popular_chip", return_value=False), \
             patch("app.automation.page_flow.wait_and_find", return_value=banner_input):
            with self.assertRaises(RuntimeError) as ctx:
                _select_category(driver, "điện tử & phụ kiện")
            self.assertIn("tìm kiếm toàn cục", str(ctx.exception))

        # 2. Nếu category gốc không ra dropdown, fallback sang "Sản phẩm/Dịch vụ"
        cat_input = MagicMock()
        cat_input.get_attribute.return_value = "Tìm kiếm hạng mục"
        driver2 = MagicMock()
        driver2.execute_script.return_value = False
        with patch("app.automation.page_flow._click_matching_popular_chip", return_value=False), \
             patch("app.automation.page_flow.wait_and_find", return_value=cat_input), \
             patch("app.automation.page_flow.human_type") as mock_type, \
             patch("app.automation.page_flow.human_sleep", return_value=None), \
             patch("app.automation.page_flow._is_category_selected", return_value=False), \
             patch("app.automation.page_flow._click_category_dropdown_option", side_effect=[False, True]):
            _select_category(driver2, "điện tử & phụ kiện")
            typed_values = [call.args[1] for call in mock_type.call_args_list]
            self.assertEqual(typed_values, ["điện tử & phụ kiện", "Sản phẩm/Dịch vụ"])

        # 3. Nếu cả dropdown đều không có, fallback sang click popular chip
        with patch("app.automation.page_flow._click_matching_popular_chip", return_value=False), \
             patch("app.automation.page_flow.wait_and_find", return_value=cat_input), \
             patch("app.automation.page_flow.human_type"), \
             patch("app.automation.page_flow.human_sleep", return_value=None), \
             patch("app.automation.page_flow._is_category_selected", return_value=False), \
             patch("app.automation.page_flow._click_category_dropdown_option", return_value=False), \
             patch("app.automation.page_flow._select_popular_category_chip", return_value=True) as mock_chip:
            _select_category(driver2, "điện tử & phụ kiện")
            mock_chip.assert_called_once()

    def test_09_still_on_create_form_checks_all_category_locators(self):
        from app.automation.locators import PAGE_CREATION
        from app.automation.page_flow import _still_on_create_form

        target_xp = PAGE_CREATION["category_input"][0]
        visible_el = MagicMock()
        visible_el.is_displayed.return_value = True
        driver = MagicMock()
        driver.find_elements.side_effect = lambda by, xp: [visible_el] if xp == target_xp else []
        self.assertTrue(_still_on_create_form(driver))

        # Khi đã sang Bước 1/5 (step2_markers hiển thị), _still_on_create_form phải trả False ngay
        step2_xp = PAGE_CREATION["step2_markers"][0]
        driver2 = MagicMock()
        driver2.find_elements.side_effect = lambda by, xp: [visible_el] if xp in (target_xp, step2_xp) else []
        self.assertFalse(_still_on_create_form(driver2))

    def test_10_select_category_verifies_click_and_b5_fail_fast_when_disabled(self):
        from selenium.common.exceptions import TimeoutException
        from app.automation.page_flow import (
            _click_category_dropdown_option,
            _click_matching_popular_chip,
            run_page_creation,
        )
        from app.local_api import routes

        routes.stop_task_requested = False
        routes.pause_task_requested = False

        # 1. Click option nhưng nút Tạo Trang vẫn aria-disabled='true' -> phải trả False
        option_el = MagicMock()
        cat_input = MagicMock()
        driver = MagicMock()
        driver.execute_script.return_value = option_el
        with patch("app.automation.page_flow._is_category_selected", return_value=False), \
             patch("app.automation.page_flow.ActionChains"), \
             patch("app.automation.page_flow.wait_and_find", side_effect=TimeoutException()), \
             patch("time.sleep", return_value=None):
            self.assertFalse(_click_category_dropdown_option(driver, cat_input, "Cửa hàng điện tử"))

        # 2. Click option và nút Tạo Trang hết disabled -> trả True
        with patch("app.automation.page_flow._is_create_button_disabled", return_value=False), \
             patch("app.automation.page_flow.human_sleep", return_value=None), \
             patch("time.sleep", return_value=None):
            self.assertTrue(_click_category_dropdown_option(driver, cat_input, "Cửa hàng điện tử"))

        # 3. Chip-first khi trùng tên chip phổ biến
        chip_el = MagicMock()
        driver.execute_script.return_value = chip_el
        with patch("app.automation.page_flow._real_click_option", return_value=True) as mock_real, \
             patch("app.automation.page_flow.human_sleep", return_value=None):
            self.assertTrue(_click_matching_popular_chip(driver, "Sản phẩm/Dịch vụ"))
            mock_real.assert_called_once_with(driver, chip_el)

        # 4. B5 fail-fast khi create_btn vẫn aria-disabled='true' (không chờ 25s trong _wait_create_page_result)
        disabled_btn = MagicMock()
        disabled_btn.get_attribute.return_value = "true"
        name_input = MagicMock()
        name_input.get_attribute.return_value = "Shop ABC"
        driver_b5 = MagicMock()
        with patch("app.automation.login_flow.ensure_personal_profile"), \
             patch("app.automation.page_flow.human_sleep", return_value=None), \
             patch("app.automation.page_flow.human_type"), \
             patch("app.automation.page_flow._type_and_verify"), \
             patch("app.automation.page_flow._select_category"), \
             patch("app.automation.page_flow._save_debug_snapshot"), \
             patch("app.automation.page_flow._wait_create_page_result") as mock_wait, \
             patch("app.automation.page_flow.wait_and_find", side_effect=[name_input, MagicMock(), disabled_btn]), \
             patch("time.sleep", return_value=None):
            res = run_page_creation(driver_b5, "Shop ABC", "Cửa hàng điện tử", "Bio")
            self.assertFalse(res["success"])
            self.assertIn("bị khóa", res["error"])
            mock_wait.assert_not_called()

    def test_11_step2_country_code_fail_clears_phone_and_continues(self):
        from app.automation.page_flow import _country_code_matches, run_page_creation
        from app.local_api import routes

        routes.stop_task_requested = False
        routes.pause_task_requested = False

        self.assertFalse(_country_code_matches("US+1", "+84"))
        self.assertTrue(_country_code_matches("VN+84", "+84"))

        name_input = MagicMock()
        create_btn = MagicMock()
        create_btn.get_attribute.return_value = "false"
        phone_el = MagicMock()
        email_el = MagicMock()
        radio_el = MagicMock()
        radio_el.is_selected.return_value = True
        next_btn = MagicMock()
        driver = MagicMock()

        with patch("app.automation.login_flow.ensure_personal_profile"), \
             patch("app.automation.page_flow.human_sleep", return_value=None), \
             patch("app.automation.page_flow.human_type") as mock_type, \
             patch("app.automation.page_flow._type_and_verify"), \
             patch("app.automation.page_flow._select_category"), \
             patch("app.automation.page_flow._wait_create_page_result"), \
             patch("app.automation.page_flow._select_country_code", side_effect=RuntimeError("US+1 stuck")), \
             patch("app.automation.page_flow.wait_and_find", side_effect=[
                 name_input, MagicMock(), create_btn, phone_el, email_el, radio_el, next_btn
             ]):
            res = run_page_creation(
                driver, "Shop ABC", "Thể thao", "Bio",
                phone="0912345678", email="shop@example.com", country_code="+84",
            )
            self.assertTrue(res["success"])
            typed_texts = [c.args[1] for c in mock_type.call_args_list]
            self.assertIn("shop@example.com", typed_texts)
            self.assertNotIn("0912345678", typed_texts)
            next_btn.click.assert_called_once()

    def test_12_welcome_post_uses_page_url_and_handles_next_to_post(self):
        from app.automation.share_admin_flow import (
            _click_final_post,
            _post_welcome_content,
            _type_composer_text,
            run_share_admin,
        )
        from app.local_api import routes

        routes.stop_task_requested = False
        routes.pause_task_requested = False

        # 1. _post_welcome_content mở đúng page_url truyền vào
        driver = MagicMock()
        text_area = MagicMock()
        text_area.text = "Chào mừng 🎉"
        with patch("app.automation.share_admin_flow.human_sleep", return_value=None), \
             patch("app.automation.share_admin_flow._dismiss_page_overlays", return_value=False), \
             patch("app.automation.share_admin_flow._click_mind_box", return_value=True), \
             patch("app.automation.share_admin_flow.wait_and_find", return_value=text_area), \
             patch("app.automation.share_admin_flow._click_final_post", return_value=True):
            ok = _post_welcome_content(
                driver,
                "Chào mừng 🎉",
                page_url="https://www.facebook.com/profile.php?id=61597208607649",
            )
            self.assertTrue(ok)
            driver.get.assert_called_once_with("https://www.facebook.com/profile.php?id=61597208607649")

        # 2. _type_composer_text không crash với emoji ngoài BMP khi fallback human_type
        ta_empty = MagicMock()
        ta_empty.text = ""
        with patch("app.automation.share_admin_flow.human_type") as mock_ht, \
             patch("time.sleep", return_value=None):
            _type_composer_text(driver, ta_empty, "Hello 🎉 World")
            mock_ht.assert_called_once()
            self.assertNotIn("🎉", mock_ht.call_args.args[1])

        # 3. _click_final_post bấm Next trước rồi bấm Post
        driver_post = MagicMock()
        driver_post.find_elements.return_value = []
        with patch("app.automation.share_admin_flow._js_click_enabled_aria", side_effect=[False, True, True]), \
             patch("app.automation.share_admin_flow.human_sleep", return_value=None), \
             patch("time.sleep", return_value=None):
            self.assertTrue(_click_final_post(driver_post, timeout=5))

        # 4. run_share_admin truyền page_url xuống _post_welcome_content
        with patch("app.automation.share_admin_flow._post_welcome_content", return_value=True) as mock_pw, \
             patch("app.automation.share_admin_flow.human_sleep", return_value=None), \
             patch("app.automation.login_flow.ensure_personal_profile", return_value=True):
            run_share_admin(
                driver=driver,
                target_admin_uid="1001",
                creator_password="pw",
                post_content="Welcome!",
                creator_uid="1001",
                page_url="https://www.facebook.com/profile.php?id=61597208607649",
            )
            mock_pw.assert_called_once()
            self.assertEqual(
                mock_pw.call_args.kwargs.get("page_url"),
                "https://www.facebook.com/profile.php?id=61597208607649",
            )


if __name__ == "__main__":
    unittest.main()
