"""
browser_manager.py
Quản lý Chrome với Persistent Profile — mỗi UID có thư mục User Data riêng.
Tích hợp các tùy chọn stealth để giảm nguy cơ bị Facebook phát hiện bot.
"""
import os
import time
import random
import subprocess
import logging
import threading
from pathlib import Path
from selenium import webdriver
from selenium.webdriver.chrome.service import Service
from selenium.webdriver.chrome.options import Options
from selenium.webdriver.common.by import By
from selenium.webdriver.support.ui import WebDriverWait
from selenium.webdriver.support import expected_conditions as EC
from webdriver_manager.chrome import ChromeDriverManager

logger = logging.getLogger(__name__)

BASE_DIR = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
PROFILES_DIR = os.path.join(BASE_DIR, "browser_profiles")

# ── Quản lý khóa Profile theo UID & Danh sách Driver đang hoạt động ──
_profile_locks = {}
_profile_locks_guard = threading.Lock()

def get_profile_lock(uid: str) -> threading.Lock:
    """Trả về lock đồng bộ theo UID, ngăn ngừa 2 tiến trình/thread truy cập cùng 1 profile Chrome cùng lúc."""
    with _profile_locks_guard:
        uid_str = str(uid)
        if uid_str not in _profile_locks:
            _profile_locks[uid_str] = threading.Lock()
        return _profile_locks[uid_str]

_active_drivers_lock = threading.Lock()
_active_drivers = {}  # driver -> {"uid": str(uid), "scope": scope}

def register_active_driver(driver, uid: str = "", scope: str = "creator"):
    """Đăng ký driver đang hoạt động kèm thông tin UID và scope để quản lý theo luồng."""
    with _active_drivers_lock:
        _active_drivers[driver] = {"uid": str(uid), "scope": scope}

def unregister_active_driver(driver):
    """Hủy đăng ký driver sau khi đã đóng."""
    with _active_drivers_lock:
        _active_drivers.pop(driver, None)

def close_driver_for_uid(uid: str):
    """Đóng driver đang chạy của UID nếu có để giải phóng profile lock trước khi mở mới."""
    with _active_drivers_lock:
        to_close = [
            d for d, info in _active_drivers.items()
            if (isinstance(info, dict) and info.get("uid") == str(uid)) or info == str(uid)
        ]
        for d in to_close:
            try:
                d.quit()
            except Exception as e:
                logger.warning(f"Lỗi khi đóng driver cũ cho UID {uid}: {e}")
            _active_drivers.pop(d, None)

def close_scoped_active_drivers(scope: str = "creator", force: bool = False):
    """Đóng tất cả driver thuộc scope chỉ định (ví dụ khi dừng khẩn cấp Tạo Page)."""
    with _active_drivers_lock:
        to_close = [
            (d, info) for d, info in _active_drivers.items()
            if isinstance(info, dict) and info.get("scope") == scope
        ]
        for d, _info in to_close:
            _active_drivers.pop(d, None)

    affected_uids = []
    for d, info in to_close:
        uid = info.get("uid", "") if isinstance(info, dict) else ""
        if uid:
            affected_uids.append(uid)
        if force:
            force_kill_driver(d)
        else:
            try:
                d.quit()
            except Exception as e:
                logger.warning(f"Lỗi khi force quit browser ({scope}): {e}")

    if force:
        for uid in affected_uids:
            _cleanup_profile_lockfiles(uid)

    return affected_uids

def close_all_active_drivers():
    """Đóng tất cả driver đang mở (khi shutdown toàn bộ hệ thống)."""
    with _active_drivers_lock:
        drivers = list(_active_drivers.keys())
        for d in drivers:
            try:
                d.quit()
            except Exception as e:
                logger.warning(f"Lỗi khi force quit browser: {e}")
        _active_drivers.clear()

def force_kill_driver(driver):
    """Cưỡng chế kill tiến trình ChromeDriver và toàn bộ tiến trình con Chrome."""
    killed = False
    try:
        pid = driver.service.process.pid
        if pid:
            if os.name == 'nt':
                subprocess.run(
                    ['taskkill', '/F', '/T', '/PID', str(pid)],
                    capture_output=True, timeout=5
                )
            else:
                import signal
                os.killpg(os.getpgid(pid), signal.SIGKILL)
            killed = True
            logger.info(f"Force killed ChromeDriver process tree PID={pid}")
    except Exception as e:
        logger.warning(f"Force kill by PID failed: {e}")
    if not killed:
        try:
            driver.quit()
        except Exception:
            pass


def _cleanup_profile_lockfiles(uid: str):
    """Xóa các file lock Chrome còn sót lại sau khi force kill."""
    profile_path = get_profile_path(uid)
    for lf in ["lockfile", "parent.lock", "SingletonLock", "SingletonCookie", "SingletonSocket"]:
        p = os.path.join(profile_path, lf)
        if os.path.exists(p):
            try:
                os.remove(p)
            except Exception:
                pass


def get_profile_path(uid: str) -> str:
    """Trả về đường dẫn profile Chrome cho UID."""
    path = os.path.join(PROFILES_DIR, str(uid))
    os.makedirs(path, exist_ok=True)
    return path


def parse_proxy(proxy_str: str):
    """
    Parse chuỗi proxy linh hoạt hỗ trợ các định dạng:
    - 123.45.67.89:8080
    - http://123.45.67.89:8080
    - socks5://123.45.67.89:1080
    - 123.45.67.89:8080:username:password
    - http://username:password@123.45.67.89:8080
    Returns: dict có keys: host, port, user, pass, scheme
    """
    if not proxy_str:
        return None

    proxy_str = proxy_str.strip()

    # Form 1: http://user:pass@host:port
    if "@" in proxy_str:
        scheme = "http"
        if "://" in proxy_str:
            scheme, rest = proxy_str.split("://", 1)
        else:
            rest = proxy_str
        auth_part, host_part = rest.split("@", 1)
        user, pass_ = auth_part.split(":", 1)
        host, port = host_part.split(":", 1)
        return {"host": host, "port": int(port), "user": user, "pass": pass_, "scheme": scheme}

    # Form 2: host:port:user:pass hoặc http:host:port:user:pass
    parts = proxy_str.replace("://", ":").split(":")
    if len(parts) == 4:
        return {"host": parts[0], "port": int(parts[1]), "user": parts[2], "pass": parts[3], "scheme": "http"}
    elif len(parts) == 5 and parts[0] in ("http", "https", "socks5"):
        return {"host": parts[1], "port": int(parts[2]), "user": parts[3], "pass": parts[4], "scheme": parts[0]}

    # Form 3: host:port hoặc scheme://host:port
    scheme = "http"
    clean_proxy = proxy_str
    if "://" in proxy_str:
        scheme, clean_proxy = proxy_str.split("://", 1)

    if ":" in clean_proxy:
        host, port = clean_proxy.split(":", 1)
        return {"host": host, "port": int(port), "user": None, "pass": None, "scheme": scheme}

    return None


def _setup_proxy_auth_extension(profile_path: str, host: str, port: int, user: str, pass_: str) -> str:
    """Tạo extension zip tạm thời để nạp username/password proxy cho Chrome."""
    import zipfile
    ext_dir = os.path.join(profile_path, "proxy_ext")
    os.makedirs(ext_dir, exist_ok=True)
    zip_path = os.path.join(ext_dir, "proxy_auth.zip")

    manifest_json = """{
        "version": "1.0.0",
        "manifest_version": 2,
        "name": "Chrome Proxy Auth",
        "permissions": [
            "proxy",
            "tabs",
            "unlimitedStorage",
            "storage",
            "<all_urls>",
            "webRequest",
            "webRequestBlocking"
        ],
        "background": {
            "scripts": ["background.js"]
        },
        "minimum_chrome_version":"22.0.0"
    }"""

    background_js = f"""var config = {{
        mode: "fixed_servers",
        rules: {{
            singleProxy: {{
                scheme: "http",
                host: "{host}",
                port: parseInt({port})
            }},
            bypassList: ["localhost"]
        }}
    }};
    chrome.proxy.settings.set({{value: config, scope: "regular"}}, function() {{}});
    function callbackFn(details) {{
        return {{
            authCredentials: {{
                username: "{user}",
                password: "{pass_}"
            }}
        }};
    }}
    chrome.webRequest.onAuthRequired.addListener(
        callbackFn,
        {{urls: ["<all_urls>"]}},
        ['blocking']
    );"""

    with zipfile.ZipFile(zip_path, 'w') as zp:
        zp.writestr("manifest.json", manifest_json)
        zp.writestr("background.js", background_js)

    return zip_path


def create_driver(
    uid: str,
    headless: bool = False,
    detach: bool = False,
    proxy: str = None,
    scope: str = "creator"
) -> webdriver.Chrome:
    """
    Tạo Chrome WebDriver với persistent profile, cấu hình stealth và hỗ trợ Proxy.
    Args:
        uid: UID Facebook, dùng làm tên thư mục profile.
        headless: Nếu True, chạy Chrome ẩn (không hiển thị).
        detach: Nếu True, giữ cửa sổ Chrome mở trên màn hình sau khi Python kết thúc.
        proxy: Chuỗi Proxy (ví dụ: 1.2.3.4:8080 hoặc 1.2.3.4:8080:user:pass).
        scope: Mục đích ("creator" | "live" | "login").
    Returns:
        Selenium WebDriver instance.
    """
    profile_path = get_profile_path(uid)
    options = Options()

    # ─── Persistent Profile ───
    options.add_argument(f"--user-data-dir={profile_path}")
    options.add_argument("--profile-directory=Default")

    if detach:
        options.add_experimental_option("detach", True)

    # ─── Stealth & Anti-Detection ───
    options.add_argument("--disable-blink-features=AutomationControlled")
    options.add_experimental_option("excludeSwitches", ["enable-automation"])
    options.add_experimental_option("useAutomationExtension", False)
    options.add_argument("--no-sandbox")
    options.add_argument("--disable-dev-shm-usage")
    options.add_argument("--disable-infobars")
    options.add_argument("--disable-background-mode")
    options.add_argument("--no-first-run")
    options.add_argument("--no-default-browser-check")
    options.add_argument("--disable-sync")
    options.add_argument("--lang=vi-VN")
    options.add_argument("--window-size=1280,900")

    # ─── Cấu hình Proxy (nếu có) ───
    has_auth_proxy = False
    if proxy and proxy.strip():
        proxy_info = parse_proxy(proxy)
        if proxy_info:
            if proxy_info["user"] and proxy_info["pass"]:
                has_auth_proxy = True
                ext_path = _setup_proxy_auth_extension(
                    profile_path,
                    proxy_info["host"],
                    proxy_info["port"],
                    proxy_info["user"],
                    proxy_info["pass"]
                )
                options.add_extension(ext_path)
                logger.info(f"[{uid}] Loaded Authenticated Proxy extension ({proxy_info['host']}:{proxy_info['port']})")
            else:
                proxy_server = f"{proxy_info['scheme']}://{proxy_info['host']}:{proxy_info['port']}"
                options.add_argument(f"--proxy-server={proxy_server}")
                logger.info(f"[{uid}] Applied Chrome Proxy flag: {proxy_server}")

    if not has_auth_proxy:
        options.add_argument("--disable-extensions")

    # User-Agent thật (Firefox-like để giảm fingerprint)
    options.add_argument(
        "--user-agent=Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
        "AppleWebKit/537.36 (KHTML, like Gecko) "
        "Chrome/127.0.0.0 Safari/537.36"
    )

    if headless:
        options.add_argument("--headless=new")
        options.add_argument("--window-size=1920,1080")

    # Đóng driver cũ của UID này nếu còn mở để tránh xung đột SingletonLock
    close_driver_for_uid(uid)

    # Dọn dẹp lockfile cũ nếu có để tránh xung đột phiên Chrome
    lock_files = ["lockfile", "parent.lock", "SingletonLock", "SingletonCookie", "SingletonSocket"]
    for lf in lock_files:
        p = os.path.join(profile_path, lf)
        if os.path.exists(p):
            try:
                os.remove(p)
            except Exception:
                pass

    try:
        service = Service(ChromeDriverManager().install())
        driver = webdriver.Chrome(service=service, options=options)
    except Exception as e:
        logger.warning(f"[{uid}] ChromeDriverManager failed ({e}), falling back to built-in Selenium Manager...")
        service = Service()
        driver = webdriver.Chrome(service=service, options=options)

    # Đăng ký driver kèm UID và scope
    register_active_driver(driver, uid=uid, scope=scope)

    # Xóa webdriver flag trong navigator object
    driver.execute_cdp_cmd(
        "Page.addScriptToEvaluateOnNewDocument",
        {
            "source": """
                Object.defineProperty(navigator, 'webdriver', {
                    get: () => undefined
                });
                Object.defineProperty(navigator, 'plugins', {
                    get: () => [1, 2, 3, 4, 5]
                });
                Object.defineProperty(navigator, 'languages', {
                    get: () => ['vi-VN', 'vi', 'en-US', 'en']
                });
            """
        }
    )

    driver.implicitly_wait(0)  # Tắt implicit wait, dùng explicit wait
    logger.info(f"Chrome driver created for UID={uid}, scope={scope}, profile={profile_path}")
    return driver


def human_type(element, text: str, min_delay: float = 0.03, max_delay: float = 0.09):
    """
    Gõ phím từng ký tự với độ trễ ngẫu nhiên mô phỏng người dùng thật.
    """
    for char in text:
        element.send_keys(char)
        time.sleep(random.uniform(min_delay, max_delay))


def human_sleep(min_s: float = 2.0, max_s: float = 4.5):
    """Dừng ngẫu nhiên trong khoảng [min_s, max_s] giây."""
    time.sleep(random.uniform(min_s, max_s))


def wait_and_find(driver: webdriver.Chrome, locators: list, timeout: int = 15):
    """
    Thử tất cả các locator trong danh sách cho đến khi tìm thấy phần tử trong khoảng timeout.
    """
    from selenium.common.exceptions import TimeoutException

    start_time = time.time()
    while time.time() - start_time < timeout:
        for i, locator in enumerate(locators):
            try:
                elements = driver.find_elements(By.XPATH, locator)
                for el in elements:
                    if el.is_displayed():
                        logger.debug(f"Found element with locator #{i}: {locator[:60]}")
                        return el
            except Exception:
                pass
        time.sleep(0.4)

    raise TimeoutException(f"None of {len(locators)} locators matched after {timeout}s")


def load_cookies(driver: webdriver.Chrome, cookie_string: str):
    """
    Nạp cookie string vào browser sau khi đã truy cập domain facebook.com.
    Cookie string định dạng: name=value; name2=value2
    """
    driver.get("https://www.facebook.com")
    time.sleep(1)

    # Chỉ xóa cookie cũ nếu trong browser chưa có phiên đăng nhập c_user hợp lệ
    try:
        current_cuser = driver.get_cookie("c_user")
        if not (current_cuser and current_cuser.get("value")):
            driver.delete_all_cookies()
        else:
            logger.info("Phiên c_user đang hoạt động, giữ nguyên cookie và nạp bổ sung.")
    except Exception:
        pass

    # Parse và thêm từng cookie
    for cookie_part in cookie_string.split(";"):
        cookie_part = cookie_part.strip()
        if "=" in cookie_part:
            name, _, value = cookie_part.partition("=")
            try:
                driver.add_cookie({
                    "name": name.strip(),
                    "value": value.strip(),
                    "domain": ".facebook.com",
                    "path": "/",
                })
            except Exception as e:
                logger.warning(f"Failed to add cookie '{name}': {e}")

    # Ép ngôn ngữ Facebook sang Tiếng Việt (locale=vi_VN)
    try:
        driver.add_cookie({
            "name": "locale",
            "value": "vi_VN",
            "domain": ".facebook.com",
            "path": "/",
        })
    except Exception:
        pass

    logger.info(f"Loaded {len(cookie_string.split(';'))} cookies")
