import unittest
from unittest.mock import patch

import httpx

from app.utils.facebook_profile_status import check_profile_status, profile_exists


def response(html, url="https://www.facebook.com/123", status=200):
    return httpx.Response(status, text=html, request=httpx.Request("GET", url))


class ProfileStatusTests(unittest.TestCase):
    def test_profile_metadata_confirms_uid(self):
        html = '<meta property="og:url" content="https://www.facebook.com/profile.php?id=123"><meta property="og:title" content="Example Person">'
        self.assertTrue(profile_exists("123", response(html)))

    def test_other_uid_and_generic_login_are_not_live(self):
        other_profile = '<meta property="og:url" content="https://www.facebook.com/456"><meta property="og:title" content="Example Person">'
        login = '<title>Log into Facebook</title><form action="/login/">Log in</form>'
        self.assertFalse(profile_exists("123", response(other_profile)))
        self.assertFalse(profile_exists("123", response(login, "https://www.facebook.com/login/")))
        self.assertFalse(profile_exists("123", response(other_profile.replace("456", "123"), "https://www.facebook.com/login/")))

    def test_unavailable_message_overrides_profile_metadata(self):
        html = '<meta property="og:url" content="https://www.facebook.com/123"><meta property="og:title" content="Example Person"><p>This content isn\'t available</p>'
        self.assertFalse(profile_exists("123", response(html)))
        vietnamese_html = '<meta property="og:url" content="https://www.facebook.com/123"><meta property="og:title" content="Example Person"><h1>Bạn hiện không xem được nội dung này</h1>'
        self.assertFalse(profile_exists("123", response(vietnamese_html)))

    def test_viewable_profile_with_login_prompt_is_live(self):
        html = '<header>facebook <button>Đăng nhập</button></header><h1>Vina Suryadi</h1><nav>Bạn bè Ảnh</nav><section>Giới thiệu</section><footer>Hãy đăng nhập hoặc đăng ký Facebook để kết nối với bạn bè</footer>'
        self.assertTrue(profile_exists("123", response(html)))

    def test_status_and_host_must_be_valid(self):
        html = '<meta property="og:url" content="https://www.facebook.com/123"><meta property="og:type" content="profile">'
        self.assertFalse(profile_exists("123", response(html, status=404)))
        self.assertFalse(profile_exists("123", response(html, "https://example.com/123")))


class ProfileRequestTests(unittest.TestCase):
    @patch("app.utils.facebook_profile_status._find_chrome", return_value="chrome")
    @patch("app.utils.facebook_profile_status.subprocess.run")
    @patch("app.utils.facebook_profile_status.tempfile.TemporaryDirectory")
    def test_checks_exact_uid_url_in_chrome(self, temp_dir, run, _find_chrome):
        temp_dir.return_value.__enter__.return_value = "status-profile"
        run.return_value.returncode = 0
        run.return_value.stdout = '<meta property="og:url" content="https://www.facebook.com/123"><meta property="og:type" content="profile">'
        self.assertEqual(check_profile_status("123"), "live")
        self.assertEqual(run.call_args.args[0][-1], "https://www.facebook.com/123")
        self.assertEqual(check_profile_status("../login"), "die")
        self.assertEqual(run.call_count, 1)


if __name__ == "__main__":
    unittest.main()
