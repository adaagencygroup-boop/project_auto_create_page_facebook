"""
login_flow.py
Kịch bản tự động đăng nhập Facebook:
  1. Thử đăng nhập bằng Cookie (nếu có)
  2. Đăng nhập bằng UID/Password form
  3. Xử lý 2FA tự động bằng TOTP
  4. Bóc tách tên profile từ trang /me
"""
import time
import logging
from selenium import webdriver
from selenium.webdriver.common.by import By
from selenium.webdriver.support.ui import WebDriverWait
from selenium.webdriver.support import expected_conditions as EC
from selenium.common.exceptions import TimeoutException, NoSuchElementException

from app.automation.browser_manager import (
    create_driver, human_type, human_sleep, wait_and_find, load_cookies
)
from app.automation.locators import LOGIN
from app.utils.otp_generator import generate_totp

logger = logging.getLogger(__name__)

FB_HOME = "https://www.facebook.com"
FB_ME = "https://www.facebook.com/me"


def _check_logged_in(driver: webdriver.Chrome) -> bool:
    """
    Kiểm tra phiên đăng nhập bằng cookie c_user trước, sau đó mới dùng
    các dấu hiệu giao diện. Cookie ổn định hơn XPath của Facebook.
    """
    try:
        has_user_cookie = any(cookie.get("name") == "c_user" and cookie.get("value") for cookie in driver.get_cookies())
        current_url = (driver.current_url or "").lower()
        blocked_paths = ("/login", "checkpoint", "two_step", "approvals", "two_factor")
        has_login_form = bool(driver.find_elements(By.XPATH, '//input[@type="password" and (@name="pass" or @id="pass")]'))
        if has_user_cookie and not has_login_form and not any(path in current_url for path in blocked_paths):
            return True
    except Exception as cookie_error:
        logger.debug(f"Could not inspect Facebook cookies: {cookie_error}")

    logged_in_markers = [
        '//div[@aria-label="Facebook" and @role="navigation"]',
        '//div[@role="navigation"]',
        '//div[@role="banner"]',
        '//*[@aria-label="Tài khoản" or @aria-label="Account" or @aria-label="Your profile"]',
        '//a[contains(@href, "/me/") or contains(@href, "/profile.php") or @aria-label="Trang cá nhân"]',
        '//input[@aria-label="Tìm kiếm trên Facebook" or @aria-label="Search Facebook"]',
    ]

    try:
        for marker in logged_in_markers:
            if driver.find_elements(By.XPATH, marker):
                return True
    except Exception as marker_error:
        logger.debug(f"Could not inspect Facebook logged-in markers: {marker_error}")

    current_url = (driver.current_url or "").lower()
    blocked_paths = ("/login", "checkpoint", "two_step", "approvals", "two_factor")
    if "facebook.com" in current_url and not any(path in current_url for path in blocked_paths):
        try:
            return not bool(driver.find_elements(By.XPATH, '//input[@type="password" and (@name="pass" or @id="pass")]'))
        except Exception:
            pass

    return False


def _try_cookie_login(driver: webdriver.Chrome, cookie_string: str) -> bool:
    """
    Thử đăng nhập bằng cookie.
    Returns: True nếu thành công.
    """
    logger.info("Attempting cookie login...")
    load_cookies(driver, cookie_string)
    driver.refresh()
    human_sleep(2.0, 3.5)
    return _check_logged_in(driver)


def _handle_2fa(driver: webdriver.Chrome, two_fa_secret: str) -> bool:
    """
    Xử lý màn hình 2FA tự động (hỗ trợ luồng 'Try another way' -> 'Authentication app' -> 'Continue').
    Returns: True nếu pass được 2FA.
    """
    logger.info("Detected 2FA screen, generating TOTP...")

    # ── 1. Kiểm tra màn hình "Try another way" (Thử phương thức khác) ──
    try:
        try_other_el = None
        for loc in LOGIN.get("try_another_way_button", []):
            elements = driver.find_elements(By.XPATH, loc)
            for el in elements:
                if el.is_displayed():
                    try_other_el = el
                    break
            if try_other_el:
                break

        if try_other_el:
            logger.info("Found 'Try another way' option. Clicking...")
            try:
                try_other_el.click()
            except Exception:
                driver.execute_script("arguments[0].click();", try_other_el)
            human_sleep(1.5, 2.5)

            # ── 2. Chọn "Authentication app" ──
            auth_app_el = None
            for loc in LOGIN.get("auth_app_option", []):
                elements = driver.find_elements(By.XPATH, loc)
                for el in elements:
                    if el.is_displayed():
                        auth_app_el = el
                        break
                if auth_app_el:
                    break

            if auth_app_el:
                logger.info("Found 'Authentication app' option. Selecting...")
                try:
                    auth_app_el.click()
                except Exception:
                    driver.execute_script("arguments[0].click();", auth_app_el)
                human_sleep(1.0, 2.0)

            # ── 3. Bấm "Continue" ──
            cont_el = None
            for loc in LOGIN.get("continue_button", []):
                elements = driver.find_elements(By.XPATH, loc)
                for el in elements:
                    if el.is_displayed():
                        cont_el = el
                        break
                if cont_el:
                    break

            if cont_el:
                logger.info("Clicking 'Continue' button after selecting Authentication app...")
                try:
                    cont_el.click()
                except Exception:
                    driver.execute_script("arguments[0].click();", cont_el)
                human_sleep(2.0, 3.5)

    except Exception as try_err:
        logger.info(f"Try another way flow check note: {try_err}")

    # ── 4. Nhập mã 2FA TOTP ──
    otp_code = generate_totp(two_fa_secret)

    try:
        otp_input = wait_and_find(driver, LOGIN["two_fa_input"], timeout=12)
        try:
            otp_input.clear()
        except Exception:
            pass
        human_type(otp_input, otp_code)
        human_sleep(0.5, 1.0)

        submit_btn = wait_and_find(driver, LOGIN["two_fa_submit"], timeout=6)
        try:
            submit_btn.click()
        except Exception:
            driver.execute_script("arguments[0].click();", submit_btn)
        human_sleep(3.0, 5.0)

        return _check_logged_in(driver)
    except TimeoutException:
        logger.warning("2FA input not found after handling 2FA flow")
        return False


def _is_2fa_required(driver: webdriver.Chrome) -> bool:
    """Kiểm tra có màn hình 2FA không."""
    # Kiểm tra element 2FA cũ
    try:
        driver.find_element(By.XPATH, '//input[@id="approvals_code"]')
        return True
    except NoSuchElementException:
        pass

    # Kiểm tra element 2FA mới (label "Code")
    try:
        driver.find_element(
            By.XPATH,
            '//label[contains(text(),"Code") or contains(text(),"Mã")]'
        )
        return True
    except NoSuchElementException:
        pass

    # Kiểm tra nút "Try another way" hoặc "Authentication app"
    try:
        driver.find_element(
            By.XPATH,
            '//span[contains(text(),"Try another way") or contains(text(),"Thử phương thức khác") or contains(text(),"Authentication app") or contains(text(),"Ứng dụng xác thực")]'
        )
        return True
    except NoSuchElementException:
        pass

    url = driver.current_url.lower()
    return "checkpoint" in url or "two_step" in url or "approvals" in url or "two_factor" in url


def _get_profile_name(driver: webdriver.Chrome) -> str:
    """
    Truy cập /me và lấy tên profile từ thẻ H1.
    Returns: Tên profile hoặc chuỗi rỗng nếu thất bại.
    """
    try:
        driver.get(FB_ME)
        human_sleep(2.5, 4.0)

        for locator in LOGIN["profile_name_h1"]:
            try:
                h1 = WebDriverWait(driver, 6).until(
                    EC.presence_of_element_located((By.XPATH, locator))
                )
                name = h1.text.strip()
                if name:
                    return name
            except TimeoutException:
                continue
    except Exception as e:
        logger.warning(f"Failed to get profile name: {e}")

    return ""


def run_login(uid: str, password: str, two_fa: str = None, cookie: str = None, proxy: str = None) -> dict:
    """
    Thực thi toàn bộ luồng đăng nhập cho một tài khoản.
    Args:
        uid: UID / Email đăng nhập Facebook.
        password: Mật khẩu plaintext (đã giải mã AES từ DB).
        two_fa: Secret key 2FA (Base32), None nếu không có.
        cookie: Cookie string, None nếu không có.
        proxy: Chuỗi Proxy (None nếu không dùng).
    Returns:
        dict với keys: success (bool), profile_name (str), error (str)
    """
    result = {"success": False, "profile_name": "", "error": ""}
    driver = None

    try:
        driver = create_driver(uid, proxy=proxy)

        # ── Bước 1: Thử cookie login ──
        if cookie and cookie.strip():
            if _try_cookie_login(driver, cookie):
                logger.info(f"[{uid}] Cookie login SUCCESS")
                result["profile_name"] = _get_profile_name(driver)
                result["success"] = True
                return result
            logger.info(f"[{uid}] Cookie expired, falling back to form login")

        # ── Bước 2: Form login ──
        driver.get(FB_HOME)
        human_sleep(2.0, 3.5)

        email_el = wait_and_find(driver, LOGIN["email_input"])
        human_type(email_el, uid)
        human_sleep(0.3, 0.8)

        pass_el = wait_and_find(driver, LOGIN["password_input"])
        human_type(pass_el, password)
        human_sleep(0.5, 1.2)

        # ── Nhấn nút Đăng Nhập (với fallback Enter / JS Click) ──
        clicked = False
        try:
            login_btn = wait_and_find(driver, LOGIN["login_button"], timeout=5)
            try:
                login_btn.click()
                clicked = True
            except Exception:
                driver.execute_script("arguments[0].click();", login_btn)
                clicked = True
        except Exception as err:
            logger.info(f"[{uid}] Login button XPath not clicked directly: {err}. Sending ENTER key...")

        if not clicked:
            from selenium.webdriver.common.keys import Keys
            pass_el.send_keys(Keys.ENTER)

        human_sleep(4.0, 6.0)

        # ── Bước 3: Xử lý 2FA nếu cần ──
        if _is_2fa_required(driver):
            if two_fa:
                if not _handle_2fa(driver, two_fa):
                    result["error"] = "2FA authentication failed"
                    return result
            else:
                result["error"] = "2FA required but no secret key provided"
                return result

        # ── Bước 4: Kiểm tra đăng nhập thành công ──
        human_sleep(2.0, 3.0)
        if not _check_logged_in(driver):
            current_url = driver.current_url
            result["error"] = f"Login failed, URL: {current_url}"
            return result

        # ── Bước 5: Lấy tên profile ──
        result["profile_name"] = _get_profile_name(driver)
        result["success"] = True
        logger.info(f"[{uid}] Login SUCCESS, name='{result['profile_name']}'")

    except Exception as e:
        logger.exception(f"[{uid}] Unexpected error during login: {e}")
        result["error"] = str(e)
    finally:
        if driver:
            try:
                # Về trang chủ để sync session trước khi đóng
                driver.get(FB_HOME)
                time.sleep(2)
                driver.quit()
            except Exception:
                pass

    return result
