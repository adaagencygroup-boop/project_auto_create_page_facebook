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
        '//label[text()="Code" or text()="Mã" or text()="Mã xác thực" or text()="Authentication code" or text()="Login code"]/ancestor::div[contains(@class,"x78zum5")]//input[@type="text"]',
        '//label[contains(text(),"Code") or contains(text(),"Mã") or contains(text(),"code") or contains(text(),"mã")]/..//input[@type="text"]',
        '//input[@id="approvals_code"]',
        '//input[@name="approvals_code"]',
        '//input[@autocomplete="one-time-code"]',
        '//input[@type="text" and (contains(@placeholder, "code") or contains(@placeholder, "mã") or contains(@placeholder, "Code") or contains(@placeholder, "Mã"))]',
    ],
    "two_fa_submit": [
        '//span[text()="Continue" or text()="Tiếp tục" or text()="continue" or text()="tiếp tục"]/ancestor::div[@role="button"]',
        '//div[@role="button"]//span[text()="Continue" or text()="Tiếp tục" or text()="continue" or text()="tiếp tục"]/..',
        '//button[@id="checkpointSubmitButton"]',
        '//button[contains(text(), "Continue") or contains(text(), "Tiếp tục") or contains(text(), "continue") or contains(text(), "tiếp tục")]',
        '//div[@aria-label="Continue" or @aria-label="Tiếp tục" or @aria-label="continue" or @aria-label="tiếp tục" and @role="button"]',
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
    "profile_name_span": [
        '//span[contains(@class, "x1lliihq")]',
        '//span[contains(@class, "x6ikm8r")]',
        '//span[contains(@class, "x10wlt62")]',
        '//span[contains(@class, "x1n2onr6")]',
        '//span',
        '//*[@role="main"]//span',
    ],
}

# ─────────────── UC-05: PAGE CREATION FLOW ───────────────

PAGE_CREATION = {
    # 1. Tên trang (Bắt theo ID gốc HTML + Text đa ngôn ngữ VI/EN/FR)
    "page_name_input": [
        '//input[contains(@aria-label, "Tên trang") or contains(@aria-label, "Tên Trang") or contains(@aria-label, "Page name") or contains(@aria-label, "Page Name") or contains(@aria-label, "page name") or contains(@aria-label, "Nom de la Page") or contains(@aria-label, "Nom de la page")]',
        '//span[contains(text(),"Tên trang") or contains(text(),"Page name") or contains(text(),"Nom de la Page") or contains(text(),"Nom de la page")]/ancestor::label//input',
        '//label[contains(., "Tên trang") or contains(., "Page name") or contains(., "Nom de la")]//input',
        '//input[@id="_r_5a_"]',
        '(//div[@role="main" or @data-pagelet="LeftRail"]//input[not(ancestor::div[@role="banner"]) and not(ancestor::div[@role="search"]) and (@type="text" or not(@type))])[1]',
        '(//input[not(ancestor::div[@role="banner"]) and not(ancestor::div[@role="search"]) and (@type="text" or not(@type))])[1]',
    ],
    # 2. Hạng mục (Bắt theo ID gốc HTML + Text đa ngôn ngữ VI/EN/FR — TUYỆT ĐỐI KHÔNG BẮT THANH TÌM KIẾM TRÊN CÙNG)
    "category_input": [
        '//span[contains(text(),"Hạng mục") or contains(text(),"Category") or contains(text(),"category") or contains(text(),"Catégorie") or contains(text(),"catégorie") or contains(text(),"Categorie")]/ancestor::label//input',
        '//label[contains(., "Hạng mục") or contains(., "Category") or contains(., "Catégorie") or contains(., "Categorie")]//input',
        '//input[contains(@aria-label, "Hạng mục") or contains(@aria-label, "Category") or contains(@aria-label, "category") or contains(@aria-label, "Catégorie") or contains(@aria-label, "catégorie")]',
        '//input[contains(@placeholder, "Hạng mục") or contains(@placeholder, "Category") or contains(@placeholder, "category") or contains(@placeholder, "Catégorie") or contains(@placeholder, "catégorie")]',
        '//label[contains(., "Tên") or contains(., "Name") or contains(., "Nom")]/following::label[1]//input',
        '(//div[@role="main" or @data-pagelet="LeftRail"]//input[not(ancestor::div[@role="banner"]) and not(ancestor::div[@role="search"]) and not(@type="hidden")])[2]',
        '(//input[not(ancestor::div[@role="banner"]) and not(ancestor::div[@role="search"]) and not(@type="hidden") and not(contains(@aria-label, "Rechercher")) and not(contains(@aria-label, "Tìm kiếm")) and not(contains(@aria-label, "Search"))])[2]',
    ],
    "category_first_suggestion": [
        '//div[@role="listbox"]//div[@role="option"][1]',
        '//ul[@role="listbox"]//li[1]',
        '//div[contains(@id,"typeahead")]//div[@role="option"][1]',
        '//div[@role="option"][1]',
        '//div[@role="listbox"]//*[contains(@class, "x1i10hfl")][1]',
    ],
    # 3. Tiểu sử (Bắt theo ID gốc HTML + Text đa ngôn ngữ VI/EN/FR)
    "bio_textarea": [
        '//textarea[contains(@aria-label, "Tiểu sử") or contains(@aria-label, "Bio") or contains(@aria-label, "bio")]',
        '//span[contains(text(),"Tiểu sử") or contains(text(),"Bio") or contains(text(),"bio")]/ancestor::label//textarea',
        '//label[contains(., "Tiểu sử") or contains(., "Bio") or contains(., "bio")]//textarea',
        '//textarea[@id="_r_5l_"]',
        '//textarea[contains(@placeholder, "Tiểu sử") or contains(@placeholder, "Bio") or contains(@placeholder, "bio")]',
        '//textarea',
    ],
    # 4. Nút Tạo Trang (Đa ngôn ngữ VI/EN/FR)
    "create_page_button": [
        '//div[(contains(@aria-label, "Tạo Trang") or contains(@aria-label, "Tạo trang") or contains(@aria-label, "Create Page") or contains(@aria-label, "Create page") or contains(@aria-label, "Créer une Page") or contains(@aria-label, "Créer une page") or contains(@aria-label, "Creer une Page")) and @role="button"]',
        '//span[contains(text(), "Tạo Trang") or contains(text(), "Tạo trang") or contains(text(), "Create Page") or contains(text(), "Create page") or contains(text(), "Créer une Page") or contains(text(), "Créer une page") or contains(text(), "Creer une Page")]/ancestor::div[@role="button"]',
        '//div[@role="button" and (contains(.,"Tạo Trang") or contains(.,"Tạo trang") or contains(.,"Create Page") or contains(.,"Create page") or contains(.,"Créer une Page") or contains(.,"Créer une page") or contains(.,"Creer une Page"))]',
    ],
    # 5. Mã quốc gia (Song ngữ VI/EN/FR)
    "country_code_selector": [
        '//div[contains(@aria-label, "Mã quốc gia") or contains(@aria-label, "Country code") or contains(@aria-label, "Country Code") or contains(@aria-label, "Indicatif")]',
        '//div[@role="button" and contains(@aria-label, "+")]',
        '//div[@role="combobox" and (contains(@aria-label, "quốc gia") or contains(@aria-label, "country") or contains(.,"VN") or contains(.,"+84"))]',
        '//span[contains(text(), "+84") or contains(text(), "VN") or contains(text(), "Việt Nam")]/ancestor::div[@role="button" or @role="combobox"]',
    ],
    "country_vietnam_option": [
        '//div[@role="option" or @role="button" or @role="menuitem"][contains(., "Việt Nam") or contains(., "Vietnam") or contains(., "+84")]',
        '//span[contains(text(), "Việt Nam") or contains(text(), "Vietnam") or contains(text(), "+84")]',
    ],
    # 6. SĐT (Song ngữ VI/EN/FR)
    "phone_input": [
        '//input[@type="tel"]',
        '//input[contains(@aria-label, "Số điện thoại") or contains(@aria-label, "Phone number") or contains(@aria-label, "Phone Number") or contains(@aria-label, "Phone") or contains(@aria-label, "phone") or contains(@aria-label, "Téléphone") or contains(@aria-label, "téléphone")]',
        '//span[contains(text(),"Số điện thoại") or contains(text(),"Phone") or contains(text(),"phone") or contains(text(),"Téléphone")]/following::input[1]',
        '//input[@id="_r_6a_"]',
    ],
    # 7. Email (Song ngữ VI/EN/FR)
    "email_input": [
        '//input[@type="email"]',
        '//input[contains(@aria-label, "Email") or contains(@aria-label, "email") or contains(@aria-label, "Email address") or contains(@aria-label, "Địa chỉ email") or contains(@aria-label, "e-mail")]',
        '//span[contains(text(),"Email") or contains(text(),"email") or contains(text(),"E-mail")]/following::input[1]',
        '//input[@id="_r_5l_" and @type="text"]',
    ],
    # 8. Địa chỉ (Song ngữ VI/EN/FR)
    "street_input": [
        '//input[contains(@aria-label, "Đường") or contains(@aria-label, "Street") or contains(@aria-label, "Địa chỉ") or contains(@aria-label, "Address") or contains(@aria-label, "Adresse")]',
        '//input[@id="_r_5p_"]',
    ],
    "city_input": [
        '//input[contains(@aria-label, "Thành phố") or contains(@aria-label, "City") or contains(@aria-label, "Tỉnh") or contains(@aria-label, "Ville")]',
    ],
    "zip_input": [
        '//input[contains(@aria-label, "Mã bưu chính") or contains(@aria-label, "ZIP") or contains(@aria-label, "Zip") or contains(@aria-label, "Code postal")]',
    ],
    # 9. Giờ làm việc "Luôn mở cửa" (Song ngữ VI/EN/FR)
    "always_open_radio": [
        '//input[@type="radio" and (contains(@value, "always_open") or contains(@aria-label, "Luôn mở cửa") or contains(@aria-label, "Always open") or contains(@aria-label, "Toujours ouvert"))]',
        '//span[contains(text(), "Luôn mở cửa") or contains(text(), "Always open") or contains(text(), "Toujours ouvert")]/ancestor::label//input[@type="radio"]',
        '//span[contains(text(), "Luôn mở cửa") or contains(text(), "Always open") or contains(text(), "Toujours ouvert")]',
    ],
    # 10. Nút Tiếp (Song ngữ VI/EN/FR)
    "next_button": [
        '//span[text()="Tiếp" or text()="tiếp" or text()="Next" or text()="next" or text()="Suivant" or text()="suivant" or text()="Continuer"]/ancestor::div[@role="button"]',
        '//div[@aria-label="Tiếp" or @aria-label="tiếp" or @aria-label="Next" or @aria-label="next" or @aria-label="Suivant" or @aria-label="suivant"]',
        '//div[@role="button" and (contains(., "Tiếp") or contains(., "Next") or contains(., "Suivant"))]',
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
    # 13. Nút Bỏ qua (Song ngữ VI/EN/FR)
    "skip_whatsapp_button": [
        '//span[text()="Bỏ qua" or text()="bỏ qua" or text()="Skip" or text()="skip" or text()="Ignorer" or text()="ignorer"]/ancestor::div[@role="button"]',
        '//div[@aria-label="Bỏ qua" or @aria-label="bỏ qua" or @aria-label="Skip" or @aria-label="skip" or @aria-label="Ignorer" or @aria-label="ignorer"]',
        '//div[@role="button" and (contains(., "Bỏ qua") or contains(., "Skip") or contains(., "Ignorer"))]',
    ],
    # 14. Nút Xong (Song ngữ VI/EN/FR)
    "done_button": [
        '//span[text()="Xong" or text()="xong" or text()="Done" or text()="done" or text()="Hoàn tất" or text()="Hoàn Tất" or text()="Terminer" or text()="terminer"]/ancestor::div[@role="button"]',
        '//div[@aria-label="Xong" or @aria-label="xong" or @aria-label="Done" or @aria-label="done" or @aria-label="Hoàn tất" or @aria-label="Terminer" or @aria-label="terminer"]',
        '//div[@role="button" and (contains(., "Xong") or contains(., "Done") or contains(., "Terminer"))]',
    ],
    # Đăng bài viết (Bilingual VI/EN - Tùy chỉnh chuẩn HTML Facebook)
    "post_box": [
        '//div[@role="button" and .//span[contains(text(), "Bạn đang nghĩ gì") or contains(text(), "What\'s on your mind")]]',
        '//div[@role="button" and (contains(@aria-label, "Bạn đang nghĩ gì") or contains(@aria-label, "What\'s on your mind") or contains(@aria-label, "Tạo bài viết") or contains(@aria-label, "Create post"))]',
        '//span[contains(text(), "Bạn đang nghĩ gì") or contains(text(), "What\'s on your mind")]/ancestor::div[@role="button"]',
        '//div[@role="button" and (contains(., "Bạn đang nghĩ gì") or contains(., "What\'s on your mind") or contains(., "Tạo bài viết") or contains(., "Create post"))]',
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
        '//div[@role="dialog"]//div[@role="button" and (@aria-label="Đăng" or @aria-label="Post" or contains(., "Đăng") or contains(., "Post"))]',
        '//div[@role="dialog"]//span[text()="Đăng" or text()="Post"]/ancestor::div[@role="button"]',
        '//div[contains(@aria-label, "Đăng") or contains(@aria-label, "Post") or contains(@aria-label, "Publish")]',
        '//span[contains(text(),"Đăng") or contains(text(),"Post") or contains(text(),"Publish")]/ancestor::div[@role="button"]',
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

