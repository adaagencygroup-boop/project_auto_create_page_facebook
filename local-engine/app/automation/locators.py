"""
locators.py
Từ điển tập trung tất cả XPath selectors cho automation Facebook.
Hỗ trợ song ngữ hoàn hảo (Việt - Anh) kết hợp ID tĩnh Facebook HTML.
"""

# ─────────────── UC-03: LOGIN FLOW ───────────────

LOGIN = {
    "email_input": [
        '//input[@id="email"]',
        '//input[@name="email"]',
        '//input[@data-testid="royal_email"]',
        '//input[@type="text" and @name="email"]',
        '//input[contains(@aria-label, "Email") or contains(@aria-label, "email") or contains(@aria-label, "phôn") or contains(@aria-label, "Phone") or contains(@aria-label, "phone") or contains(@aria-label, "Số điện thoại")]',
        '//input[@type="text"]',
    ],
    # Màn chọn tài khoản đã lưu → nút mở form login thường
    "use_another_profile": [
        '//div[@role="button" or @role="link" or self::a or self::button][.//*[normalize-space(text())="Dùng trang cá nhân khác" or normalize-space(text())="Use another profile" or normalize-space(text())="Use another account" or normalize-space(text())="Đăng nhập bằng tài khoản khác"]]',
        '//*[normalize-space(text())="Dùng trang cá nhân khác" or normalize-space(text())="Use another profile" or normalize-space(text())="Use another account" or normalize-space(text())="Đăng nhập bằng tài khoản khác"]',
    ],
    "password_input": [
        '//input[@id="pass"]',
        '//input[@name="pass"]',
        '//input[@data-testid="royal_pass"]',
        '//input[@type="password" and @name="pass"]',
        '//input[@type="password"]',
    ],
    "login_button": [
        '//div[@aria-label="Log in" or @aria-label="Log In" or @aria-label="Đăng nhập" or @aria-label="Đăng Nhập" or @aria-label="log in" or @aria-label="đăng nhập" and @role="button"]',
        '//button[@name="login"]',
        '//button[@type="submit"]',
        '//button[contains(@id, "u_0_")]',
        '//button[contains(@id, "loginbutton")]',
        '//div[@role="button"]//span[text()="Log in" or text()="Log In" or text()="Đăng nhập" or text()="Đăng Nhập" or text()="log in" or text()="đăng nhập"]',
        '//input[@value="Log in" or @value="Log In" or @value="Đăng nhập" or @value="Đăng Nhập"]',
        '//button[contains(text(), "Log In") or contains(text(), "Log in") or contains(text(), "Đăng nhập") or contains(text(), "Đăng Nhập")]',
    ],
    "two_fa_input": [
        '//input[@type="text" and (../label[normalize-space(text())="Code" or normalize-space(text())="Mã"] or following-sibling::label[normalize-space(text())="Code" or normalize-space(text())="Mã"])]',
        '//label[normalize-space(text())="Code" or normalize-space(text())="Mã" or text()="Mã xác thực" or text()="Authentication code" or text()="Login code"]/parent::div//input[@type="text"]',
        '//label[text()="Code" or text()="Mã" or text()="Mã xác thực" or text()="Authentication code" or text()="Login code"]/ancestor::div[contains(@class,"x78zum5")]//input[@type="text"]',
        '//label[contains(text(),"Code") or contains(text(),"Mã") or contains(text(),"code") or contains(text(),"mã")]/..//input[@type="text"]',
        '//form//input[@type="text" and not(@aria-hidden="true")]',
        '//input[@id="approvals_code"]',
        '//input[@name="approvals_code"]',
        '//input[@autocomplete="one-time-code"]',
        '//input[@type="text" and (contains(@placeholder, "code") or contains(@placeholder, "mã") or contains(@placeholder, "Code") or contains(@placeholder, "Mã"))]',
    ],
    "two_fa_submit": [
        '//div[contains(@class, "xod5an3")]//div[@role="button"][.//span[normalize-space(text())="Continue" or normalize-space(text())="Tiếp tục" or normalize-space(text())="continue" or normalize-space(text())="tiếp tục"]]',
        '//div[@role="button"][.//span[normalize-space(text())="Continue" or normalize-space(text())="Tiếp tục" or normalize-space(text())="continue" or normalize-space(text())="tiếp tục"]]',
        '//span[normalize-space(text())="Continue" or normalize-space(text())="Tiếp tục" or normalize-space(text())="continue" or normalize-space(text())="tiếp tục"]/ancestor::div[@role="button"][1]',
        '//form/following-sibling::div//div[@role="button"][.//span[normalize-space(text())="Continue" or normalize-space(text())="Tiếp tục"]]',
        '//button[@id="checkpointSubmitButton"]',
        '//button[normalize-space(text())="Continue" or normalize-space(text())="Tiếp tục" or normalize-space(text())="continue" or normalize-space(text())="tiếp tục"]',
        '//div[@role="button" and (@aria-label="Continue" or @aria-label="Tiếp tục" or @aria-label="continue" or @aria-label="tiếp tục")]',
    ],
    "try_another_way_button": [
        '//span[text()="Try another way" or text()="Thử phương thức khác" or text()="Thử cách khác"]/ancestor::div[contains(@class, "x1ja2u2z") or @role="none" or @role="button"][1]',
        '//span[contains(text(), "Try another way") or contains(text(), "Thử phương thức khác") or contains(text(), "Thử cách khác")]',
        '//div[contains(text(), "Try another way") or contains(text(), "Thử phương thức khác")]',
    ],
    "auth_app_option": [
        '//div[contains(text(), "Authentication app") or contains(text(), "Ứng dụng xác thực")]/ancestor::div[contains(@class, "html-div") or contains(@class, "x9f619")][1]',
        '//span[contains(text(), "Authentication app") or contains(text(), "Ứng dụng xác thực")]',
        '//div[contains(text(), "Authentication app") or contains(text(), "Ứng dụng xác thực")]',
        '//input[@type="radio" and @value="1"]',
    ],
    "continue_button": [
        '//span[text()="Continue" or text()="Tiếp tục" or text()="continue" or text()="tiếp tục"]/ancestor::div[contains(@class, "x1ja2u2z") or @role="none" or @role="button"][1]',
        '//span[contains(text(), "Continue") or contains(text(), "Tiếp tục")]',
        '//div[@aria-label="Continue" or @aria-label="Tiếp tục" and @role="button"]',
    ],
    "dismiss_button": [
        '//div[contains(@class, "x1ja2u2z") and contains(@class, "x78zum5")]//span[text()="Dismiss" or text()="Bỏ qua" or text()="Lúc khác" or text()="Not Now" or text()="Not now"]',
        '//span[contains(@class, "x1lliihq") and contains(@class, "x6ikm8r") and (text()="Dismiss" or text()="Bỏ qua" or text()="dismiss" or text()="bỏ qua")]/ancestor::div[contains(@class, "x1ja2u2z")][1]',
        '//span[text()="Dismiss" or text()="Bỏ qua" or text()="dismiss" or text()="bỏ qua" or text()="Lúc khác" or text()="Not Now" or text()="Not now"]/ancestor::div[contains(@class, "x1ja2u2z") or @role="none" or @role="button"][1]',
        '//span[contains(@class, "x1lliihq") and (text()="Dismiss" or text()="Bỏ qua" or text()="dismiss" or text()="bỏ qua")]',
        '//div[contains(@class, "x1ja2u2z")]//span[text()="Dismiss" or text()="Bỏ qua" or text()="dismiss" or text()="bỏ qua"]',
        '//span[text()="Dismiss" or text()="Bỏ qua" or text()="dismiss" or text()="bỏ qua"]',
        '//div[@aria-label="Dismiss" or @aria-label="Bỏ qua" or @aria-label="Close" or @aria-label="Đóng"]',
    ],
    "trust_device_button": [
        '//span[text()="Trust this device" or text()="Tin cậy thiết bị này" or text()="Lưu trình duyệt"]/ancestor::div[@role="button"][1]',
        '//div[@role="button"]//span[text()="Trust this device" or text()="Tin cậy thiết bị này" or text()="Lưu trình duyệt"]',
        '//div[@role="button" and (contains(., "Trust this device") or contains(., "Tin cậy thiết bị") or contains(., "Lưu trình duyệt"))]',
        '//span[contains(text(), "Trust this device") or contains(text(), "Tin cậy thiết bị")]/ancestor::div[@role="button"][1]',
        '//span[contains(text(), "Trust this device") or contains(text(), "Tin cậy thiết bị")]',
    ],
    "profile_name_span": [
        '//span[contains(@class, "x1lliihq") and contains(@class, "x6ikm8r") and contains(@class, "x10wlt62") and contains(@class, "x1n2onr6") and contains(@style, "line-clamp")]',
        '//span[contains(@class, "x1lliihq") and contains(@class, "x6ikm8r") and contains(@class, "x10wlt62") and contains(@class, "x1n2onr6")]',
        '//span[contains(@class, "x1lliihq") and contains(@class, "x10wlt62") and contains(@style, "-webkit-line-clamp")]',
        '//span[@style="-webkit-box-orient:vertical;-webkit-line-clamp:2;display:-webkit-box"]',
        '//span[contains(@style, "line-clamp:2") or contains(@style, "line-clamp: 2")]',
        '//div[@role="navigation"]//span[contains(@class, "x1lliihq") and contains(@class, "x10wlt62") and contains(@class, "x1n2onr6")]',
        '//div[@aria-label="Your profile" or @aria-label="Trang cá nhân của bạn" or @aria-label="Account" or @aria-label="Tài khoản"]//span[contains(@class, "x1lliihq")]',
        '//h1[contains(@class, "x1heor9g")]',
        '//h1',
        '//*[@role="main"]//h1',
    ],
    "profile_name_h1": [
        '//h1[contains(@class, "x1heor9g")]',
        '//h1',
        '//*[@role="main"]//h1',
        '//span[contains(@class, "x1lliihq")]',
        '//span[contains(@class, "x6ikm8r")]',
        '//span[contains(@class, "x10wlt62")]',
        '//span[contains(@class, "x1n2onr6")]',
    ],
}

# ─────────────── UC-05: PAGE CREATION FLOW ───────────────

_NOT_BANNER = (
    'not(ancestor::*[@role="banner"]) '
    'and not(contains(@aria-label, "Tìm kiếm trên Facebook")) '
    'and not(contains(@aria-label, "Search Facebook")) '
    'and not(contains(@placeholder, "Tìm kiếm trên Facebook")) '
    'and not(contains(@placeholder, "Search Facebook"))'
)

PAGE_CREATION = {
    # 1. Tên trang (Ngữ nghĩa song ngữ VI/EN trước, chặn tuyệt đối banner search)
    "page_name_input": [
        f'//input[{_NOT_BANNER} and (contains(@aria-label, "Tên trang") or contains(@aria-label, "Tên Trang") or contains(@aria-label, "tên trang") or contains(@aria-label, "tên Trang") or contains(@aria-label, "Page name") or contains(@aria-label, "Page Name") or contains(@aria-label, "page name"))]',
        f'//span[contains(text(),"Tên trang") or contains(text(),"Tên Trang") or contains(text(),"tên trang") or contains(text(),"tên Trang") or contains(text(),"Page name") or contains(text(),"Page Name")]/ancestor::label[1]//input[{_NOT_BANNER}]',
        f'//span[contains(text(),"Tên trang") or contains(text(),"Tên Trang") or contains(text(),"tên trang") or contains(text(),"Page name") or contains(text(),"Page Name")]/following::input[{_NOT_BANNER}][1]',
        f'//input[@id="_r_5a_" and {_NOT_BANNER}]',
        f'(//div[@role="main"]//input[{_NOT_BANNER} and (@type="text" or not(@type))])[1]',
        f'(//input[{_NOT_BANNER} and (@type="text" or not(@type))])[1]',
    ],
    # 2. Hạng mục (Hỗ trợ chữ thường "hạng mục" / "Search categories", chặn tuyệt đối banner)
    "category_input": [
        f'//input[{_NOT_BANNER} and (contains(@aria-label, "hạng mục") or contains(@aria-label, "Hạng mục") or contains(@aria-label, "Category") or contains(@aria-label, "category") or contains(@aria-label, "Categories") or contains(@aria-label, "categories"))]',
        f'//input[{_NOT_BANNER} and (contains(@placeholder, "hạng mục") or contains(@placeholder, "Hạng mục") or contains(@placeholder, "Category") or contains(@placeholder, "category") or contains(@placeholder, "Categories") or contains(@placeholder, "categories"))]',
        f'//span[contains(text(),"hạng mục") or contains(text(),"Hạng mục") or contains(text(),"Category") or contains(text(),"category") or contains(text(),"Categories") or contains(text(),"categories")]/ancestor::label[1]//input[{_NOT_BANNER}]',
        f'//span[contains(text(),"Tìm kiếm hạng mục") or contains(text(),"Chọn hạng mục") or contains(text(),"Search categories") or contains(text(),"Choose a category")]/following::input[{_NOT_BANNER}][1]',
        f'//input[@id="_r_5h_" and {_NOT_BANNER}]',
        f'(//div[@role="main"]//input[{_NOT_BANNER} and (@type="search" or @role="combobox")])[1]',
        f'(//input[{_NOT_BANNER} and @role="combobox" and @type="search"])[1]',
    ],
    "category_first_suggestion": [
        '//div[@role="listbox" and not(ancestor::*[@role="banner"])]//div[@role="option"][1]',
        '//ul[@role="listbox" and not(ancestor::*[@role="banner"])]//li[1]',
        '//div[contains(@id,"typeahead") and not(ancestor::*[@role="banner"])]//div[@role="option"][1]',
        '//div[@role="option" and not(ancestor::*[@role="banner"])][1]',
    ],
    "popular_category_chips": [
        '//div[@role="button" and not(ancestor::*[@role="banner"]) and (contains(., "Sản phẩm/Dịch vụ") or contains(., "Product/service"))]',
        '//div[@role="button" and not(ancestor::*[@role="banner"]) and (contains(., "Mua sắm & bán lẻ") or contains(., "Shopping & retail"))]',
        '//div[@role="button" and not(ancestor::*[@role="banner"]) and (contains(., "Blog cá nhân") or contains(., "Personal blog"))]',
        '//*[contains(text(), "Hạng mục phổ biến") or contains(text(), "Popular categories")]/following::div[@role="button" and not(ancestor::*[@role="banner"])][1]',
    ],
    # 3. Tiểu sử (Bắt theo ID gốc HTML + Text song ngữ VI/EN)
    "bio_textarea": [
        f'//textarea[{_NOT_BANNER} and (contains(@aria-label, "Tiểu sử") or contains(@aria-label, "tiểu sử") or contains(@aria-label, "Bio") or contains(@aria-label, "bio"))]',
        f'//span[contains(text(),"Tiểu sử") or contains(text(),"tiểu sử") or contains(text(),"Bio") or contains(text(),"bio")]/ancestor::label[1]//textarea[{_NOT_BANNER}]',
        f'//textarea[{_NOT_BANNER} and (contains(@placeholder, "Tiểu sử") or contains(@placeholder, "Bio") or contains(@placeholder, "bio"))]',
        f'//textarea[@id="_r_5l_" and {_NOT_BANNER}]',
        f'//textarea[{_NOT_BANNER}]',
    ],
    # 4. Nút Tạo Trang / Create Page (Song ngữ VI/EN)
    "create_page_button": [
        '//div[@role="button" and (@aria-label="Create a Page" or @aria-label="Create a page" or @aria-label="Create Page" or @aria-label="Create page" or @aria-label="Tạo Trang" or @aria-label="Tạo trang" or @aria-label="Tạo một Trang")]',
        '//button[@type="submit" or @type="button"][contains(normalize-space(.), "Create a Page") or contains(normalize-space(.), "Create Page") or contains(normalize-space(.), "Create page") or contains(normalize-space(.), "Tạo Trang") or contains(normalize-space(.), "Tạo trang") or contains(normalize-space(.), "Tạo một Trang")]',
        '//span[normalize-space()="Create a Page" or normalize-space()="Create a page" or normalize-space()="Create Page" or normalize-space()="Create page" or normalize-space()="Tạo Trang" or normalize-space()="Tạo trang" or normalize-space()="Tạo một Trang"]/ancestor::*[@role="button" or self::button][1]',
        '//div[@role="button" and (contains(.,"Create a Page") or contains(.,"Create Page") or contains(.,"Create page") or contains(.,"Tạo Trang") or contains(.,"Tạo trang") or contains(.,"Tạo một Trang"))]',
        '//*[@role="button" and contains(@aria-label, "Create") and contains(@aria-label, "Page")]',
        '//*[@role="button" and contains(@aria-label, "Tạo") and contains(translate(@aria-label,"TRANG","trang"), "trang")]',
    ],
    # Dấu hiệu nhận diện đã sang Bước 1/5 (Hoàn tất quá trình thiết lập Trang)
    "step2_markers": [
        '//*[not(ancestor::*[@role="banner"]) and (contains(text(), "Hoàn tất quá trình thiết lập Trang") or contains(text(), "Finish setting up your Page") or contains(text(), "Thông tin liên hệ") or contains(text(), "Bước 1/5") or contains(text(), "Step 1 of 5"))]',
    ],
    # 5. Mã quốc gia (Song ngữ VI/EN)
    "country_code_selector": [
        '//div[@role="button" and not(ancestor::*[@role="banner"]) and (starts-with(@aria-label, "Country code") or starts-with(@aria-label, "Mã quốc gia"))]',
        '//div[not(ancestor::*[@role="banner"]) and (contains(@aria-label, "Mã quốc gia") or contains(@aria-label, "Country code") or contains(@aria-label, "Country Code"))]',
        '//div[@role="combobox" and not(ancestor::*[@role="banner"]) and (contains(@aria-label, "quốc gia") or contains(@aria-label, "country") or contains(@aria-label, "Country"))]',
        '//div[(@role="button" or @role="combobox") and not(ancestor::*[@role="banner"]) and (contains(normalize-space(.), "+1") or contains(normalize-space(.), "+84")) and string-length(normalize-space(.)) <= 12]',
    ],
    "country_vietnam_option": [
        '//div[@role="option" or @role="menuitem" or @role="menuitemradio"][contains(., "Việt Nam") or contains(., "Vietnam")][contains(., "+84") or contains(., "84")]',
        '//div[@role="option" or @role="button" or @role="menuitem"][contains(., "Việt Nam") or contains(., "Vietnam") or contains(., "+84")]',
        '//span[contains(text(), "Việt Nam") or contains(text(), "Vietnam")][contains(., "+84") or contains(../., "+84")]',
    ],
    # 6. SĐT (Ngữ nghĩa trước, chặn banner)
    "phone_input": [
        f'//input[@type="tel" and {_NOT_BANNER}]',
        f'//input[{_NOT_BANNER} and (contains(@aria-label, "Số điện thoại") or contains(@aria-label, "Phone number") or contains(@aria-label, "Phone Number") or contains(@aria-label, "Phone") or contains(@aria-label, "phone"))]',
        f'//input[{_NOT_BANNER} and (contains(@placeholder, "Số điện thoại") or contains(@placeholder, "Phone"))]',
        f'//span[contains(text(),"Số điện thoại") or contains(text(),"Phone") or contains(text(),"phone")]/following::input[{_NOT_BANNER}][1]',
        f'//input[@id="_r_6a_" and {_NOT_BANNER}]',
    ],
    # 7. Email (Ngữ nghĩa trước, chặn banner)
    "email_input": [
        f'//input[@type="email" and {_NOT_BANNER}]',
        f'//input[{_NOT_BANNER} and (contains(@aria-label, "Email") or contains(@aria-label, "email") or contains(@aria-label, "Email address") or contains(@aria-label, "Địa chỉ email"))]',
        f'//input[{_NOT_BANNER} and (contains(@placeholder, "Email") or contains(@placeholder, "email"))]',
        f'//span[contains(text(),"Email") or contains(text(),"email")]/following::input[{_NOT_BANNER}][1]',
        f'//input[@id="_r_5l_" and @type="text" and {_NOT_BANNER}]',
    ],
    # 8. Địa chỉ (Ngữ nghĩa trước, chặn banner)
    "street_input": [
        f'//input[{_NOT_BANNER} and (contains(@aria-label, "Đường") or contains(@aria-label, "Street") or contains(@aria-label, "Địa chỉ") or contains(@aria-label, "Address"))]',
        f'//input[{_NOT_BANNER} and (contains(@placeholder, "Đường") or contains(@placeholder, "Street") or contains(@placeholder, "Địa chỉ") or contains(@placeholder, "Address"))]',
        f'//input[@id="_r_5p_" and {_NOT_BANNER}]',
    ],
    "city_input": [
        f'//input[{_NOT_BANNER} and (contains(@aria-label, "Thành phố") or contains(@aria-label, "City") or contains(@aria-label, "Tỉnh"))]',
    ],
    "zip_input": [
        f'//input[{_NOT_BANNER} and (contains(@aria-label, "Mã bưu chính") or contains(@aria-label, "ZIP") or contains(@aria-label, "Zip"))]',
    ],
    # 9. Giờ làm việc "Luôn mở cửa" (Song ngữ VI/EN)
    "always_open_radio": [
        '//input[@type="radio" and (contains(@value, "always_open") or contains(@aria-label, "Luôn mở cửa") or contains(@aria-label, "Always open"))]',
        '//span[contains(text(), "Luôn mở cửa") or contains(text(), "Always open")]/ancestor::label//input[@type="radio"]',
        '//span[contains(text(), "Luôn mở cửa") or contains(text(), "Always open")]',
    ],
    # 10. Nút Tiếp (Song ngữ VI/EN)
    "next_button": [
        '//div[@role="button" and (@aria-label="Next" or @aria-label="next" or @aria-label="Tiếp" or @aria-label="tiếp")]',
        '//span[normalize-space()="Next" or normalize-space()="next" or normalize-space()="Tiếp" or normalize-space()="tiếp"]/ancestor::*[@role="button" or self::button][1]',
        '//button[normalize-space()="Next" or normalize-space()="Tiếp" or contains(., "Next") or contains(., "Tiếp")]',
        '//div[@role="button" and (normalize-space(.)="Next" or normalize-space(.)="Tiếp" or contains(., "Next") or contains(., "Tiếp"))]',
    ],
    # 11-12. Upload Avatar & Cover
    "avatar_file_input": [
        '(//input[@type="file" and contains(@accept, "image")])[1]',
        '(//input[@type="file"])[1]',
    ],
    "cover_file_input": [
        '(//input[@type="file" and contains(@accept, "image")])[2]',
        '(//input[@type="file"])[2]',
    ],
    # 13. Nút Bỏ qua (Song ngữ VI/EN)
    "skip_whatsapp_button": [
        '//span[text()="Bỏ qua" or text()="bỏ qua" or text()="Skip" or text()="skip"]/ancestor::div[@role="button"]',
        '//div[@aria-label="Bỏ qua" or @aria-label="bỏ qua" or @aria-label="Skip" or @aria-label="skip"]',
    ],
    # 14. Nút Xong (Song ngữ VI/EN)
    "done_button": [
        '//span[text()="Xong" or text()="xong" or text()="Done" or text()="done" or text()="Hoàn tất" or text()="Hoàn Tất"]/ancestor::div[@role="button"]',
        '//div[@aria-label="Xong" or @aria-label="xong" or @aria-label="Done" or @aria-label="done" or @aria-label="Hoàn tất"]',
    ],
    # Đăng bài viết (Bilingual VI/EN - Tùy chỉnh chuẩn HTML Facebook)
    "post_box": [
        f'//div[@role="button" and {_NOT_BANNER} and .//span[contains(text(), "Bạn đang nghĩ gì") or contains(text(), "What\'s on your mind") or contains(text(), "Hãy viết gì đó") or contains(text(), "Write something") or contains(text(), "Tạo bài viết công khai") or contains(text(), "Create a public post")]]',
        f'//div[@role="button" and {_NOT_BANNER} and (contains(@aria-label, "Bạn đang nghĩ gì") or contains(@aria-label, "What\'s on your mind") or contains(@aria-label, "Tạo bài viết") or contains(@aria-label, "Create post") or contains(@aria-label, "Create a public post") or contains(@aria-label, "Tạo bài viết công khai"))]',
        f'//span[contains(text(), "Bạn đang nghĩ gì") or contains(text(), "What\'s on your mind") or contains(text(), "Hãy viết gì đó") or contains(text(), "Write something") or contains(text(), "Tạo bài viết công khai") or contains(text(), "Create a public post") or contains(text(), "Bắt đầu viết") or contains(text(), "Chia sẻ bài viết")]/ancestor::div[@role="button" and {_NOT_BANNER}][1]',
        f'//div[@role="button" and {_NOT_BANNER} and (contains(., "Bạn đang nghĩ gì") or contains(., "What\'s on your mind") or contains(., "Tạo bài viết") or contains(., "Create post") or contains(., "Hãy viết gì đó") or contains(., "Write something"))]',
    ],
    "post_text_area": [
        '//div[@role="dialog"]//div[@role="textbox" and @contenteditable="true"]',
        '//div[@role="textbox" and @contenteditable="true" and (contains(@aria-placeholder, "Bạn đang nghĩ gì") or contains(@aria-placeholder, "What\'s on your mind") or @data-lexical-editor="true")]',
        '//div[@role="textbox" and @contenteditable="true"]',
    ],
    "post_image_button": [
        '//div[@role="dialog"]//div[@role="button" and (contains(@aria-label, "Ảnh/video") or contains(@aria-label, "Photo/video") or contains(@aria-label, "Photo/Video") or contains(., "Ảnh/video") or contains(., "Photo/video"))]',
        '//div[@role="dialog"]//span[contains(text(), "Ảnh/video") or contains(text(), "Photo/video")]/ancestor::div[@role="button"]',
        '//div[@role="button" and (contains(@aria-label, "Ảnh/video") or contains(@aria-label, "Photo/video") or contains(., "Ảnh/video") or contains(., "Photo/video"))]',
        '//span[contains(text(), "Ảnh/video") or contains(text(), "Photo/video")]/ancestor::div[@role="button"]',
    ],
    "post_file_input": [
        '//div[@role="dialog"]//input[@type="file" and contains(@accept, "image")]',
        '//div[@role="dialog"]//input[@type="file"]',
        '(//input[@type="file" and contains(@accept, "image")])[1]',
    ],
    "post_next_button": [
        '//div[@role="dialog"]//div[@role="button" and (@aria-label="Tiếp" or @aria-label="Next" or contains(., "Tiếp") or contains(., "Next"))]',
        '//div[@role="dialog"]//span[text()="Tiếp" or text()="Next"]/ancestor::div[@role="button"]',
        '//div[@role="button" and (@aria-label="Tiếp" or @aria-label="Next")]',
    ],
    "post_submit_button": [
        # Modal Post settings (UI page mới sau Next)
        '//div[@role="dialog"][.//span[contains(., "Post settings") or contains(., "Cài đặt bài viết")]]'
        '//div[@role="button"][.//span[normalize-space()="Post" or normalize-space()="Đăng"]]',
        '//div[@role="dialog"][.//span[contains(., "Post settings") or contains(., "Cài đặt bài viết")]]'
        '//*[@role="button" and (@aria-label="Post" or @aria-label="Đăng")]',
        '//div[@role="dialog"]//span[normalize-space()="Post" or normalize-space()="Đăng"]'
        '/ancestor::*[@role="button"][1]',
        '//div[contains(@class, "x1i10hfl") and @role="button" and @tabindex="0" and (@aria-label="Post" or @aria-label="Đăng")]',
        '//div[@role="button" and @tabindex="0" and (@aria-label="Post" or @aria-label="Đăng")]',
        '//div[@role="button" and (@aria-label="Post" or @aria-label="Đăng")]',
        '//div[@role="dialog"]//div[@role="button" and (@aria-label="Post" or @aria-label="Đăng")]',
        '//div[contains(@class, "x1ja2u2z")]//span[text()="Post" or text()="Đăng"]/ancestor::div[@role="button" and @tabindex="0"][1]',
        '//span[text()="Post" or text()="Đăng"]/ancestor::div[@role="button" and @tabindex="0"][1]',
        '//span[normalize-space()="Post" or normalize-space()="Đăng"]/ancestor::*[@role="button"][1]',
    ],
}

# ─────────────── UC-06: SHARE ADMIN FLOW ───────────────

SHARE_ADMIN = {
    # Nút Thêm mới (Song ngữ VI/EN)
    "add_new_button": [
        '//span[text()="Thêm mới" or text()="Thêm Mới" or text()="Add new" or text()="Add New" or text()="add new"]/ancestor::div[@role="button"]',
        '//div[contains(@aria-label, "Thêm mới") or contains(@aria-label, "Thêm Mới") or contains(@aria-label, "Add new") or contains(@aria-label, "Add New") or contains(@aria-label, "add new")]',
        '//span[contains(text(),"Thêm mới") or contains(text(),"Thêm Mới") or contains(text(),"Add new") or contains(text(),"Add New")]/ancestor::div[contains(@role, "button")]',
        '//div[@role="button" and (contains(., "Thêm mới") or contains(., "Add new"))]',
    ],
    # Nút Tiếp (Song ngữ VI/EN)
    "intro_next_button": [
        '//div[@role="dialog"]//span[text()="Tiếp" or text()="tiếp" or text()="Next" or text()="next"]/ancestor::div[@role="button"]',
        '//div[@role="dialog"]//div[@aria-label="Tiếp" or @aria-label="tiếp" or @aria-label="Next" or @aria-label="next"]',
        '//span[text()="Tiếp" or text()="tiếp" or text()="Next" or text()="next"]/ancestor::div[@role="button"]',
        '//div[@aria-label="Tiếp" or @aria-label="tiếp" or @aria-label="Next" or @aria-label="next"]',
    ],
    # Ô tìm kiếm trong popup Cấp Quyền Admin (Bọc trong //div[@role="dialog"] để tránh dán nhầm vào ô tìm kiếm chính của FB)
    "search_admin_input": [
        '//div[@role="dialog"]//input[@type="search" or @type="text"]',
        '//div[@role="dialog"]//input[contains(@aria-label, "Tìm kiếm") or contains(@aria-label, "Search") or contains(@placeholder, "Search") or contains(@placeholder, "Tìm kiếm")]',
        '//div[@role="dialog"]//input',
    ],
    # Kết quả tìm kiếm
    "first_search_result": [
        '//div[@role="listbox"]//div[@role="option"][1]',
        '//div[@role="dialog"]//div[@role="listbox"]//div[contains(@class, "x9f619")][1]',
        '//div[@role="listbox"]//span[1]',
        '//div[@role="dialog"]//ul[@role="listbox"]//li[1]',
        '//div[@role="dialog"]//div[contains(@class, "x1ja2u2z") and .//span][1]',
    ],
    # Công tắc Toàn quyền (Song ngữ VI/EN)
    "full_control_switch": [
        '//div[@role="dialog"]//div[contains(@class, "xod5an3")]//input[@role="switch"]',
        '//div[contains(@class, "xod5an3")]//input[@role="switch"]',
        '//div[@role="dialog"]//input[@role="switch"]',
        '//div[contains(@class, "xod5an3")]//input[@type="checkbox"]',
        '//div[@role="dialog"]//input[contains(@class, "x1i10hfl") and @role="switch"]',
        '//div[@role="dialog"]//input[contains(@aria-label, "Đã bật") or contains(@aria-label, "Đã tắt") or contains(@aria-label, "Toàn quyền") or contains(@aria-label, "Full control") or contains(@aria-label, "Allow")]',
        '//div[@role="dialog"]//span[contains(text(),"Toàn quyền") or contains(text(),"Full control") or contains(text(),"Cho phép")]/ancestor::div[contains(@class, "xod5an3") or contains(@class, "x1n2onr6")]//input',
    ],
    # Container / Nhãn của công tắc để click thay thế
    "full_control_switch_container": [
        '//div[@role="dialog"]//div[contains(@class, "xod5an3")]',
        '//div[contains(@class, "xod5an3")]',
        '//div[@role="dialog"]//input[@role="switch"]/ancestor::div[contains(@class, "xod5an3")][1]',
        '//div[@role="dialog"]//input[@role="switch"]/parent::div',
        '//div[@role="dialog"]//input[@role="switch"]/ancestor::div[contains(@class, "x1ja2u2z") or contains(@class, "xod5an3") or contains(@class, "x1a2a7pz")][1]',
        '//div[@role="dialog"]//span[contains(text(),"Toàn quyền") or contains(text(),"Full control") or contains(text(),"Cho phép")]/ancestor::div[contains(@class, "xod5an3") or contains(@class, "x1n2onr6")][1]',
    ],
    # Nút Cấp quyền truy cập (Song ngữ VI/EN)
    "grant_access_button": [
        '//div[@role="dialog"]//span[text()="Cấp quyền truy cập" or text()="Cấp Quyền Truy Cập" or text()="Give access" or text()="Give Access" or text()="give access"]/ancestor::div[@role="button"]',
        '//div[@role="dialog"]//div[contains(@aria-label, "Cấp quyền truy cập") or contains(@aria-label, "Give access") or contains(@aria-label, "Give Access")]',
        '//span[text()="Cấp quyền truy cập" or text()="Cấp Quyền Truy Cập" or text()="Give access" or text()="Give Access"]/ancestor::div[@role="button"]',
        '//div[contains(@aria-label, "Cấp quyền truy cập") or contains(@aria-label, "Give access")]',
    ],
    # Mật khẩu xác nhận
    "password_confirm_input": [
        '//div[@role="dialog"]//input[@type="password"]',
        '//input[@type="password"]',
    ],
    # Nút Xác nhận mật khẩu (Song ngữ VI/EN)
    "confirm_password_button": [
        '//div[@role="dialog"]//div[@role="button" and (contains(@aria-label, "Xác nhận") or contains(@aria-label, "Confirm") or contains(., "Xác nhận") or contains(., "Confirm"))]',
        '//div[@role="dialog"]//span[text()="Xác nhận" or text()="Xác Nhận" or text()="Confirm" or text()="confirm"]/ancestor::div[@role="button"]',
        '//span[text()="Xác nhận" or text()="Xác Nhận" or text()="Confirm" or text()="confirm"]/ancestor::div[@role="button"]',
        '//div[@aria-label="Xác nhận" or @aria-label="Confirm" or @aria-label="xác nhận" or @aria-label="confirm"]',
    ],
}

