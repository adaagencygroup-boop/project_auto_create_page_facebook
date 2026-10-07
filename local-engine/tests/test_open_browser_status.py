import unittest
from unittest.mock import Mock, patch

from app.local_api.routes import _open_live_browser_worker, _watch_open_browser_login


class OpenBrowserStatusTests(unittest.TestCase):
    def test_existing_session_skips_bad_saved_password_and_updates_status(self):
        account = Mock(password="unreadable", two_fa="unreadable", cookie="stored", proxy=None)
        with patch("app.database.local_db.SessionLocal") as session_local, \
             patch("app.database.local_db.AccountRepo.get_by_uid", return_value=account), \
             patch("app.database.local_db.AccountRepo.update_login_status") as update_status, \
             patch("app.automation.browser_manager.create_driver"), \
             patch("app.automation.browser_manager.human_sleep"), \
             patch("app.automation.login_flow._check_logged_in", return_value=True), \
             patch("app.automation.login_flow._get_profile_name", return_value=""), \
             patch("app.local_api.routes.decrypt") as decrypt, \
             patch("app.local_api.routes.broadcast"):
            _open_live_browser_worker("123")
        decrypt.assert_not_called()
        update_status.assert_called_once_with(session_local.return_value, "123", "logged_in", "")

    def test_manual_login_updates_status_after_browser_opens(self):
        driver = Mock(current_url="https://www.facebook.com/")
        mock_db = Mock()
        with patch("app.database.local_db.SessionLocal", return_value=mock_db), \
             patch("app.local_api.routes.time.sleep"), \
             patch("app.automation.login_flow._check_logged_in", side_effect=[False, True, True]), \
             patch("app.automation.login_flow._get_profile_name", return_value="Example Person"), \
             patch("app.database.local_db.AccountRepo.update_login_status") as update_status, \
             patch("app.local_api.routes.broadcast"):
            _watch_open_browser_login(driver, "123", checks=3, interval=0)
        update_status.assert_called_once_with(mock_db, "123", "logged_in", "Example Person")

    def test_checkpoint_in_open_browser_is_login_failure(self):
        driver = Mock(current_url="https://www.facebook.com/checkpoint/123/?next=/me")
        mock_db = Mock()
        with patch("app.database.local_db.SessionLocal", return_value=mock_db), \
             patch("app.local_api.routes.time.sleep"), \
             patch("app.database.local_db.AccountRepo.update_login_status") as update_status, \
             patch("app.local_api.routes.broadcast"):
            _watch_open_browser_login(driver, "123", checks=1, interval=0)
        update_status.assert_called_once_with(mock_db, "123", "failed")


if __name__ == "__main__":
    unittest.main()
