import unittest
from unittest.mock import Mock, patch

from app.automation.login_flow import _check_logged_in, is_checkpoint_url, run_login
from app.automation.locators import LOGIN


class LoginStatusTests(unittest.TestCase):
    def test_checkpoint_path_is_detected_even_with_redirect_query(self):
        url = "https://www.facebook.com/checkpoint/1501092823525282/?next=https%3A%2F%2Fwww.facebook.com%2Fme#"
        self.assertTrue(is_checkpoint_url(url))
        self.assertFalse(is_checkpoint_url("https://www.facebook.com/me?next=/checkpoint/123"))

    def test_checkpoint_never_counts_as_logged_in(self):
        driver = Mock()
        driver.current_url = "https://www.facebook.com/checkpoint/123/?next=/me"
        driver.get_cookies.return_value = [{"name": "c_user", "value": "123"}]
        self.assertFalse(_check_logged_in(driver))

    def test_public_profile_or_saved_cookie_alone_is_not_logged_in(self):
        driver = Mock()
        driver.current_url = "https://www.facebook.com/123"
        driver.get_cookies.return_value = []
        driver.find_elements.return_value = []
        self.assertFalse(_check_logged_in(driver))
        driver.get_cookies.return_value = [{"name": "c_user", "value": "123"}]
        self.assertTrue(_check_logged_in(driver))

    @patch("app.automation.login_flow.time.sleep")
    @patch("app.automation.login_flow._get_profile_name", return_value="")
    @patch("app.automation.login_flow._try_cookie_login", return_value=True)
    @patch("app.automation.login_flow.create_driver")
    def test_cookie_login_without_accessible_profile_fails(self, create_driver, _try_cookie_login, _get_profile_name, _sleep):
        driver = create_driver.return_value
        driver.current_url = "https://www.facebook.com/checkpoint/123/"
        result = run_login("123", "", cookie="c_user=123")
        self.assertFalse(result["success"])
        self.assertIn("Checkpoint", result["error"])

    @patch("app.automation.login_flow.time.sleep")
    @patch("app.automation.login_flow._get_profile_name", return_value="")
    @patch("app.automation.login_flow._try_cookie_login", return_value=True)
    @patch("app.automation.login_flow.create_driver")
    def test_authenticated_session_succeeds_even_if_name_is_missing(self, create_driver, _try_cookie_login, _get_profile_name, _sleep):
        driver = create_driver.return_value
        driver.current_url = "https://www.facebook.com/123"
        driver.get_cookies.return_value = [{"name": "c_user", "value": "123"}]
        driver.find_elements.return_value = []
        result = run_login("123", "", cookie="c_user=123")
        self.assertTrue(result["success"])
        self.assertEqual(result["profile_name"], "")

    def test_profile_heading_locator_exists(self):
        self.assertIn('//h1', LOGIN["profile_name_h1"])

    @patch("app.automation.login_flow.time.sleep")
    @patch("app.automation.login_flow._try_cookie_login", return_value=False)
    @patch("app.automation.login_flow.create_driver")
    def test_cookie_checkpoint_stops_before_form_login(self, create_driver, _try_cookie_login, _sleep):
        driver = create_driver.return_value
        driver.current_url = "https://www.facebook.com/checkpoint/123/?next=/me"
        result = run_login("123", "password", cookie="c_user=123")
        self.assertFalse(result["success"])
        self.assertIn("Checkpoint", result["error"])


if __name__ == "__main__":
    unittest.main()
