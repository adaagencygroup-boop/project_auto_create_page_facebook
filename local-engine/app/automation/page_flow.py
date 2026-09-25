"""
page_flow.py
Kịch bản tự động điền form tạo Fanpage Facebook (UC-05):
  B1 → B10: Truy cập URL → Nhập info → Tải ảnh Avatar/Cover
"""
import time
import logging
import os
from selenium import webdriver
from selenium.webdriver.common.by import By
from selenium.webdriver.common.keys import Keys
from selenium.webdriver.support.ui import WebDriverWait
from selenium.webdriver.support import expected_conditions as EC
from selenium.common.exceptions import TimeoutException

from app.automation.browser_manager import (
    human_type, human_sleep, wait_and_find
)
from app.automation.locators import PAGE_CREATION

logger = logging.getLogger(__name__)

PAGE_CREATION_URL = "https://web.facebook.com/pages/creation/?ref_type=launch_point&locale=vi_VN"


def _select_category(driver, category: str):
    """Điền hạng mục và chọn suggestion đầu tiên."""
    cat_input = wait_and_find(driver, PAGE_CREATION["category_input"])
    cat_input.clear()
    human_type(cat_input, category)
    human_sleep(1.5, 2.5)

    # Chờ dropdown xuất hiện và click item đầu tiên
    try:
        first_suggestion = wait_and_find(
            driver, PAGE_CREATION["category_first_suggestion"], timeout=8
        )
        first_suggestion.click()
        human_sleep(0.5, 1.0)
        logger.info(f"Category selected: {category}")
    except TimeoutException:
        # Fallback: gửi ArrowDown + Enter
        cat_input.send_keys(Keys.ARROW_DOWN)
        time.sleep(0.3)
        cat_input.send_keys(Keys.ENTER)
        logger.warning(f"Category fallback key press used for: {category}")


def _fill_address(driver, address: str):
    """
    Phân tách chuỗi địa chỉ và điền vào 3 trường: Đường, Thành phố, ZIP.
    Định dạng đề xuất: "123 Đường X, Hà Nội, 100000"
    """
    parts = [p.strip() for p in address.split(",")]
    street = parts[0] if len(parts) > 0 else ""
    city = parts[1] if len(parts) > 1 else ""
    zipcode = parts[2] if len(parts) > 2 else ""

    if street:
        try:
            el = wait_and_find(driver, PAGE_CREATION["street_input"], timeout=5)
            human_type(el, street)
        except TimeoutException:
            logger.warning("Street input not found")

    if city:
        try:
            el = wait_and_find(driver, PAGE_CREATION["city_input"], timeout=5)
            human_type(el, city)
            human_sleep(1.0, 2.0)
            # Click suggestion nếu có
            try:
                suggestion = wait_and_find(
                    driver, PAGE_CREATION["category_first_suggestion"], timeout=4
                )
                suggestion.click()
            except TimeoutException:
                el.send_keys(Keys.ESCAPE)
        except TimeoutException:
            logger.warning("City input not found")

    if zipcode:
        try:
            el = wait_and_find(driver, PAGE_CREATION["zip_input"], timeout=5)
            human_type(el, zipcode)
        except TimeoutException:
            logger.warning("ZIP input not found")


def _upload_file(driver, locators: list, file_path: str):
    """Upload file ảnh bằng cách send_keys vào input[type=file]."""
    if not os.path.exists(file_path):
        logger.error(f"Image file not found: {file_path}")
        return False

    try:
        # File inputs có thể ẩn, dùng JS để tắt display:none nếu cần
        for locator in locators:
            try:
                el = WebDriverWait(driver, 8).until(
                    EC.presence_of_element_located((By.XPATH, locator))
                )
                driver.execute_script("arguments[0].style.display='block';", el)
                el.send_keys(os.path.abspath(file_path))
                human_sleep(2.0, 3.5)
                logger.info(f"File uploaded: {file_path}")
                return True
            except Exception:
                continue
    except Exception as e:
        logger.error(f"File upload failed: {e}")

    return False


def _select_country_code(driver, country_code: str):
    """Chọn mã quốc gia trên form Facebook (ví dụ: +84, +1, +63, +62...)."""
    if not country_code:
        return
    clean_cc = country_code.strip()
    if not clean_cc.startswith("+"):
        clean_cc = "+" + clean_cc

    try:
        cc_btn = wait_and_find(driver, PAGE_CREATION["country_code_selector"], timeout=5)
        try:
            cc_btn.click()
        except Exception:
            driver.execute_script("arguments[0].click();", cc_btn)
        human_sleep(1.0, 1.8)

        # 1. Thử tìm option chứa mã quốc gia cụ thể
        opt_xpaths = [
            f'//div[@role="option" or @role="button" or @role="menuitem"][contains(., "{clean_cc}")]',
            f'//span[contains(text(), "{clean_cc}")]',
            f'//li[contains(., "{clean_cc}")]',
        ]
        found_opt = False
        for xp in opt_xpaths:
            opts = driver.find_elements(By.XPATH, xp)
            for opt in opts:
                if opt.is_displayed():
                    try:
                        opt.click()
                    except Exception:
                        driver.execute_script("arguments[0].click();", opt)
                    found_opt = True
                    break
            if found_opt:
                break

        # 2. Nếu không thấy trực tiếp, gõ mã vào ô tìm kiếm trong dropdown
        if not found_opt:
            search_inputs = driver.find_elements(By.XPATH, '//div[@role="dialog" or @role="menu" or @role="listbox"]//input')
            if search_inputs and search_inputs[0].is_displayed():
                search_inputs[0].clear()
                human_type(search_inputs[0], clean_cc)
                human_sleep(1.0, 1.8)
                first_items = driver.find_elements(By.XPATH, '//div[@role="option" or @role="button"][1]')
                if first_items and first_items[0].is_displayed():
                    try:
                        first_items[0].click()
                    except Exception:
                        driver.execute_script("arguments[0].click();", first_items[0])

        human_sleep(0.8, 1.5)
        logger.info(f"Country code selected: {clean_cc}")
    except Exception as cc_err:
        logger.info(f"Country code selection note: {cc_err}")


def run_page_creation(
    driver: webdriver.Chrome,
    page_name: str,
    category: str,
    bio: str,
    phone: str = "",
    email: str = "",
    address: str = "",
    avatar_path: str = None,
    cover_path: str = None,
    country_code: str = "+84",
) -> dict:
    """
    Thực thi toàn bộ luồng tạo Page Facebook (B1 → B10).
    """
    result = {"success": False, "page_url": "", "error": ""}

    try:
        # ── B1: Truy cập trang tạo Page ──
        logger.info(f"Opening page creation form for '{page_name}'")
        driver.get(PAGE_CREATION_URL)
        human_sleep(3.0, 5.0)

        # ── B2: Nhập tên trang ──
        name_input = wait_and_find(driver, PAGE_CREATION["page_name_input"])
        human_type(name_input, page_name)
        human_sleep(0.5, 1.0)

        # ── B3: Nhập hạng mục ──
        _select_category(driver, category)

        # ── B4: Nhập bio ──
        try:
            bio_el = wait_and_find(driver, PAGE_CREATION["bio_textarea"], timeout=8)
            human_type(bio_el, bio)
            human_sleep(0.5, 1.0)
        except TimeoutException:
            logger.warning("Bio textarea not found, skipping")

        # ── B5: Click "Tạo Trang" ──
        create_btn = wait_and_find(driver, PAGE_CREATION["create_page_button"])
        create_btn.click()
        logger.info("Clicked 'Tạo Trang' button, waiting for page to be created...")
        human_sleep(6.0, 9.0)

        # ── B6: Điền thông tin liên hệ ──
        if phone:
            try:
                # 1. Chọn Mã Quốc Gia được yêu cầu (Ví dụ: +84, +1, +63...)
                _select_country_code(driver, country_code)

                # 2. Điền số điện thoại (Chuẩn hóa)
                phone_el = wait_and_find(driver, PAGE_CREATION["phone_input"], timeout=12)
                phone_el.clear()
                clean_phone = phone.strip()
                prefix = country_code.replace("+", "").strip()
                if prefix and clean_phone.startswith(f"+{prefix}"):
                    clean_phone = clean_phone[len(prefix)+1:]
                elif prefix and clean_phone.startswith(prefix) and len(clean_phone) > 9:
                    clean_phone = clean_phone[len(prefix):]
                if country_code == "+84" and not clean_phone.startswith("0") and len(clean_phone) == 9:
                    clean_phone = "0" + clean_phone
                
                human_type(phone_el, clean_phone)
                human_sleep(0.8, 1.5)
            except TimeoutException:
                logger.warning("Phone input not found")

        if email:
            try:
                email_el = wait_and_find(driver, PAGE_CREATION["email_input"], timeout=12)
                email_el.clear()
                human_type(email_el, email)
                human_sleep(0.8, 1.5)
            except TimeoutException:
                logger.warning("Email input not found")

        # ── B7: Điền địa chỉ ──
        if address:
            _fill_address(driver, address)

        human_sleep(1.0, 2.0)

        # ── B8: Chọn "Luôn mở cửa" ──
        try:
            radio = wait_and_find(driver, PAGE_CREATION["always_open_radio"], timeout=10)
            if not radio.is_selected():
                try:
                    radio.click()
                except Exception:
                    driver.execute_script("arguments[0].click();", radio)
        except TimeoutException:
            logger.warning("Always open radio not found")

        # ── B9: Bấm "Tiếp" để chuyển sang trang media ──
        next_btn = wait_and_find(driver, PAGE_CREATION["next_button"], timeout=20)
        try:
            next_btn.click()
        except Exception:
            driver.execute_script("arguments[0].click();", next_btn)
        human_sleep(4.0, 6.0)

        # ── B10: Tải Avatar ──
        if avatar_path:
            logger.info(f"Uploading avatar from: {avatar_path}")
            _upload_file(driver, PAGE_CREATION["avatar_file_input"], avatar_path)
            human_sleep(2.0, 3.5)

        # ── B10: Tải Cover ──
        if cover_path:
            logger.info(f"Uploading cover from: {cover_path}")
            # 1. Thử click nút "Thêm ảnh bìa" / "Add cover photo" để kích hoạt input
            try:
                cover_btn_locs = [
                    '//div[contains(@aria-label, "ảnh bìa") or contains(@aria-label, "Cover photo") or contains(@aria-label, "cover photo") or contains(@aria-label, "Cover")]',
                    '//span[contains(text(), "ảnh bìa") or contains(text(), "cover photo") or contains(text(), "Cover photo") or contains(text(), "Cover")]/ancestor::div[@role="button"]',
                    '//div[@role="button" and (contains(., "ảnh bìa") or contains(., "Cover photo") or contains(., "cover photo"))]',
                ]
                for btn_xpath in cover_btn_locs:
                    btns = driver.find_elements(By.XPATH, btn_xpath)
                    # for b in btns:
                    #     if b.is_displayed():
                    #         try:
                    #             b.click()
                    #         except Exception:
                    #             driver.execute_script("arguments[0].click();", b)
                    #         human_sleep(1.5, 2.5)
                    #         break
            except Exception as cover_btn_err:
                logger.warning(f"Cover photo button click note: {cover_btn_err}")

            # 2. Upload file ảnh bìa
            uploaded_cover = False
            try:
                inputs = driver.find_elements(By.XPATH, '//input[@type="file"]')
                if len(inputs) >= 2:
                    target_input = inputs[1]
                    driver.execute_script("arguments[0].style.display='block';", target_input)
                    target_input.send_keys(os.path.abspath(cover_path))
                    human_sleep(3.0, 4.5)
                    uploaded_cover = True
                    logger.info(f"Cover uploaded via inputs[1]: {cover_path}")
                elif len(inputs) == 1:
                    target_input = inputs[0]
                    driver.execute_script("arguments[0].style.display='block';", target_input)
                    target_input.send_keys(os.path.abspath(cover_path))
                    human_sleep(3.0, 4.5)
                    uploaded_cover = True
                    logger.info(f"Cover uploaded via inputs[0]: {cover_path}")
            except Exception as e:
                logger.warning(f"Direct cover upload note: {e}")

            if not uploaded_cover:
                _upload_file(driver, PAGE_CREATION["cover_file_input"], cover_path)

            human_sleep(2.0, 3.5)

        human_sleep(2.5, 4.0)

        # Lấy URL của page vừa tạo
        result["page_url"] = driver.current_url
        result["success"] = True
        logger.info(f"Page '{page_name}' created successfully. URL: {result['page_url']}")

    except Exception as e:
        logger.exception(f"Page creation failed for '{page_name}': {e}")
        result["error"] = str(e)

    return result


def finalize_page(driver: webdriver.Chrome) -> bool:
    """
    Hoàn tất flow sau upload ảnh:
    - Bấm Tiếp
    - Bỏ qua WhatsApp
    - Bấm Tiếp (Invite Friends)
    - Bấm Xong
    Returns: True nếu hoàn tất thành công.
    """
    try:
        # Click Tiếp sau khi upload media
        next_btn = wait_and_find(driver, PAGE_CREATION["next_button"], timeout=8)
        next_btn.click()
        human_sleep(2.0, 3.5)

        # Bỏ qua WhatsApp
        try:
            skip_btn = wait_and_find(driver, PAGE_CREATION["skip_whatsapp_button"], timeout=6)
            skip_btn.click()
            human_sleep(1.5, 2.5)
        except TimeoutException:
            logger.info("WhatsApp skip not needed")

        # Tiếp (Invite friends)
        try:
            next_btn2 = wait_and_find(driver, PAGE_CREATION["next_button"], timeout=6)
            next_btn2.click()
            human_sleep(1.5, 2.5)
        except TimeoutException:
            pass

        # Xong
        done_btn = wait_and_find(driver, PAGE_CREATION["done_button"], timeout=8)
        done_btn.click()
        human_sleep(3.0, 5.0)

        logger.info("Page finalization completed")
        return True

    except Exception as e:
        logger.error(f"Page finalization failed: {e}")
        return False
