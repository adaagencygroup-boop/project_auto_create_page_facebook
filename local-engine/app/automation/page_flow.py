"""
page_flow.py
Kịch bản tự động điền form tạo Fanpage Facebook (UC-05):
  B1 → B10: Truy cập URL → Nhập info → Tải ảnh Avatar/Cover
"""
import time
import logging
import os
import re
from selenium import webdriver
from selenium.webdriver.common.action_chains import ActionChains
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

PAGE_CREATION_URL = "https://web.facebook.com/pages/creation/?ref_type=launch_point"


def _raise_if_creator_stopped():
    """Tạm dừng ngay nếu FE pause; cắt hẳn nếu dừng khẩn cấp (tránh import vòng)."""
    from app.local_api.routes import raise_if_creator_stopped, wait_if_paused
    wait_if_paused()
    raise_if_creator_stopped()


def _type_and_verify(driver, element, text: str, attempts: int = 3):
    """
    Gõ text vào input rồi kiểm tra lại value. Form FB (React) đôi khi nuốt ký tự đầu
    khi ô vừa nhận focus → xoá và gõ lại nếu value không khớp.
    """
    for attempt in range(1, attempts + 1):
        try:
            element.click()
        except Exception:
            driver.execute_script("arguments[0].focus();", element)
        time.sleep(0.6)
        element.send_keys(Keys.CONTROL, "a")
        element.send_keys(Keys.DELETE)
        time.sleep(0.3)
        human_type(element, text)
        time.sleep(0.5)
        value = (element.get_attribute("value") or "").strip()
        if value == text.strip():
            return
        logger.warning(f"Typed value mismatch (attempt {attempt}): expected '{text}', got '{value}'")
    raise RuntimeError(f"Không nhập được đúng tên Page: '{text}'")


_CREATE_HOOK_JS = """
window.__fbCreateResult = null;
if (!window.__fbCreateHooked) {
  window.__fbCreateHooked = true;
  const grab = (text) => {
    if (!text || text.indexOf('additional_profile_plus_create') === -1) return;
    try {
      const m = text.match(/"error_message":"((?:[^"\\\\]|\\\\.)*)"/);
      window.__fbCreateResult = { error: m ? JSON.parse('"' + m[1] + '"') : null };
    } catch (e) { window.__fbCreateResult = { error: null }; }
  };
  const os = XMLHttpRequest.prototype.send;
  XMLHttpRequest.prototype.send = function () {
    this.addEventListener('load', () => { try { grab(this.responseText); } catch (e) {} });
    return os.apply(this, arguments);
  };
}
"""


def _install_create_response_hook(driver):
    """Bắt response GraphQL 'additional_profile_plus_create' để đọc lỗi FB trả về (FB không hiện lỗi trên UI)."""
    try:
        driver.execute_script(_CREATE_HOOK_JS)
    except Exception as e:
        logger.debug(f"Create hook install note: {e}")


def _on_setup_step2(driver) -> bool:
    """Nhận diện dương tính đã chuyển sang Bước 1/5 (Hoàn tất quá trình thiết lập Trang)."""
    markers = (
        list(PAGE_CREATION.get("step2_markers", []))
        + list(PAGE_CREATION.get("phone_input", [])[:3])
        + list(PAGE_CREATION.get("email_input", [])[:3])
        + list(PAGE_CREATION.get("next_button", [])[:2])
    )
    for xp in markers:
        try:
            if any(el.is_displayed() for el in driver.find_elements(By.XPATH, xp)):
                return True
        except Exception:
            continue
    return False


def _still_on_create_form(driver) -> bool:
    """Chỉ kiểm tra các locator ngữ nghĩa của Bước 1 (không dùng fallback combobox/search chung)."""
    if _on_setup_step2(driver):
        return False
    step1_locators = (
        list(PAGE_CREATION["category_input"][:4])
        + list(PAGE_CREATION["page_name_input"][:3])
        + list(PAGE_CREATION["create_page_button"][:4])
    )
    for xp in step1_locators:
        try:
            if any(el.is_displayed() for el in driver.find_elements(By.XPATH, xp)):
                return True
        except Exception:
            continue
    return False


def _wait_create_page_result(driver, timeout: int = 25):
    """
    Sau khi bấm Tạo Page: chờ form đổi sang bước tiếp theo.
    Nếu FB trả error_message (vd: 'You have created too many Pages recently') → raise ngay với lỗi rõ ràng.
    """
    steps = max(1, int(timeout * 2))
    for step in range(steps):
        _raise_if_creator_stopped()
        time.sleep(0.5)
        try:
            res = driver.execute_script("return window.__fbCreateResult;")
        except Exception:
            res = None
        if res and res.get("error"):
            raise RuntimeError(f"Facebook từ chối tạo Page: {res['error']}")
        if _on_setup_step2(driver) or not _still_on_create_form(driver):
            logger.info("Create Page accepted by Facebook, moved to next step")
            return
        # Form vẫn còn sau ~5s và chưa có lỗi XHR: thử click lại 1 lần giữa chừng
        if step == 10:
            try:
                again = wait_and_find(driver, PAGE_CREATION["create_page_button"], timeout=3)
                driver.execute_script("arguments[0].click();", again)
            except Exception:
                pass
    raise RuntimeError("Đã bấm 'Tạo Trang' nhưng Facebook không chuyển sang bước tiếp theo")


def _save_debug_snapshot(driver, tag: str):
    """Lưu screenshot + URL khi lỗi để debug (generated_assets/debug)."""
    try:
        from app.utils.paths import ASSETS_DIR
        debug_dir = os.path.join(str(ASSETS_DIR), "debug")
        os.makedirs(debug_dir, exist_ok=True)
        path = os.path.join(debug_dir, f"{time.strftime('%Y%m%d_%H%M%S')}_{tag}.png")
        driver.save_screenshot(path)
        logger.info(f"Debug screenshot saved: {path} (url={driver.current_url})")
    except Exception as snap_err:
        logger.debug(f"Debug snapshot failed: {snap_err}")


def _is_global_search_input(driver, element) -> bool:
    """Chặn tuyệt đối trường hợp bắt nhầm ô Tìm kiếm toàn cục ở top navbar (role=banner)."""
    try:
        aria = (element.get_attribute("aria-label") or "").lower()
        ph = (element.get_attribute("placeholder") or "").lower()
        if "tìm kiếm trên facebook" in aria or "search facebook" in aria:
            return True
        if "tìm kiếm trên facebook" in ph or "search facebook" in ph:
            return True
    except Exception:
        pass
    try:
        in_banner = driver.execute_script(
            "return Boolean(arguments[0] && arguments[0].closest && arguments[0].closest('[role=\"banner\"]'));",
            element,
        )
        return bool(in_banner)
    except Exception:
        return False


def _type_category_query(driver, cat_input, query: str):
    """Click/focus ô hạng mục, xóa sạch kiểu React rồi gõ query."""
    try:
        cat_input.click()
    except Exception:
        driver.execute_script("arguments[0].focus();", cat_input)
    time.sleep(0.3)
    try:
        cat_input.send_keys(Keys.CONTROL, "a")
        cat_input.send_keys(Keys.BACKSPACE)
    except Exception:
        try:
            cat_input.clear()
        except Exception:
            pass
    time.sleep(0.2)
    human_type(cat_input, query)
    human_sleep(1.5, 2.5)


def _is_create_button_disabled(driver):
    """Kiểm tra nút Tạo Trang có đang bị khóa (aria-disabled='true') không. Trả None nếu không tìm thấy."""
    for xp in PAGE_CREATION.get("create_page_button", []):
        try:
            for el in driver.find_elements(By.XPATH, xp):
                if el.is_displayed():
                    aria_dis = (el.get_attribute("aria-disabled") or "").strip().lower()
                    dis_attr = el.get_attribute("disabled")
                    return aria_dis == "true" or bool(dis_attr)
        except Exception:
            continue
    return None


def _is_category_selected(driver, cat_input=None) -> bool:
    """Xác minh Facebook đã thực sự chọn hạng mục (nút Tạo Trang mở khóa hoặc có chip đã chọn)."""
    btn_disabled = _is_create_button_disabled(driver)
    if btn_disabled is False:
        return True
    try:
        has_chip = driver.execute_script(
            """
            const removeBtns = Array.from(document.querySelectorAll(
              '[role="button"][aria-label], button[aria-label]'
            ));
            for (const el of removeBtns) {
              if (el.closest && el.closest('[role="banner"]')) continue;
              const a = (el.getAttribute('aria-label') || '').trim().toLowerCase();
              if (/^(xóa|gỡ|remove)\\b/.test(a)) {
                const r = el.getBoundingClientRect();
                if (r && r.width > 5 && r.height > 5) return true;
              }
            }
            return false;
            """
        )
        if has_chip:
            return True
    except Exception:
        pass
    if btn_disabled is True:
        return False
    if cat_input is not None:
        try:
            return (cat_input.get_attribute("value") or "").strip() == ""
        except Exception:
            pass
    return False


def _dispatch_pointer_click(driver, element):
    """Phát đầy đủ chuỗi pointerdown/mousedown/mouseup/click cho React Comet typeahead."""
    driver.execute_script(
        """
        const el = arguments[0];
        if (!el) return;
        const target = el.querySelector('span') || el;
        const rect = target.getBoundingClientRect();
        const cx = rect.left + rect.width / 2;
        const cy = rect.top + rect.height / 2;
        const opts = { bubbles: true, cancelable: true, view: window, clientX: cx, clientY: cy, button: 0, buttons: 1 };
        for (const [type, Cls] of [
          ['pointerdown', PointerEvent],
          ['mousedown', MouseEvent],
          ['pointerup', PointerEvent],
          ['mouseup', MouseEvent],
          ['click', MouseEvent],
        ]) {
          try {
            target.dispatchEvent(new Cls(type, opts));
          } catch (e) {
            target.dispatchEvent(new MouseEvent(type, opts));
          }
        }
        """,
        element,
    )


def _real_click_option(driver, element, cat_input=None) -> bool:
    """Thử click thật (native -> ActionChains -> pointer events) và xác minh đã chọn thành công."""
    strategies = [
        lambda: element.click(),
        lambda: ActionChains(driver).move_to_element(element).pause(0.1).click().perform(),
        lambda: _dispatch_pointer_click(driver, element),
    ]
    for fn in strategies:
        try:
            fn()
        except Exception:
            continue
        time.sleep(0.6)
        if _is_category_selected(driver, cat_input):
            return True
    return False


def _click_category_dropdown_option(driver, cat_input, query: str) -> bool:
    """Tìm option trong dropdown ngay bên dưới cat_input rồi click thật và xác minh."""
    option_el = None
    try:
        option_el = driver.execute_script(
            """
            const inp = arguments[0];
            const query = String(arguments[1] || '').toLowerCase().trim();
            if (!inp || !inp.getBoundingClientRect) return null;
            const ir = inp.getBoundingClientRect();
            if (!ir || ir.width < 10 || ir.height < 10) return null;
            let nodes = Array.from(document.querySelectorAll(
              '[role="option"], [role="menuitem"], [role="menuitemradio"], [role="listbox"] [role="button"], ul[role="listbox"] li'
            ));
            if (!nodes.length) {
              nodes = Array.from(document.querySelectorAll('[role="button"], [tabindex="0"]'));
            }
            const scored = [];
            for (const el of nodes) {
              if (el.closest && el.closest('[role="banner"]')) continue;
              const r = el.getBoundingClientRect();
              if (!r || r.width < 60 || r.height < 20 || r.height > 90) continue;
              if (r.top < ir.bottom - 6 || r.top > ir.bottom + 360) continue;
              if (r.left < ir.left - 50 || r.right > ir.right + 60) continue;
              const text = (el.innerText || el.textContent || '').replace(/\\s+/g, ' ').trim();
              if (!text || text.length > 80) continue;
              const lower = text.toLowerCase();
              if (lower === 'tạo trang' || lower === 'create page' || lower === 'create a page' || lower.includes('hạng mục phổ biến') || lower.includes('popular categories')) continue;
              let score = 1;
              if (query && lower === query) score = 100;
              else if (query && (lower.includes(query) || query.includes(lower))) score = 50;
              scored.push({ el, score, top: r.top });
            }
            if (!scored.length) return null;
            scored.sort((a, b) => (b.score - a.score) || (a.top - b.top));
            return scored[0].el;
            """,
            cat_input,
            query,
        )
    except Exception:
        option_el = None

    if option_el is not None:
        if _real_click_option(driver, option_el, cat_input):
            human_sleep(0.4, 0.8)
            return True

    try:
        first_suggestion = wait_and_find(
            driver, PAGE_CREATION["category_first_suggestion"], timeout=5
        )
        if _real_click_option(driver, first_suggestion, cat_input):
            human_sleep(0.4, 0.8)
            return True
    except TimeoutException:
        pass
    return False


def _click_matching_popular_chip(driver, category: str) -> bool:
    """Nếu category trùng sẵn với chip 'Hạng mục phổ biến', click thẳng chip cho nhanh và chắc."""
    want = (category or "").strip().lower()
    if not want:
        return False
    try:
        chip_el = driver.execute_script(
            """
            const want = arguments[0];
            const buttons = Array.from(document.querySelectorAll('[role="button"]'));
            for (const el of buttons) {
              if (el.closest && el.closest('[role="banner"]')) continue;
              const r = el.getBoundingClientRect();
              if (!r || r.width < 20 || r.height < 16 || r.height > 60) continue;
              const text = (el.innerText || el.textContent || '').replace(/\\s+/g, ' ').trim().toLowerCase();
              if (text === want) return el;
            }
            return null;
            """,
            want,
        )
    except Exception:
        chip_el = None

    if chip_el is not None:
        try:
            driver.execute_script("arguments[0].scrollIntoView({block:'center'});", chip_el)
        except Exception:
            pass
        if _real_click_option(driver, chip_el):
            human_sleep(0.4, 0.8)
            return True
    return False


def _select_popular_category_chip(driver) -> bool:
    """Fallback click 1 chip trong mục 'Hạng mục phổ biến' nếu dropdown không có kết quả."""
    for xp in PAGE_CREATION.get("popular_category_chips", []):
        try:
            for chip in driver.find_elements(By.XPATH, xp):
                if chip.is_displayed():
                    try:
                        driver.execute_script("arguments[0].scrollIntoView({block:'center'});", chip)
                    except Exception:
                        pass
                    if _real_click_option(driver, chip):
                        human_sleep(0.4, 0.8)
                        return True
        except Exception:
            continue
    return False


def _select_category(driver, category: str):
    """Điền hạng mục vào ô 'Tìm kiếm hạng mục' (không bắt nhầm banner), click thật và xác minh đã chọn."""
    _raise_if_creator_stopped()

    # Bước 0: Nếu category trùng sẵn với chip 'Hạng mục phổ biến', click thẳng
    if _click_matching_popular_chip(driver, category):
        logger.info(f"Category selected directly via popular chip: {category}")
        return

    cat_input = wait_and_find(driver, PAGE_CREATION["category_input"], timeout=15)
    if _is_global_search_input(driver, cat_input):
        raise RuntimeError("Phát hiện input nằm trong thanh tìm kiếm toàn cục Facebook (banner), từ chối thao tác")

    # Bước 1: Gõ hạng mục từ Gemini
    _type_category_query(driver, cat_input, category)
    if _click_category_dropdown_option(driver, cat_input, category):
        logger.info(f"Category selected: {category}")
        return

    # Thử ArrowDown + Enter (an toàn vì đã xác nhận cat_input không nằm trong banner)
    try:
        cat_input.send_keys(Keys.ARROW_DOWN)
        time.sleep(0.3)
        cat_input.send_keys(Keys.ENTER)
        time.sleep(0.7)
        if _is_category_selected(driver, cat_input):
            logger.info(f"Category selected via keyboard: {category}")
            return
    except Exception:
        pass

    # Bước 2: Fallback sang hạng mục chuẩn phổ biến của Facebook
    for fb_cat in ("Sản phẩm/Dịch vụ", "Mua sắm & bán lẻ", "Product/service"):
        if fb_cat.lower() == (category or "").strip().lower():
            continue
        _raise_if_creator_stopped()
        _type_category_query(driver, cat_input, fb_cat)
        if _click_category_dropdown_option(driver, cat_input, fb_cat):
            logger.warning(f"Category '{category}' had no match; fallback selected: {fb_cat}")
            return

    # Bước 3: Đóng dropdown, xóa ô search và click chip 'Hạng mục phổ biến'
    try:
        cat_input.send_keys(Keys.ESCAPE)
        cat_input.send_keys(Keys.CONTROL, "a")
        cat_input.send_keys(Keys.BACKSPACE)
        time.sleep(0.4)
    except Exception:
        pass
    if _select_popular_category_chip(driver):
        logger.warning(f"Category '{category}' fallback selected via popular chip")
        return

    raise RuntimeError(f"Không chọn được hạng mục Facebook cho '{category}' (nút Tạo Trang vẫn bị khóa)")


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


# Tên tìm trong menu Country code (FB EN/VI). Ưu tiên tên nước vì "+1" khớp cả nhiều quốc gia.
_COUNTRY_SEARCH_TERMS = {
    "+84": ["Vietnam", "Việt Nam", "Viet Nam", "+84"],
    "+1": ["United States", "Hoa Kỳ", "US +1", "+1"],
    "+63": ["Philippines", "Philippine", "+63"],
    "+62": ["Indonesia", "+62"],
    "+66": ["Thailand", "Thái Lan", "+66"],
    "+855": ["Cambodia", "Campuchia", "+855"],
    "+856": ["Laos", "Lào", "+856"],
    "+60": ["Malaysia", "+60"],
    "+65": ["Singapore", "+65"],
    "+81": ["Japan", "Nhật Bản", "+81"],
    "+82": ["South Korea", "Korea", "Hàn Quốc", "+82"],
    "+86": ["China", "Trung Quốc", "+86"],
    "+44": ["United Kingdom", "UK", "+44"],
    "+61": ["Australia", "Úc", "+61"],
}


def _country_code_label(driver) -> str:
    """Đọc aria-label hoặc text ngắn nút Country code hiện tại (vd: 'Country code, US +1' hoặc 'US+1')."""
    try:
        return driver.execute_script(
            """
            const nodes = Array.from(document.querySelectorAll(
              '[role="button"], [role="combobox"]'
            ));
            for (const el of nodes) {
              if (el.closest && el.closest('[role="banner"]')) continue;
              const a = (el.getAttribute('aria-label') || '').trim();
              if (/country code|mã quốc gia/i.test(a)) return a;
            }
            for (const el of nodes) {
              if (el.closest && el.closest('[role="banner"]')) continue;
              const r = el.getBoundingClientRect();
              if (!r || r.width < 20 || r.height < 16) continue;
              const t = (el.innerText || el.textContent || '').replace(/\\s+/g, '').trim();
              if (t && t.length <= 16 && /^([A-Z]{2})?\\+\\d+$/.test(t)) return t;
            }
            return '';
            """
        ) or ""
    except Exception:
        return ""


def _country_code_matches(label: str, clean_cc: str) -> bool:
    """Khớp mã trong phần sau dấu phẩy của aria-label (tránh +1 khớp nhầm)."""
    if not label or not clean_cc:
        return False
    digits = clean_cc.lstrip("+")
    tail = label.split(",")[-1].strip() if "," in label else label
    found = re.findall(r"\+(\d+)", tail)
    if found:
        return found[-1] == digits
    return clean_cc in tail


def _select_country_code(driver, country_code: str):
    """Chọn mã quốc gia trên form pages/creation. FB hay mặc định US +1 theo locale nick."""
    if not country_code:
        return
    clean_cc = country_code.strip()
    if not clean_cc.startswith("+"):
        clean_cc = "+" + clean_cc
    search_terms = list(_COUNTRY_SEARCH_TERMS.get(clean_cc, [clean_cc]))
    if clean_cc not in search_terms:
        search_terms.append(clean_cc)

    def _already_ok() -> bool:
        return _country_code_matches(_country_code_label(driver), clean_cc)

    if _already_ok():
        logger.info("Country code already %s (%s)", clean_cc, _country_code_label(driver))
        return

    last_err = None
    for attempt in range(1, 4):
        try:
            cc_btn = wait_and_find(driver, PAGE_CREATION["country_code_selector"], timeout=8)
            try:
                cc_btn.click()
            except Exception:
                driver.execute_script("arguments[0].click();", cc_btn)
            human_sleep(0.8, 1.4)

            search_inputs = driver.find_elements(
                By.XPATH,
                "//*[@role='menu' or @role='listbox' or @role='dialog']"
                "//input[not(@type='hidden')]",
            )
            typed = False
            for term in search_terms:
                for inp in search_inputs:
                    try:
                        if not inp.is_displayed():
                            continue
                        inp.click()
                        inp.send_keys(Keys.CONTROL, "a")
                        inp.send_keys(Keys.BACKSPACE)
                        human_type(inp, term)
                        human_sleep(0.9, 1.4)
                        typed = True
                        break
                    except Exception:
                        continue
                if typed:
                    break

            opt_el = driver.execute_script(
                """
                const wantCode = arguments[0];
                const terms = (arguments[1] || []).map((t) => String(t).toLowerCase());
                const digits = String(wantCode).replace('+', '');
                const roles = new Set(['option', 'menuitem', 'menuitemradio', 'button', 'row']);
                const nodes = Array.from(document.querySelectorAll(
                  '[role="option"], [role="menuitem"], [role="menuitemradio"], [role="button"], [role="row"], li'
                ));
                const visible = (el) => {
                  const r = el.getBoundingClientRect();
                  return r.width > 8 && r.height > 8;
                };
                const scored = [];
                for (const el of nodes) {
                  if (el.closest && el.closest('[role="banner"]')) continue;
                  if (!visible(el)) continue;
                  const role = (el.getAttribute('role') || '').toLowerCase();
                  if (role && !roles.has(role) && el.tagName !== 'LI') continue;
                  const aria = (el.getAttribute('aria-label') || '');
                  if (/country code|mã quốc gia/i.test(aria) && /\\+\\d+/.test(aria)) continue;
                  const text = ((el.innerText || el.textContent || '') + ' ' + aria)
                    .replace(/\\s+/g, ' ').trim();
                  if (!text || text.length > 120) continue;
                  const lower = text.toLowerCase();
                  const hasCode = text.includes(wantCode)
                    || new RegExp('\\\\+' + digits + '(?!\\\\d)').test(text);
                  const hasName = terms.some((t) => t && lower.includes(t));
                  if (!hasCode && !hasName) continue;
                  scored.push({ el, score: (hasCode ? 10 : 0) + (hasName ? 5 : 0) });
                }
                scored.sort((a, b) => b.score - a.score);
                return scored.length ? scored[0].el : null;
                """,
                clean_cc,
                search_terms,
            )
            clicked = False
            if opt_el is not None:
                try:
                    opt_el.click()
                    clicked = True
                except Exception:
                    try:
                        _dispatch_pointer_click(driver, opt_el)
                        clicked = True
                    except Exception:
                        try:
                            driver.execute_script("arguments[0].click();", opt_el)
                            clicked = True
                        except Exception:
                            clicked = False

            if not clicked:
                fallback_xpaths = [
                    f'//div[@role="option" or @role="menuitem" or @role="menuitemradio"][contains(., "{clean_cc}")]',
                    f'//span[contains(., "{clean_cc}")]/ancestor::*[@role="option" or @role="menuitem" or @role="button"][1]',
                ]
                if clean_cc == "+84":
                    fallback_xpaths[1:1] = list(PAGE_CREATION.get("country_vietnam_option") or [])
                for xp in fallback_xpaths:
                    for opt in driver.find_elements(By.XPATH, xp):
                        try:
                            if opt.is_displayed():
                                driver.execute_script("arguments[0].click();", opt)
                                clicked = True
                                break
                        except Exception:
                            continue
                    if clicked:
                        break

            human_sleep(0.7, 1.2)
            try:
                driver.switch_to.active_element.send_keys(Keys.ESCAPE)
            except Exception:
                pass

            if _already_ok():
                logger.info(
                    "Country code selected: %s (attempt %s) → %s",
                    clean_cc,
                    attempt,
                    _country_code_label(driver),
                )
                return

            last_err = f"sau lần {attempt} vẫn là: {_country_code_label(driver) or '(không đọc được)'}"
            logger.warning("Chưa chọn được %s — %s", clean_cc, last_err)
            human_sleep(0.5, 0.9)
        except Exception as cc_err:
            last_err = str(cc_err)
            logger.warning("Country code attempt %s failed: %s", attempt, cc_err)

    logger.error(
        "Không chọn được mã quốc gia %s (FB mặc định US +1). Chi tiết: %s",
        clean_cc,
        last_err,
    )
    raise RuntimeError(
        f"Không đổi được Country code sang {clean_cc} (đang: {_country_code_label(driver) or 'US +1'}). "
        "Nút Next sẽ bị khóa nếu SĐT Việt Nam gắn mã Mỹ."
    )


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
        _raise_if_creator_stopped()
        # ── Đảm bảo trình duyệt đang ở Profile cá nhân gốc, không kẹt trong Fanpage vòng trước ──
        try:
            from app.automation.login_flow import ensure_personal_profile
            ensure_personal_profile(driver)
        except Exception as pe:
            logger.debug(f"Pre-creation ensure_personal_profile note: {pe}")

        # ── B1: Truy cập trang tạo Page ──
        _raise_if_creator_stopped()
        logger.info(f"Opening page creation form for '{page_name}'")
        driver.get(PAGE_CREATION_URL)
        human_sleep(3.0, 5.0)

        # ── B2: Nhập tên trang (kèm fallback nếu phiên FB bị kẹt hoặc chưa load) ──
        _raise_if_creator_stopped()
        name_input = None
        try:
            name_input = wait_and_find(driver, PAGE_CREATION["page_name_input"], timeout=10)
        except TimeoutException:
            logger.warning(f"Chưa thấy form tạo trang cho '{page_name}', kích hoạt fallback reset profile cá nhân...")
            try:
                from app.automation.login_flow import ensure_personal_profile
                ensure_personal_profile(driver)
            except Exception:
                pass
            _raise_if_creator_stopped()
            driver.get(PAGE_CREATION_URL)
            human_sleep(3.5, 5.5)
            name_input = wait_and_find(driver, PAGE_CREATION["page_name_input"], timeout=15)

        _type_and_verify(driver, name_input, page_name)
        human_sleep(0.5, 1.0)

        # ── B3: Nhập hạng mục ──
        _raise_if_creator_stopped()
        _select_category(driver, category)

        # ── B4: Nhập bio (form FB mới không còn ô Bio → chờ ngắn rồi bỏ qua) ──
        _raise_if_creator_stopped()
        try:
            bio_el = wait_and_find(driver, PAGE_CREATION["bio_textarea"], timeout=3)
            human_type(bio_el, bio)
            human_sleep(0.5, 1.0)
        except TimeoutException:
            logger.warning("Bio textarea not found, skipping")

        # ── B5: Click "Tạo Trang" và xác nhận FB đã thực sự tạo Page ──
        _raise_if_creator_stopped()
        _install_create_response_hook(driver)
        create_btn = wait_and_find(driver, PAGE_CREATION["create_page_button"], timeout=25)
        if (create_btn.get_attribute("aria-disabled") or "").strip().lower() == "true":
            try:
                driver.switch_to.active_element.send_keys(Keys.ESCAPE)
            except Exception:
                pass
            time.sleep(1.0)
            if (create_btn.get_attribute("aria-disabled") or "").strip().lower() == "true":
                raise RuntimeError("Nút 'Tạo Trang' vẫn đang bị khóa (chưa chọn được hạng mục hoặc tên Trang chưa hợp lệ)")
        try:
            driver.execute_script("arguments[0].scrollIntoView({block:'center'});", create_btn)
        except Exception:
            pass
        human_sleep(0.3, 0.6)
        clicked = False
        try:
            create_btn.click()
            clicked = True
        except Exception as click_err:
            logger.warning(f"Create Page native click failed, fallback JS: {click_err}")
        if not clicked:
            try:
                driver.execute_script("arguments[0].click();", create_btn)
                clicked = True
            except Exception as js_err:
                logger.warning(f"Create Page JS click failed: {js_err}")
        if not clicked:
            raise TimeoutException("Không bấm được nút Create Page / Tạo Trang")
        logger.info("Clicked 'Tạo Trang' button, waiting for page to be created...")
        _wait_create_page_result(driver)
        human_sleep(2.0, 3.5)

        # ── B6: Điền thông tin liên hệ ──
        _raise_if_creator_stopped()
        if phone:
            try:
                phone_el = wait_and_find(driver, PAGE_CREATION["phone_input"], timeout=12)
            except TimeoutException:
                phone_el = None
                logger.warning("Phone input not found")

            if phone_el is not None:
                cc_ok = True
                try:
                    _select_country_code(driver, country_code or "+84")
                except Exception as cc_fail:
                    cc_ok = False
                    logger.warning("Không đổi được mã quốc gia (%s) — bỏ trống SĐT để tiếp tục điền Email/Địa chỉ.", cc_fail)
                    try:
                        phone_el.send_keys(Keys.CONTROL, "a")
                        phone_el.send_keys(Keys.BACKSPACE)
                    except Exception:
                        pass

                if cc_ok:
                    try:
                        driver.execute_script("arguments[0].scrollIntoView({block:'center'});", phone_el)
                    except Exception:
                        pass
                    try:
                        phone_el.clear()
                    except Exception:
                        driver.execute_script("arguments[0].value='';", phone_el)
                    clean_phone = phone.strip()
                    prefix = (country_code or "+84").replace("+", "").strip()
                    if prefix and clean_phone.startswith(f"+{prefix}"):
                        clean_phone = clean_phone[len(prefix) + 1 :]
                    elif prefix and clean_phone.startswith(prefix) and len(clean_phone) > 9:
                        clean_phone = clean_phone[len(prefix) :]
                    if (country_code or "+84") == "+84" and not clean_phone.startswith("0") and len(clean_phone) == 9:
                        clean_phone = "0" + clean_phone

                    human_type(phone_el, clean_phone)
                    human_sleep(0.8, 1.5)
                    if not _country_code_matches(_country_code_label(driver), country_code or "+84"):
                        logger.warning(
                            "Sau khi điền SĐT, Country code vẫn là '%s' (cần %s) — xóa SĐT để tránh khóa nút Tiếp.",
                            _country_code_label(driver),
                            country_code or "+84",
                        )
                        try:
                            phone_el.send_keys(Keys.CONTROL, "a")
                            phone_el.send_keys(Keys.BACKSPACE)
                        except Exception:
                            pass

        if email:
            try:
                email_el = wait_and_find(driver, PAGE_CREATION["email_input"], timeout=12)
                try:
                    driver.execute_script("arguments[0].scrollIntoView({block:'center'});", email_el)
                except Exception:
                    pass
                email_el.clear()
                human_type(email_el, email)
                human_sleep(0.8, 1.5)
            except TimeoutException:
                logger.warning("Email input not found")

        # ── B7: Điền địa chỉ ──
        _raise_if_creator_stopped()
        if address:
            _fill_address(driver, address)

        human_sleep(1.0, 2.0)

        # ── B8: Chọn "Luôn mở cửa" ──
        _raise_if_creator_stopped()
        try:
            radio = wait_and_find(driver, PAGE_CREATION["always_open_radio"], timeout=10)
            try:
                driver.execute_script("arguments[0].scrollIntoView({block:'center'});", radio)
            except Exception:
                pass
            if not radio.is_selected():
                try:
                    radio.click()
                except Exception:
                    driver.execute_script("arguments[0].click();", radio)
        except TimeoutException:
            logger.warning("Always open radio not found")

        # ── B9: Bấm "Tiếp" để chuyển sang trang media ──
        _raise_if_creator_stopped()
        next_btn = wait_and_find(driver, PAGE_CREATION["next_button"], timeout=20)
        try:
            driver.execute_script("arguments[0].scrollIntoView({block:'center'});", next_btn)
        except Exception:
            pass
        try:
            next_btn.click()
        except Exception:
            driver.execute_script("arguments[0].click();", next_btn)
        human_sleep(4.0, 6.0)

        # ── B10: Tải Avatar ──
        _raise_if_creator_stopped()
        if avatar_path:
            logger.info(f"Uploading avatar from: {avatar_path}")
            _upload_file(driver, PAGE_CREATION["avatar_file_input"], avatar_path)
            human_sleep(2.0, 3.5)

        # ── B10: Tải Cover ──
        _raise_if_creator_stopped()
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

        # Trả về thành công ở bước điền form và upload media. URL chính thức sẽ được lấy ở finalize_page sau khi bấm Xong.
        _raise_if_creator_stopped()
        result["page_url"] = ""
        result["success"] = True
        logger.info(f"Page '{page_name}' wizard inputs & media completed. Ready for finalization.")

    except Exception as e:
        from app.local_api.routes import CreatorStopRequested, stop_task_requested
        if isinstance(e, CreatorStopRequested) or stop_task_requested:
            result["error"] = "Đã dừng khẩn cấp"
            result["success"] = False
            return result
        logger.exception(f"Page creation failed for '{page_name}': {e}")
        result["error"] = str(e)
        _save_debug_snapshot(driver, "page_creation_failed")

    return result


def clean_facebook_page_url(url: str) -> str:
    """
    Chuẩn hóa URL Fanpage Facebook:
    - Loại bỏ các URL wizard/tạo trang: pages/creation
    - Chuẩn hóa web.facebook.com -> www.facebook.com
    - Giữ lại query id nếu là profile.php?id=...
    - Loại bỏ query params rác (?modal=..., ?ref=..., ?notif_id=...)
    - Loại bỏ các đường dẫn hệ thống chung (/settings, /login, /messages...)
    """
    if not url:
        return ""
    clean = url.strip()
    if "pages/creation" in clean:
        return ""

    import urllib.parse
    clean = clean.replace("web.facebook.com", "www.facebook.com")
    parsed = urllib.parse.urlparse(clean)
    if "facebook.com" not in parsed.netloc:
        return ""

    path = parsed.path.strip("/")
    if not path:
        return ""

    raw_first_segment = path.split("/")[0]
    first_segment = raw_first_segment.lower()
    system_paths = {
        "login", "checkpoint", "two_step", "recover", "help", "watch", "marketplace",
        "groups", "gaming", "bookmarks", "settings", "messages", "notifications",
        "friends", "events", "saved", "memories", "stories", "reels", "ads", "fundraisers",
        "me", "allactivity", "privacy", "policies", "terms", "support", "biz_web"
    }
    if first_segment in system_paths:
        return ""

    netloc = "www.facebook.com"
    if "profile.php" in path:
        qs = urllib.parse.parse_qs(parsed.query)
        page_id = qs.get("id", [""])[0]
        if page_id:
            return f"https://{netloc}/profile.php?id={page_id}"
        return ""

    if first_segment == "pages":
        return f"https://{netloc}/{path}"

    return f"https://{netloc}/{raw_first_segment}"


def finalize_page(driver: webdriver.Chrome) -> str:
    """
    Hoàn tất flow sau upload ảnh:
    - Bấm Tiếp (Invite Friends / Additional steps)
    - Bỏ qua WhatsApp nếu xuất hiện
    - Bấm Tiếp
    - Bấm Xong (Done)
    - Chờ Facebook redirect từ pages/creation sang URL Fanpage thực tế
    - Tự động đóng popup khảo sát / Welcome tour nếu có
    - Trả về: URL thực tế của Fanpage vừa tạo (str) hoặc "" nếu không lấy được
    """
    real_page_url = ""
    try:
        _raise_if_creator_stopped()
        # Bước 1: Click Tiếp sau khi upload media
        try:
            next_btn = wait_and_find(driver, PAGE_CREATION["next_button"], timeout=8)
            try:
                next_btn.click()
            except Exception:
                driver.execute_script("arguments[0].click();", next_btn)
            human_sleep(2.0, 3.5)
        except TimeoutException:
            logger.info("First next button not found or already progressed")

        # Bước 2: Bỏ qua WhatsApp nếu có
        try:
            skip_btn = wait_and_find(driver, PAGE_CREATION["skip_whatsapp_button"], timeout=5)
            try:
                skip_btn.click()
            except Exception:
                driver.execute_script("arguments[0].click();", skip_btn)
            human_sleep(1.5, 2.5)
        except TimeoutException:
            logger.info("WhatsApp skip not needed")

        # Bước 3: Tiếp (Invite friends / Page notifications)
        try:
            next_btn2 = wait_and_find(driver, PAGE_CREATION["next_button"], timeout=6)
            try:
                next_btn2.click()
            except Exception:
                driver.execute_script("arguments[0].click();", next_btn2)
            human_sleep(1.5, 2.5)
        except TimeoutException:
            pass

        # Bước 4: Xong (Done / Hoàn tất)
        try:
            done_btn = wait_and_find(driver, PAGE_CREATION["done_button"], timeout=10)
            try:
                done_btn.click()
            except Exception:
                driver.execute_script("arguments[0].click();", done_btn)
            logger.info("Clicked 'Done' button. Waiting for page redirect...")
            human_sleep(3.0, 5.0)
        except TimeoutException:
            logger.warning("Done button not found, checking if page already redirected...")

        # Bước 5: Chờ Facebook redirect ra khỏi trang pages/creation (tối đa 20s)
        start_wait = time.time()
        while time.time() - start_wait < 20:
            _raise_if_creator_stopped()
            cur = (driver.current_url or "").strip()
            if cur and "pages/creation" not in cur and ("facebook.com" in cur):
                real_page_url = cur
                logger.info(f"Detected redirect away from pages/creation: {real_page_url}")
                break
            # Thử click lại Xong hoặc Tiếp nếu nút vẫn hiển thị
            for btn_key in ["done_button", "next_button", "skip_whatsapp_button"]:
                try:
                    retry_btn = wait_and_find(driver, PAGE_CREATION[btn_key], timeout=1)
                    try:
                        retry_btn.click()
                    except Exception:
                        driver.execute_script("arguments[0].click();", retry_btn)
                    human_sleep(2.0, 3.0)
                    break
                except Exception:
                    pass
            human_sleep(1.0, 1.5)

        # Bước 6: Nếu redirect về feed trang chủ facebook.com, truy cập /me để lấy URL Page thực tế
        cleaned = clean_facebook_page_url(real_page_url)
        if not cleaned:
            cur = (driver.current_url or "").strip()
            if cur and ("pages/creation" not in cur) and (cur.rstrip("/") in ["https://www.facebook.com", "https://web.facebook.com"]):
                try:
                    logger.info("On root Facebook feed after creation. Resolving /me for Page profile URL...")
                    driver.get("https://web.facebook.com/me")
                    for _ in range(5):
                        human_sleep(1.0, 1.5)
                        cur_me = (driver.current_url or "").strip()
                        c = clean_facebook_page_url(cur_me)
                        if c:
                            cleaned = c
                            break
                except Exception as me_err:
                    logger.warning(f"Failed to navigate /me: {me_err}")

        # Bước 7: Đóng popup giới thiệu tour nếu có
        try:
            tour_selectors = [
                '//div[@aria-label="Đóng" or @aria-label="Close" or @aria-label="dismiss"][@role="button"]',
                '//span[text()="Không phải bây giờ" or text()="Not now" or text()="Lúc khác"]/ancestor::div[@role="button"]',
                '//div[@role="button" and (contains(., "Không phải bây giờ") or contains(., "Not now") or contains(., "Lúc khác"))]',
                '//button[contains(., "Không phải bây giờ") or contains(., "Not now")]',
            ]
            for xp in tour_selectors:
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

        # Bước 8: Kiểm tra lại driver.current_url sau khi đóng tour
        if not cleaned:
            try:
                cur_after_tour = (driver.current_url or "").strip()
                cleaned = clean_facebook_page_url(cur_after_tour)
            except Exception:
                pass

        # Bước 9: Thử lấy từ thẻ meta og:url hoặc link canonical trong DOM
        if not cleaned:
            try:
                meta_elems = driver.find_elements(By.XPATH, '//meta[@property="og:url"] | //link[@rel="canonical"]')
                for el in meta_elems:
                    href = el.get_attribute("content") or el.get_attribute("href") or ""
                    c = clean_facebook_page_url(href)
                    if c:
                        cleaned = c
                        break
            except Exception:
                pass

        # Bước 10: Nếu vẫn chưa có URL, thử lấy từ avatar link hoặc link profile trong DOM
        if not cleaned:
            try:
                page_links = driver.find_elements(By.XPATH, '//a[contains(@href, "/profile.php?id=") or contains(@href, "facebook.com/")]')
                for pl in page_links:
                    href = pl.get_attribute("href") or ""
                    c = clean_facebook_page_url(href)
                    if c:
                        cleaned = c
                        break
            except Exception:
                pass

        logger.info(f"Page finalization completed. Real Page URL: '{cleaned}'")
        return cleaned

    except Exception as e:
        logger.error(f"Page finalization failed: {e}")
        return clean_facebook_page_url(driver.current_url or "")
