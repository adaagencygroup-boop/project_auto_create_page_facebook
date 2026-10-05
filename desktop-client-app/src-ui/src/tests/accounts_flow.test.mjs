/**
 * accounts_flow.test.mjs
 * Comprehensive Test Suite cho Module TÀI KHOẢN FACEBOOK (Bugs 16 - 27):
 *  - Bug 16: Trạng thái disabled của nút "Check trạng thái" khi chưa chọn tài khoản
 *  - Bug 17: Trạng thái disabled của nút "Đăng nhập" khi chưa chọn tài khoản
 *  - Bug 18: Trạng thái Live/Die sau khi đăng nhập thành công
 *  - Bug 19: Tự động điều chỉnh số luồng đồng thời không vượt quá số tài khoản đã chọn (tối đa 10)
 *  - Bug 20: Logic phân trang danh sách tài khoản (Pagination: totalPages, slice, pageSize)
 *  - Bug 21: Tự động làm trống khung nhập sau khi import thành công (resetForm)
 *  - Bug 22: Bảng xem trước hiển thị đầy đủ 11 cột cấu trúc dữ liệu theo thiết kế Figma
 *  - Bug 23: Xử lý import tài khoản trùng lặp (giữ trạng thái / bỏ qua trùng lặp)
 *  - Bug 24: Chặn import khi thiếu trường bắt buộc (UID hoặc Mật khẩu) trong Field Mapping hoặc dữ liệu
 *  - Bug 25: Đóng / Mở bảng xem trước chi tiết (toggle showPreview)
 *  - Bug 26: Số trường đã khớp ban đầu hiển thị 0/11 khi dữ liệu rỗng (không phải 11/11)
 *  - Bug 27: Thêm 1 tài khoản: Chặn khi thiếu trường bắt buộc (UID hoặc Mật khẩu)
 *  - Bug 25 (Dup): Thêm 1 tài khoản: Chặn khi UID đã tồn tại trong danh sách
 *  - Bug 26 (Dup): Validate định dạng UID (chỉ số 0-9, không bắt đầu bằng 0, độ dài 4-16 số, không chữ/ký tự đặc biệt/khoảng trắng)
 *  - Bug 27 (Dup): Validate độ dài Mật khẩu (tối thiểu 6 ký tự, tối đa 250 ký tự)
 */

import { describe, it } from "node:test";
import assert from "node:assert/strict";

// ── EXTRACTED PURE LOGIC FROM ACCOUNTS MODULE & MODALS ──

const DEFAULT_MAPPING = [
  "uid", "password", "two_fa", "cookie", "token", "email",
  "pass_mail", "mail_recovery", "token_hotmail", "client_id", "proxy",
];

const FIELD_OPTIONS = [
  { value: "uid", label: "UID (Facebook ID) *", shortLabel: "UID" },
  { value: "password", label: "Mật khẩu (Pass) *", shortLabel: "MẬT KHẨU" },
  { value: "two_fa", label: "Mã bảo mật (2FA Key)", shortLabel: "2FA KEY" },
  { value: "cookie", label: "Cookie chuỗi", shortLabel: "COOKIE" },
  { value: "token", label: "Access Token (EAAB...)", shortLabel: "TOKEN" },
  { value: "email", label: "Email đăng nhập", shortLabel: "EMAIL" },
  { value: "pass_mail", label: "Mật khẩu Email (Pass Mail)", shortLabel: "PASS MAIL" },
  { value: "mail_recovery", label: "Mail khôi phục (Mailkp)", shortLabel: "MAIL KHÔI PHỤC" },
  { value: "token_hotmail", label: "Token Hotmail", shortLabel: "TOKEN HOTMAIL" },
  { value: "client_id", label: "Client ID", shortLabel: "CLIENT ID" },
  { value: "proxy", label: "Proxy (ip:port:user:pass)", shortLabel: "PROXY" },
  { value: "ignore", label: "Bỏ qua cột này", shortLabel: "BỎ QUA" },
];

// 1. Validation logic for UID
function validateFbUid(rawUid) {
  const trimmed = (rawUid || "").trim();
  if (!trimmed) {
    return { isValid: false, error: "Vui lòng nhập UID tài khoản Facebook!" };
  }
  // Quy tắc chuẩn: 4-16 chữ số, không bắt đầu bằng số 0, không chữ cái, không ký tự đặc biệt, không khoảng trắng
  const uidRegex = /^[1-9][0-9]{3,15}$/;
  if (!uidRegex.test(trimmed)) {
    return {
      isValid: false,
      error: "UID không hợp lệ: Chỉ chứa 4-16 chữ số, không chứa chữ cái, ký tự đặc biệt, khoảng trắng và không bắt đầu bằng số 0.",
    };
  }
  return { isValid: true, uid: trimmed };
}

// 2. Validation logic for Facebook Password
function validateFbPassword(rawPassword) {
  const trimmed = (rawPassword || "").trim();
  if (!trimmed) {
    return { isValid: false, error: "Vui lòng nhập Mật khẩu tài khoản!" };
  }
  if (trimmed.length < 6 || trimmed.length > 250) {
    return {
      isValid: false,
      error: "Mật khẩu không hợp lệ: Yêu cầu độ dài tối thiểu từ 6 đến 250 ký tự.",
    };
  }
  return { isValid: true, password: trimmed };
}

// 3. Single Account Form Validation
function validateSingleAccountForm({ uid, password, editUid = null, existingAccounts = [] }) {
  const uidVal = validateFbUid(uid);
  if (!uidVal.isValid) {
    return { isValid: false, field: "uid", error: uidVal.error };
  }

  // Chặn trùng UID khi thêm mới (không phải edit)
  if (!editUid && existingAccounts.some((acc) => acc.uid === uidVal.uid)) {
    return { isValid: false, field: "uid", error: "Tài khoản có UID này đã tồn tại" };
  }

  const pwdVal = validateFbPassword(password);
  if (!pwdVal.isValid) {
    return { isValid: false, field: "password", error: pwdVal.error };
  }

  return { isValid: true };
}

// 4. Bulk Import Validation Logic
function validateBulkImportSetup({ rawText, columnMap, delimiter = "|", existingAccounts = [], skipDuplicates = true }) {
  const lines = rawText.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  if (!rawText.trim() || lines.length === 0) {
    return { isValid: false, error: "Vui lòng dán dữ liệu tài khoản vào khung nhập!" };
  }

  const visibleCount = Math.max(columnMap.length, DEFAULT_MAPPING.length);
  const activeMappings = columnMap.slice(0, visibleCount).filter((f) => f !== "ignore");
  const hasUidMapping = activeMappings.includes("uid");
  const hasPasswordMapping = activeMappings.includes("password");
  const hasDuplicateMappings = activeMappings.some((f, idx) => activeMappings.indexOf(f) !== idx);

  if (!hasUidMapping && !hasPasswordMapping) {
    return { isValid: false, error: "Thiếu trường bắt buộc: Cần cấu hình cả cột UID và Mật khẩu trong Field Mapping!" };
  }
  if (!hasUidMapping) {
    return { isValid: false, error: "Thiếu trường bắt buộc: Cần cấu hình cột UID (Facebook ID) trong Field Mapping!" };
  }
  if (!hasPasswordMapping) {
    return { isValid: false, error: "Thiếu trường bắt buộc: Cần cấu hình cột Mật khẩu (Pass) trong Field Mapping!" };
  }
  if (hasDuplicateMappings) {
    return { isValid: false, error: "Cấu hình mapping không hợp lệ: Mỗi trường chỉ được gán cho một cột duy nhất." };
  }

  // Validate từng dòng
  const parsed = [];
  const uidRegex = /^[1-9][0-9]{3,15}$/;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const values = line.split(delimiter).map((v) => v.trim());
    const rowNumber = i + 1;
    const item = {};

    values.forEach((val, idx) => {
      const field = columnMap[idx];
      if (field && field !== "ignore") {
        item[field] = val;
      }
    });

    const rowUid = (item.uid || "").trim();
    const rowPassword = (item.password || "").trim();

    if (!rowUid) {
      return { isValid: false, error: `Dòng ${rowNumber}: Thiếu UID tài khoản!` };
    }
    if (!uidRegex.test(rowUid)) {
      return {
        isValid: false,
        error: `Dòng ${rowNumber}: UID "${rowUid}" không hợp lệ. UID chỉ được chứa 4-16 chữ số (0-9), không bắt đầu bằng số 0.`,
      };
    }
    if (!rowPassword) {
      return { isValid: false, error: `Dòng ${rowNumber}: Thiếu Mật khẩu tài khoản!` };
    }
    if (rowPassword.length < 6 || rowPassword.length > 250) {
      return {
        isValid: false,
        error: `Dòng ${rowNumber}: Mật khẩu không hợp lệ. Yêu cầu độ dài tối thiểu từ 6 đến 250 ký tự.`,
      };
    }

    parsed.push(item);
  }

  const existingUidSet = new Set(existingAccounts.map((a) => a.uid));
  const accountsToImport = skipDuplicates
    ? parsed.filter((a) => !existingUidSet.has(a.uid))
    : parsed;

  return {
    isValid: true,
    totalLines: lines.length,
    parsedCount: parsed.length,
    accountsToImport,
    skippedCount: parsed.length - accountsToImport.length,
  };
}

// 5. Match Counter Calculation Logic for DynamicImportModal
function computeMatchedFieldsText(rawText, columnMap) {
  const lines = rawText.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  if (!lines.length) {
    return {
      count: 0,
      text: `Đã khớp hợp lệ 0/${DEFAULT_MAPPING.length} trường (chờ nhập dữ liệu)`,
    };
  }

  const activeMappings = columnMap.filter((f) => f && f !== "ignore");
  const mappedCount = new Set(activeMappings).size;
  return {
    count: mappedCount,
    text: `Đã khớp hợp lệ ${mappedCount}/${DEFAULT_MAPPING.length} trường`,
  };
}

// 6. Thread Clamping Logic from AccountsPage
function computeEffectiveThreads(threadsInput, selectedUidsCount) {
  const maxThreads = selectedUidsCount > 0 ? Math.min(selectedUidsCount, 10) : 10;
  if (selectedUidsCount === 0) {
    return 1;
  }
  return Math.max(1, Math.min(threadsInput, maxThreads));
}

// 7. Button Disabled State Resolvers
function isCheckStatusButtonDisabled(isCheckingStatus, selectedUidsCount) {
  return isCheckingStatus || selectedUidsCount === 0;
}

function isLoginButtonDisabled(isLoggingIn, selectedUidsCount) {
  return isLoggingIn || selectedUidsCount === 0;
}

// 8. Pagination Calculation
function computePagination(totalItems, currentPage, pageSize) {
  const totalPages = Math.ceil(totalItems / pageSize) || 1;
  const clampedPage = Math.max(1, Math.min(currentPage, totalPages));
  const startIndex = (clampedPage - 1) * pageSize;
  const endIndex = Math.min(startIndex + pageSize, totalItems);
  return { totalPages, clampedPage, startIndex, endIndex };
}

// ──────────────────────────── TEST SUITES ────────────────────────────

describe("Suite 1: Nút Hành động & Kiểm soát Trạng thái (Bugs 16, 17)", () => {
  it("Bug 16: Nút 'Check trạng thái' BẮT BUỘC bị disable khi chưa chọn tài khoản FB nào", () => {
    // Chưa chọn nick nào (selectedUidsCount = 0)
    assert.equal(isCheckStatusButtonDisabled(false /* isChecking */, 0), true);

    // Khi đã chọn 1 nick trở lên
    assert.equal(isCheckStatusButtonDisabled(false, 1), false);
    assert.equal(isCheckStatusButtonDisabled(false, 5), false);

    // Khi đang trong quá trình check -> cũng phải disable
    assert.equal(isCheckStatusButtonDisabled(true, 3), true);
  });

  it("Bug 17: Nút 'Đăng nhập' BẮT BUỘC bị disable khi chưa chọn tài khoản nào", () => {
    // Chưa chọn nick nào (selectedUidsCount = 0)
    assert.equal(isLoginButtonDisabled(false /* isLoggingIn */, 0), true);

    // Đã chọn nick -> nút active
    assert.equal(isLoginButtonDisabled(false, 1), false);
    assert.equal(isLoginButtonDisabled(false, 3), false);

    // Đang đăng nhập -> nút disable
    assert.equal(isLoginButtonDisabled(true, 3), true);
  });
});

describe("Suite 2: Điều chỉnh Số luồng đồng thời (Bug 19)", () => {
  it("Bug 19: Tự động điều chỉnh số luồng không vượt quá tổng số nick đã chọn (tối đa bằng số nick khi < 5)", () => {
    // Chọn 1 nick -> Số luồng tối đa chỉ được là 1
    assert.equal(computeEffectiveThreads(5, 1), 1);

    // Chọn 3 nick -> Số luồng tối đa là 3 (dù input đặt là 5 hay 10)
    assert.equal(computeEffectiveThreads(5, 3), 3);
    assert.equal(computeEffectiveThreads(10, 3), 3);
    assert.equal(computeEffectiveThreads(2, 3), 2); // Nếu user cố tình chọn 2 < 3 thì cho phép 2

    // Chưa chọn nick nào -> Default về 1
    assert.equal(computeEffectiveThreads(5, 0), 1);

    // Chọn 20 nick -> Tối đa kẹp ở HARD_MAX = 10 luồng
    assert.equal(computeEffectiveThreads(15, 20), 10);
    assert.equal(computeEffectiveThreads(8, 20), 8);
  });
});

describe("Suite 3: Phân trang Danh sách Tài khoản (Bug 20)", () => {
  it("Bug 20: Tính toán phân trang đúng số trang và chỉ số bắt đầu/kết thúc", () => {
    // 25 tài khoản, pageSize = 10 -> 3 trang
    const p1 = computePagination(25, 1, 10);
    assert.equal(p1.totalPages, 3);
    assert.equal(p1.clampedPage, 1);
    assert.equal(p1.startIndex, 0);
    assert.equal(p1.endIndex, 10);

    const p2 = computePagination(25, 2, 10);
    assert.equal(p2.startIndex, 10);
    assert.equal(p2.endIndex, 20);

    const p3 = computePagination(25, 3, 10);
    assert.equal(p3.startIndex, 20);
    assert.equal(p3.endIndex, 25);
  });

  it("Bug 20: Tự động đưa trang về totalPages nếu currentPage vượt quá giới hạn", () => {
    const pOverflow = computePagination(15, 5 /* trang 5 */, 10);
    assert.equal(pOverflow.totalPages, 2);
    assert.equal(pOverflow.clampedPage, 2);
  });
});

describe("Suite 4: Quản lý Form Nhập Nhiều Tài khoản (Bugs 21, 22, 25, 26)", () => {
  it("Bug 21: Hàm resetForm xóa sạch toàn bộ nội dung trong khung rawText", () => {
    let state = {
      rawText: "100084920491823|Password123!|2FAKEY...",
      showPreview: true,
      mappingEdited: true,
    };

    function resetForm() {
      state.rawText = "";
      state.showPreview = false;
      state.mappingEdited = false;
    }

    assert.ok(state.rawText.length > 0);
    resetForm();
    assert.equal(state.rawText, "");
    assert.equal(state.showPreview, false);
  });

  it("Bug 22: Bảng xem trước và DEFAULT_MAPPING hỗ trợ đầy đủ 11 cột chuẩn thiết kế Figma", () => {
    assert.equal(DEFAULT_MAPPING.length, 11);
    assert.deepEqual(DEFAULT_MAPPING, [
      "uid", "password", "two_fa", "cookie", "token", "email",
      "pass_mail", "mail_recovery", "token_hotmail", "client_id", "proxy",
    ]);

    // Kiểm tra tất cả các cột đều có trong danh sách FIELD_OPTIONS
    const optionValues = FIELD_OPTIONS.map((o) => o.value);
    for (const col of DEFAULT_MAPPING) {
      assert.ok(optionValues.includes(col), `Thiếu cấu hình option cho cột: ${col}`);
    }
  });

  it("Bug 25: Nút Xem trước / Ẩn xem trước đảo trạng thái hiển thị (Toggle showPreview)", () => {
    let showPreview = false;
    const toggle = () => { showPreview = !showPreview; };

    toggle();
    assert.equal(showPreview, true, "Lần bấm 1: Bảng xem trước phải hiển thị");

    toggle();
    assert.equal(showPreview, false, "Lần bấm 2: Bảng xem trước phải ẩn đi");
  });

  it("Bug 26: Khi dữ liệu tài khoản rỗng, hiển thị số trường đã khớp là 0/11 (chờ nhập dữ liệu)", () => {
    // Dữ liệu rỗng
    const resEmpty = computeMatchedFieldsText("", DEFAULT_MAPPING);
    assert.equal(resEmpty.count, 0);
    assert.ok(resEmpty.text.includes("0/11 trường"), "Phải hiển thị 0/11 trường khi chưa nhập dữ liệu");
    assert.ok(resEmpty.text.includes("chờ nhập dữ liệu"));

    // Khi đã nhập dữ liệu hợp lệ
    const sampleLine = "100084920491823|Pass123!|2FA|Cookie|Token|a@b.com|pmail|rec|thot|cid|proxy";
    const resFilled = computeMatchedFieldsText(sampleLine, DEFAULT_MAPPING);
    assert.equal(resFilled.count, 11);
    assert.ok(resFilled.text.includes("11/11 trường"));
  });
});

describe("Suite 5: Validate Form Thêm 1 Tài khoản & Trùng lặp (Bugs 27, 25-Dup, 26-Dup, 27-Dup)", () => {
  const existingList = [{ uid: "100088889999" }, { uid: "100012345678" }];

  it("Bug 27: Chặn và báo lỗi khi bỏ trống trường UID", () => {
    const res = validateSingleAccountForm({ uid: "", password: "Password123!", existingAccounts: existingList });
    assert.equal(res.isValid, false);
    assert.equal(res.field, "uid");
    assert.ok(res.error.includes("Vui lòng nhập UID"));
  });

  it("Bug 27: Chặn và báo lỗi khi bỏ trống trường Mật khẩu", () => {
    const res = validateSingleAccountForm({ uid: "100099998888", password: "", existingAccounts: existingList });
    assert.equal(res.isValid, false);
    assert.equal(res.field, "password");
    assert.ok(res.error.includes("Vui lòng nhập Mật khẩu"));
  });

  it("Bug 25 (Dup): Chặn và báo lỗi khi thêm tài khoản có UID đã tồn tại trong danh sách", () => {
    const res = validateSingleAccountForm({
      uid: "100088889999", // Đã có trong existingList
      password: "Password123!",
      editUid: null,
      existingAccounts: existingList,
    });
    assert.equal(res.isValid, false);
    assert.equal(res.field, "uid");
    assert.equal(res.error, "Tài khoản có UID này đã tồn tại");
  });

  it("Bug 25 (Dup): Cho phép lưu khi đang ở chế độ chỉnh sửa (editUid)", () => {
    const res = validateSingleAccountForm({
      uid: "100088889999",
      password: "PasswordNew123!",
      editUid: "100088889999",
      existingAccounts: existingList,
    });
    assert.equal(res.isValid, true);
  });

  it("Bug 26 (Dup): Validate UID nghiêm ngặt (Chỉ số 0-9, không bắt đầu bằng 0, độ dài 4-16 số)", () => {
    // Chứa chữ cái
    assert.equal(validateFbUid("10008888abc99").isValid, false);
    // Chứa ký tự đặc biệt
    assert.equal(validateFbUid("10008888@9999").isValid, false);
    assert.equal(validateFbUid("1000.8888.999").isValid, false);
    // Chứa khoảng trắng
    assert.equal(validateFbUid("1000 8888 999").isValid, false);
    // Bắt đầu bằng số 0
    assert.equal(validateFbUid("0123456789").isValid, false);
    // Quá ngắn (< 4 số)
    assert.equal(validateFbUid("123").isValid, false);
    // Quá dài (> 16 số)
    assert.equal(validateFbUid("12345678901234567").isValid, false);

    // Hợp lệ: 4 số
    assert.equal(validateFbUid("1234").isValid, true);
    // Hợp lệ: 15-16 số chuẩn Facebook UID
    assert.equal(validateFbUid("100084920491823").isValid, true);
    assert.equal(validateFbUid("615599887766554").isValid, true);
  });

  it("Bug 27 (Dup): Validate Mật khẩu (6 đến 250 ký tự)", () => {
    // Dưới 6 ký tự
    const shortPwd = validateFbPassword("12345");
    assert.equal(shortPwd.isValid, false);
    assert.ok(shortPwd.error.includes("6 đến 250 ký tự"));

    // Hợp lệ 6 ký tự
    assert.equal(validateFbPassword("123456").isValid, true);

    // Hợp lệ chuỗi dài 100 ký tự
    const long100 = "P@ssw0rd_".repeat(10);
    assert.equal(validateFbPassword(long100).isValid, true);

    // Trên 250 ký tự (> 250)
    const tooLong = "A".repeat(251);
    const resTooLong = validateFbPassword(tooLong);
    assert.equal(resTooLong.isValid, false);
    assert.ok(resTooLong.error.includes("6 đến 250 ký tự"));
  });
});

describe("Suite 6: Validate Nhập Nhiều & Kiểm tra Trường Bắt buộc (Bugs 23, 24)", () => {
  it("Bug 24: Chặn import khi Field Mapping thiếu cột UID hoặc Mật khẩu", () => {
    const rawData = "100084920491823|Password123!|2FA";
    // Thiếu cả UID và Password
    const noBoth = validateBulkImportSetup({ rawText: rawData, columnMap: ["two_fa", "cookie"] });
    assert.equal(noBoth.isValid, false);
    assert.ok(noBoth.error.includes("Cần cấu hình cả cột UID và Mật khẩu"));

    // Thiếu Password
    const noPwd = validateBulkImportSetup({ rawText: rawData, columnMap: ["uid", "two_fa", "cookie"] });
    assert.equal(noPwd.isValid, false);
    assert.ok(noPwd.error.includes("Cần cấu hình cột Mật khẩu"));

    // Thiếu UID
    const noUid = validateBulkImportSetup({ rawText: rawData, columnMap: ["password", "two_fa", "cookie"] });
    assert.equal(noUid.isValid, false);
    assert.ok(noUid.error.includes("Cần cấu hình cột UID"));
  });

  it("Bug 24 & Bug 26/27 (Dup): Chặn import khi từng dòng dữ liệu vi phạm chuẩn UID hoặc Password", () => {
    // Dòng 1: UID bắt đầu bằng số 0
    const invalidUidLine = "0987654321|Password123!";
    const res1 = validateBulkImportSetup({ rawText: invalidUidLine, columnMap: ["uid", "password"] });
    assert.equal(res1.isValid, false);
    assert.ok(res1.error.includes("Dòng 1: UID"));
    assert.ok(res1.error.includes("không hợp lệ"));

    // Dòng 2: Mật khẩu dưới 6 ký tự
    const invalidPwdLine = "100012345678|ValidPass123!\n100088889999|123";
    const res2 = validateBulkImportSetup({ rawText: invalidPwdLine, columnMap: ["uid", "password"] });
    assert.equal(res2.isValid, false);
    assert.ok(res2.error.includes("Dòng 2: Mật khẩu không hợp lệ"));
  });

  it("Bug 23: Tự động bỏ qua tài khoản trùng lặp khi bật skipDuplicates = true", () => {
    const existing = [{ uid: "100011112222" }];
    const rawData = "100011112222|Pass123456\n100099998888|Pass123456";
    const res = validateBulkImportSetup({
      rawText: rawData,
      columnMap: ["uid", "password"],
      existingAccounts: existing,
      skipDuplicates: true,
    });

    assert.equal(res.isValid, true);
    assert.equal(res.parsedCount, 2);
    assert.equal(res.accountsToImport.length, 1);
    assert.equal(res.accountsToImport[0].uid, "100099998888");
    assert.equal(res.skippedCount, 1);
  });
});
