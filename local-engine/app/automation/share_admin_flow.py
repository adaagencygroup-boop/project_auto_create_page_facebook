"""
share_admin_flow.py
Kịch bản UC-06: Phân quyền Quản trị viên toàn quyền và đăng bài chào mừng.
"""
import os
import time
import logging
from selenium import webdriver
from selenium.webdriver.common.by import By
from selenium.webdriver.support.ui import WebDriverWait
from selenium.webdriver.support import expected_conditions as EC
from selenium.common.exceptions import TimeoutException

from app.automation.browser_manager import human_type, human_sleep, wait_and_find
from app.automation.locators import SHARE_ADMIN, PAGE_CREATION

logger = logging.getLogger(__name__)

PROFILE_ACCESS_URL = "https://web.facebook.com/settings/?tab=profile_access"


def _post_welcome_content(driver: webdriver.Chrome, post_content: str, image_path: str = None) -> bool:
    """
    Đăng bài viết chào mừng (nội dung + hình ảnh) trên Page vừa tạo theo chuẩn HTML Facebook mới.
    """
    try:
        logger.info("Starting welcome post creation on Fanpage...")

        # ── B0: Tự động đóng các popup giới thiệu / Chuyến tham quan Trang mới nếu có ──
        try:
            close_tour_xpaths = [
                '//div[@aria-label="Chưa phải lúc này" or @aria-label="Not now" or contains(., "Chưa phải lúc này") or contains(., "Not now")][@role="button"]',
                '//div[@aria-label="Đóng" or @aria-label="Close" or @aria-label="Fermer"][@role="button"]',
                '//span[text()="Chưa phải lúc này" or text()="Not now"]/ancestor::div[@role="button"]',
            ]
            for xp in close_tour_xpaths:
                elems = driver.find_elements(By.XPATH, xp)
                for el in elems:
                    if el.is_displayed():
                        try:
                            el.click()
                        except Exception:
                            driver.execute_script("arguments[0].click();", el)
                        human_sleep(1.0, 1.5)
                        break
        except Exception:
            pass

        # ── B1: Click nút mở khung tạo bài viết "Bạn đang nghĩ gì?" ──
        post_box = wait_and_find(driver, PAGE_CREATION["post_box"], timeout=15)
        try:
            post_box.click()
        except Exception:
            driver.execute_script("arguments[0].click();", post_box)
        human_sleep(2.5, 4.0)

        # ── B2: Nhập nội dung text bài viết ──
        text_area = wait_and_find(driver, PAGE_CREATION["post_text_area"], timeout=15)
        try:
            text_area.click()
        except Exception:
            pass
        human_type(text_area, post_content, min_delay=0.02, max_delay=0.05)
        human_sleep(1.5, 2.5)

        # ── B3: Thêm hình ảnh bài viết (nếu có) ──
        if image_path and os.path.exists(image_path):
            try:
                logger.info(f"Attaching image to post: {image_path}")
                # Kiểm tra input file, nếu chưa có thì click nút Ảnh/video để render input
                file_inputs = driver.find_elements(By.XPATH, '//div[@role="dialog"]//input[@type="file"]')
                if not file_inputs:
                    file_inputs = driver.find_elements(By.XPATH, '//input[@type="file"]')

                if not file_inputs:
                    try:
                        img_btn = wait_and_find(driver, PAGE_CREATION["post_image_button"], timeout=5)
                        try:
                            img_btn.click()
                        except Exception:
                            driver.execute_script("arguments[0].click();", img_btn)
                        human_sleep(1.5, 2.5)
                        file_inputs = driver.find_elements(By.XPATH, '//div[@role="dialog"]//input[@type="file"]') or driver.find_elements(By.XPATH, '//input[@type="file"]')
                    except Exception:
                        pass

                if file_inputs:
                    file_input = file_inputs[0]
                    driver.execute_script("arguments[0].style.display='block';", file_input)
                    file_input.send_keys(os.path.abspath(image_path))
                    human_sleep(4.0, 6.0)
                    logger.info("Image attached to welcome post successfully!")
                else:
                    logger.warning("No file input found inside post dialog")
            except Exception as img_err:
                logger.warning(f"Could not attach image to post: {img_err}")

        # ── B4: Click nút "Tiếp" (Next) nếu có ──
        try:
            next_btn = wait_and_find(driver, PAGE_CREATION["post_next_button"], timeout=5)
            try:
                next_btn.click()
            except Exception:
                driver.execute_script("arguments[0].click();", next_btn)
            human_sleep(2.0, 3.0)
        except Exception:
            logger.info("No intermediate 'Next' button found, continuing to 'Post' button...")

        # ── B5: Click nút "Đăng" (Post) ──
        submit_btn = wait_and_find(driver, PAGE_CREATION["post_submit_button"], timeout=15)
        try:
            submit_btn.click()
        except Exception:
            driver.execute_script("arguments[0].click();", submit_btn)
        human_sleep(5.0, 8.0)

        logger.info("Welcome post published successfully!")
        return True
    except Exception as e:
        logger.warning(f"Failed to post welcome content: {e}")
        return False


def run_share_admin(
    driver: webdriver.Chrome,
    target_admin_uid: str,
    creator_password: str,
    post_content: str = "",
    image_path: str = None,
) -> dict:
    """
    Thực thi toàn bộ luồng phân quyền Admin (UC-06).
    Args:
        driver: WebDriver đã mở tại Page vừa tạo.
        target_admin_uid: UID tài khoản sẽ được cấp quyền Admin.
        creator_password: Mật khẩu plaintext của nick đang chạy.
        post_content: Nội dung bài viết chào mừng (từ Gemini).
    Returns:
        dict: success (bool), error (str)
    """
    result = {"success": False, "error": ""}

    try:
        # ── Bước 1: Điều hướng tới trang quản lý quyền truy cập ──
        logger.info("Navigating to profile access settings...")
        driver.get(PROFILE_ACCESS_URL)
        human_sleep(4.0, 6.0)

        # ── Bước 2: Click "Thêm mới" ──
        add_btn = wait_and_find(driver, SHARE_ADMIN["add_new_button"], timeout=25)
        try:
            add_btn.click()
        except Exception:
            driver.execute_script("arguments[0].click();", add_btn)
        human_sleep(2.0, 3.5)

        # ── Bước 3: Click "Tiếp" trên popup giới thiệu ──
        try:
            intro_next = wait_and_find(driver, SHARE_ADMIN["intro_next_button"], timeout=12)
            try:
                intro_next.click()
            except Exception:
                driver.execute_script("arguments[0].click();", intro_next)
            human_sleep(1.5, 2.5)
        except TimeoutException:
            logger.info("No intro popup found, continuing to search admin...")

        # ── Bước 4: Tìm kiếm UID Admin ──
        search_input = wait_and_find(driver, SHARE_ADMIN["search_admin_input"], timeout=20)
        search_input.clear()
        human_type(search_input, target_admin_uid)
        human_sleep(3.0, 4.5)

        # ── Bước 5: Click kết quả đầu tiên ──
        first_result = wait_and_find(driver, SHARE_ADMIN["first_search_result"], timeout=20)
        try:
            first_result.click()
        except Exception:
            driver.execute_script("arguments[0].click();", first_result)
        human_sleep(2.0, 3.5)

        # ── Bước 6: Bật switch "Toàn quyền kiểm soát" (Full Control) ──
        logger.info("Locating full control switch in modal...")
        switch_toggled = False

        try:
            switch_el = wait_and_find(driver, SHARE_ADMIN["full_control_switch"], timeout=20)
            aria_checked = switch_el.get_attribute("aria-checked")
            logger.info(f"Full control switch found. Initial aria-checked={aria_checked}")

            if aria_checked == "false" or aria_checked is None:
                # 1. Thử click trực tiếp vào input switch
                try:
                    switch_el.click()
                except Exception:
                    driver.execute_script("arguments[0].click();", switch_el)

                human_sleep(1.0, 2.0)
                aria_after = switch_el.get_attribute("aria-checked")

                # 2. Nếu vẫn là false, click vào container cha hoặc trigger JS click
                if aria_after == "false" or aria_after is None:
                    logger.info("Input click didn't toggle state, attempting container click...")
                    try:
                        container = wait_and_find(driver, SHARE_ADMIN["full_control_switch_container"], timeout=6)
                        container.click()
                        human_sleep(1.0, 2.0)
                    except Exception:
                        driver.execute_script(
                            "arguments[0].checked = true; "
                            "arguments[0].setAttribute('aria-checked', 'true'); "
                            "arguments[0].dispatchEvent(new Event('change', { bubbles: true })); "
                            "arguments[0].click();",
                            switch_el
                        )
                        human_sleep(1.0, 2.0)

            switch_toggled = True
            logger.info(f"Full control switch toggle complete. Final state: {switch_el.get_attribute('aria-checked')}")
        except TimeoutException:
            logger.warning("Full control switch input not found via primary locators, trying container click...")
            try:
                container = wait_and_find(driver, SHARE_ADMIN["full_control_switch_container"], timeout=10)
                container.click()
                switch_toggled = True
                human_sleep(1.0, 2.0)
            except Exception as e:
                logger.error(f"Failed to toggle full control switch: {e}")

        human_sleep(2.0, 3.5)

        # ── Bước 7: Click "Cấp quyền truy cập" ──
        grant_btn = wait_and_find(driver, SHARE_ADMIN["grant_access_button"], timeout=20)
        try:
            grant_btn.click()
        except Exception:
            driver.execute_script("arguments[0].click();", grant_btn)
        human_sleep(3.0, 4.5)

        # ── Bước 8: Nhập mật khẩu xác thực ──
        pass_input = wait_and_find(driver, SHARE_ADMIN["password_confirm_input"], timeout=20)
        pass_input.clear()
        human_type(pass_input, creator_password)
        human_sleep(1.0, 2.0)

        confirm_btn = wait_and_find(driver, SHARE_ADMIN["confirm_password_button"], timeout=20)
        try:
            confirm_btn.click()
        except Exception:
            driver.execute_script("arguments[0].click();", confirm_btn)

        logger.info(f"Admin access granted to UID: {target_admin_uid}. Waiting 8s for FB processing...")
        human_sleep(8.0, 12.0)

        result["success"] = True

    except Exception as e:
        logger.exception(f"Share admin flow failed: {e}")
        result["error"] = str(e)

    return result
