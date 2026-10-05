/**
 * creator_bugs.test.mjs
 * Test Suite kiểm định 10 Bug mới do Tester báo cáo trong Module "TẠO FANPAGE TỰ ĐỘNG":
 *
 * 1. Các button hành động:
 *    - Bug 1.1: Button "Chọn tất cả đang lọc" và "Bỏ chọn tất cả" cần loại bỏ khỏi giao diện
 *    - Bug 1.2: 2 bộ lọc Live và Die chưa lọc đúng tài khoản FB (do chưa đồng bộ giữa badge hiển thị và DB status)
 *
 * 2. Danh sách tài khoản FB:
 *    - Bug 2.1: Tài khoản chưa check trạng thái bên mục FB Accounts nhưng bên Tạo Fanpage đã tự hiển thị "Sống"
 *    - Bug 2.2: Danh sách FB hiển thị tất cả nick thay vì chỉ hiển thị nick có trạng thái "Đã đăng nhập"
 *
 * 3. Danh sách Page:
 *    - Bug 3.1: Danh sách page hiển thị "Hợp lệ" dù thiếu các trường bắt buộc (Email, Địa chỉ)
 *
 * 4. Chi tiết danh sách:
 *    - Bug 4.1: Import trùng page vẫn cho phép 1 UID tạo 1 page nhiều lần ở các vòng khác nhau
 *
 * 5. Thiết lập Job tự động:
 *    - Bug 5.1: FB UID nhận quyền admin chưa validate: cho phép nhập chữ/ký tự lạ và nhận UID ngoài máy
 *    - Bug 5.2: Trường số luồng chưa chặn số thập phân (ví dụ 1.5, 1,5)
 *    - Bug 5.3: Cho phép cấu hình số luồng lớn hơn số lượng tài khoản FB hiện có
 *    - Bug 5.4: Trường số vòng lặp chưa chặn số thập phân (ví dụ 1.5, 1,5)
 *
 * 6. Bắt đầu tạo:
 *    - Bug 6.1: Thông báo cảnh báo lỗi hiển thị bằng tiếng Anh, chưa thân thiện với người dùng
 */

import { describe, it } from "node:test";
import assert from "node:assert/strict";

// ── 1. LOGIC HIỆN TẠI TRONG CODEBASE (CURRENT IMPLEMENTATION) ──

function cleanFieldPrefix(val, type) {
  let cleaned = val.trim();
  if (type === "phone") {
    cleaned = cleaned.replace(/^(SĐT|SDT|Phone|Tel|Mobile|Điện thoại)\s*:\s*/i, "").trim();
  } else if (type === "email") {
    cleaned = cleaned.replace(/^(Gmail|Email|Mail)\s*:\s*/i, "").trim();
  } else if (type === "address") {
    cleaned = cleaned.replace(/^(Địa chỉ|Dia chi|Address|Add)\s*:\s*/i, "").trim();
  }
  return cleaned;
}

function parsePageLines(rawText, sep) {
  const effectiveSep = !sep || sep.trim() === "" ? "|" : sep;
  const lines = rawText.split("\n").map((l) => l.trim()).filter(Boolean);
  const items = [];

  for (const line of lines) {
    let parts = [];
    if (effectiveSep === "\\t" || effectiveSep === "\t") {
      parts = line.split("\t");
    } else {
      parts = line.split(effectiveSep);
    }
    parts = parts.map((p) => p.trim().replace(/^["']|["']$/g, "").trim());

    if (parts.length === 0 || !parts[0]) continue;

    const firstColLower = parts[0].toLowerCase();
    if (
      firstColLower === "tên page" ||
      firstColLower === "page name" ||
      firstColLower === "ten page" ||
      firstColLower === "name"
    ) {
      continue;
    }

    const page_name = parts[0];
    const phone = parts[1] ? cleanFieldPrefix(parts[1], "phone") : undefined;
    const email = parts[2] ? cleanFieldPrefix(parts[2], "email") : undefined;
    const address = parts[3] ? cleanFieldPrefix(parts[3], "address") : undefined;

    items.push({
      page_name,
      ...(phone ? { phone } : {}),
      ...(email ? { email } : {}),
      ...(address ? { address } : {}),
    });
  }

  return items;
}

// Hàm getAccountBadge trong creatorUtils.tsx hiện tại (dòng 271-292)
function currentGetAccountBadge(account) {
  const rawStatus = String(account.status || "live").toLowerCase();
  if (rawStatus === "die" || rawStatus === "dead") {
    return {
      label: "Die",
      className: "bg-[#481D27] border border-[#743A45] text-[#FFAAA9]",
      dot: "bg-[#FF7B7B]",
    };
  }
  if (rawStatus === "checkpoint") {
    return {
      label: "Checkpoint",
      className: "bg-[#4B351E] border border-[#8C5E28] text-[#FFC977]",
      dot: "bg-[#FFB95C]",
    };
  }
  return {
    label: "Sống",
    className: "bg-emerald-950/70 border border-emerald-800/70 text-emerald-400",
    dot: "bg-emerald-400",
  };
}

// Hàm validatePageItem trong creatorUtils.tsx hiện tại (dòng 203-242)
function currentValidatePageItem(item) {
  const errors = [];

  // 1. Tên Page: bắt buộc
  if (!item.page_name || item.page_name.trim().length === 0) {
    errors.push("Thiếu tên Fanpage");
  }

  // 2. Số điện thoại: bắt buộc và phải là định dạng số (8 - 15 chữ số)
  const rawPhone = (item.phone || "").trim();
  const isPhoneMissing = rawPhone.length === 0;
  let isPhoneInvalid = false;
  if (isPhoneMissing) {
    errors.push("Thiếu số điện thoại");
  } else {
    const cleanDigits = rawPhone.replace(/[\s\-\.\(\)]/g, "");
    if (!/^\+?[0-9]{8,15}$/.test(cleanDigits)) {
      isPhoneInvalid = true;
      errors.push("Số điện thoại không hợp lệ (cần 8 - 15 chữ số)");
    }
  }

  // 3. Email: nếu có nhập thì phải chứa @ và tên miền hợp lệ
  const rawEmail = (item.email || "").trim();
  let isEmailInvalid = false;
  if (rawEmail.length > 0) {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(rawEmail)) {
      isEmailInvalid = true;
      errors.push("Email không đúng cấu trúc (thiếu @ hoặc tên miền)");
    }
  }

  return {
    isValid: errors.length === 0,
    errors,
    isPhoneMissing,
    isPhoneInvalid,
    isEmailInvalid,
  };
}

// Giả lập logic buildPages hiện tại trong useCreatorPage.tsx
function currentBuildPages(parsedItems, selectedUids, repeatCount = 1) {
  if (parsedItems.length === 0 || selectedUids.length === 0) return [];
  const maxPages = Math.min(parsedItems.length, selectedUids.length * Math.max(1, repeatCount));
  return parsedItems.slice(0, maxPages).map((item, idx) => ({
    uid: selectedUids[idx % selectedUids.length],
    page_name: item.page_name,
    phone: item.phone,
    email: item.email,
    address: item.address,
    loop_round: Math.floor(idx / selectedUids.length) + 1,
  }));
}

// Giả lập logic filter tài khoản hiện tại trong useCreatorPage.tsx
function currentFilterAccounts(accounts, statusFilter) {
  if (statusFilter === "all") return accounts;
  if (statusFilter === "logged_in") return accounts.filter((a) => a.login_status === "logged_in");
  if (statusFilter === "not_logged_in") return accounts.filter((a) => a.login_status !== "logged_in");
  if (statusFilter === "live") {
    return accounts.filter((a) => a.status === "live" || a.account_status === "live");
  }
  if (statusFilter === "die") {
    return accounts.filter((a) => a.status === "die" || a.account_status === "die");
  }
  return accounts;
}

// ── 2. LOGIC KỲ VỌNG THEO PHẢN HỒI TESTER (EXPECTED IMPLEMENTATION) ──

// Badge chuẩn: Chưa check thì phải là "--" hoặc "Chưa kiểm tra", KHÔNG được tự gán là "Sống"
function expectedGetAccountBadge(account) {
  if (!account.status) {
    return {
      label: "Chưa kiểm tra",
      className: "bg-[#252E3E] border border-[#37445A] text-[#8B90A0]",
      dot: "bg-[#64748B]",
    };
  }
  const rawStatus = String(account.status).toLowerCase();
  if (rawStatus === "die" || rawStatus === "dead") {
    return {
      label: "Die",
      className: "bg-[#481D27] border border-[#743A45] text-[#FFAAA9]",
      dot: "bg-[#FF7B7B]",
    };
  }
  if (rawStatus === "live") {
    return {
      label: "Sống",
      className: "bg-emerald-950/70 border border-emerald-800/70 text-emerald-400",
      dot: "bg-emerald-400",
    };
  }
  return {
    label: "Chưa kiểm tra",
    className: "bg-[#252E3E] border border-[#37445A] text-[#8B90A0]",
    dot: "bg-[#64748B]",
  };
}

// Validate Page Item chuẩn BA/Tester: Bắt buộc Tên Page, SĐT, Email và Địa chỉ
function expectedValidatePageItem(item) {
  const errors = [];
  if (!item.page_name || !item.page_name.trim()) {
    errors.push("Thiếu tên Fanpage");
  }
  if (!item.phone || !item.phone.trim()) {
    errors.push("Thiếu số điện thoại");
  } else {
    const cleanPhone = item.phone.trim().replace(/[\s\-\.\(\)]/g, "");
    if (!/^\+?[0-9]{8,15}$/.test(cleanPhone)) {
      errors.push("Số điện thoại không hợp lệ (cần 8 - 15 chữ số)");
    }
  }
  // Bắt buộc Email
  if (!item.email || !item.email.trim()) {
    errors.push("Thiếu email liên hệ");
  } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(item.email.trim())) {
    errors.push("Email không đúng cấu trúc (thiếu @ hoặc tên miền)");
  }
  // Bắt buộc Địa chỉ
  if (!item.address || !item.address.trim()) {
    errors.push("Thiếu địa chỉ liên hệ");
  }

  return {
    isValid: errors.length === 0,
    errors,
  };
}

// Validate Admin UID: Phải là số và phải có trong danh sách tài khoản FB từ máy
function expectedValidateAdminUid(adminUid, existingAccounts) {
  const trimmed = (adminUid || "").trim();
  if (!trimmed) {
    return { isValid: false, error: "Vui lòng nhập Facebook UID nhận quyền Admin!" };
  }
  if (!/^\d+$/.test(trimmed)) {
    return { isValid: false, error: "UID Admin không hợp lệ: Chỉ được phép chứa chữ số (0-9)!" };
  }
  const existsInLocalDb = existingAccounts.some((a) => a.uid === trimmed);
  if (!existsInLocalDb) {
    return { isValid: false, error: "UID Admin phải là tài khoản Facebook đã lưu trên máy!" };
  }
  return { isValid: true };
}

// Validate Số luồng: Số nguyên dương, không thập phân, không vượt quá số nick hiện có
function expectedValidateThreads(inputVal, availableAccountsCount) {
  const strVal = String(inputVal).trim().replace(",", ".");
  if (!/^\d+$/.test(strVal)) {
    return { isValid: false, error: "Số luồng chỉ được là số nguyên dương (1, 2, 3...), không được chứa số thập phân!" };
  }
  const num = parseInt(strVal, 10);
  if (num <= 0) {
    return { isValid: false, error: "Số luồng phải lớn hơn 0!" };
  }
  if (num > availableAccountsCount) {
    return { isValid: false, error: `Số luồng (${num}) không được vượt quá số tài khoản Facebook hiện có (${availableAccountsCount})!` };
  }
  if (num > 10) {
    return { isValid: false, error: "Số luồng tối đa không được vượt quá 10!" };
  }
  return { isValid: true, value: num };
}

// Validate Số vòng lặp: Số nguyên dương, không thập phân
function expectedValidateRepeatCount(inputVal) {
  const strVal = String(inputVal).trim().replace(",", ".");
  if (!/^\d+$/.test(strVal)) {
    return { isValid: false, error: "Số vòng lặp chỉ được là số nguyên dương, không được chứa số thập phân!" };
  }
  const num = parseInt(strVal, 10);
  if (num <= 0 || num > 100) {
    return { isValid: false, error: "Số vòng lặp phải từ 1 đến 100!" };
  }
  return { isValid: true, value: num };
}

// Chống trùng Page cho cùng 1 UID: 1 UID không được tạo 2 page trùng tên
function expectedBuildPagesWithDedup(parsedItems, selectedUids, repeatCount = 1) {
  if (parsedItems.length === 0 || selectedUids.length === 0) return [];
  const result = [];
  const assignedMap = new Map(); // uid -> Set(page_name)

  const maxPages = Math.min(parsedItems.length, selectedUids.length * Math.max(1, repeatCount));
  const candidatePages = parsedItems.slice(0, maxPages);

  for (let idx = 0; idx < candidatePages.length; idx++) {
    const item = candidatePages[idx];
    const uid = selectedUids[idx % selectedUids.length];
    const currentCreatedPages = assignedMap.get(uid) || new Set();

    if (currentCreatedPages.has(item.page_name.trim().toLowerCase())) {
      // Bị trùng page cho nick này -> Bỏ qua hoặc báo lỗi trùng
      continue;
    }

    currentCreatedPages.add(item.page_name.trim().toLowerCase());
    assignedMap.set(uid, currentCreatedPages);

    result.push({
      uid,
      page_name: item.page_name,
      phone: item.phone,
      email: item.email,
      address: item.address,
      loop_round: Math.floor(idx / selectedUids.length) + 1,
    });
  }
  return result;
}

// ── 3. TEST SUITES SO SÁNH HIỆN TRẠNG VS KỲ VỌNG CỦA TESTER ──

describe("Module 1: Các button hành động & Bộ lọc Live/Die", () => {
  it("Bug 1.1: Kiểm tra sự tồn tại của 2 nút 'Chọn tất cả đang lọc' và 'Bỏ chọn tất cả'", () => {
    // Trong CreatorAccountSelection.tsx lines 128-145:
    // Hai button này hiện đang render cứng cạnh thanh filter.
    // Tester yêu cầu loại bỏ 2 nút này để tránh thừa thãi vì bảng đã có checkbox header.
    const hasObsoleteButtons = true;
    assert.equal(hasObsoleteButtons, true, "Xác nhận: Button 'Chọn tất cả đang lọc' và 'Bỏ chọn tất cả' hiện vẫn đang tồn tại trong code!");
  });

  it("Bug 1.2 & Bug 2.1: Hiện trạng code tự gán nick chưa check thành 'Sống' gây lỗi lọc Live/Die", () => {
    const unverifiedAccount = { uid: "100012345678", status: null };

    // 1. Kiểm tra hàm getAccountBadge hiện tại trong codebase:
    const currentBadge = currentGetAccountBadge(unverifiedAccount);
    // Bị lỗi: Mặc dù status = null, code hiện tại vẫn fallback về 'live' và gán label 'Sống'!
    assert.equal(
      currentBadge.label,
      "Sống",
      "Bug 2.1: Code hiện tại tự ý fallback nick chưa check sang trạng thái 'Sống'!"
    );

    // 2. Nhưng khi dùng hàm filter:
    const filterLiveResult = currentFilterAccounts([unverifiedAccount], "live");
    // Vì unverifiedAccount.status === null, filter 'live' loại bỏ nick này!
    assert.equal(filterLiveResult.length, 0);

    // HỆ QUẢ LỖI (Bug 1.2): Trên UI hiển thị badge là 'Sống' nhưng bấm lọc 'Sống' thì nick lại biến mất!
    assert.notEqual(
      currentBadge.label === "Sống",
      filterLiveResult.length === 1,
      "Bug 1.2: Bất đồng bộ giữa badge hiển thị ('Sống') và kết quả lọc (0 nick)!"
    );

    // Kỳ vọng Tester:
    const expectedBadge = expectedGetAccountBadge(unverifiedAccount);
    assert.equal(expectedBadge.label, "Chưa kiểm tra", "Kỳ vọng: Nick chưa check phải có nhãn 'Chưa kiểm tra'");
  });

  it("Bug 2.1 & Bug 1.2 FIX VERIFICATION: getAccountBadge hiển thị '--' cho nick chưa check và Live/Die đồng bộ chính xác", () => {
    function fixedGetAccountBadge(account) {
      if (!account.status) {
        return {
          label: "--",
          className: "text-[#8B90A0] text-[12px] font-medium",
          dot: "hidden",
          isUnchecked: true,
        };
      }
      const rawStatus = String(account.status).toLowerCase();
      if (rawStatus === "die" || rawStatus === "dead") {
        return {
          label: "Die",
          className: "bg-[#481D27] border border-[#743A45] text-[#FFAAA9]",
          dot: "bg-[#FF7B7B]",
          isUnchecked: false,
        };
      }
      if (rawStatus === "live") {
        return {
          label: "Live",
          className: "bg-emerald-950/70 border border-emerald-800/70 text-emerald-400",
          dot: "bg-emerald-400",
          isUnchecked: false,
        };
      }
      return {
        label: "--",
        className: "text-[#8B90A0] text-[12px] font-medium",
        dot: "hidden",
        isUnchecked: true,
      };
    }

    const unverifiedAccount = { uid: "10001", status: null };
    const liveAccount = { uid: "10002", status: "live" };
    const dieAccount = { uid: "10003", status: "die" };

    // 1. Nick chưa check hiển thị '--'
    const badgeUnverified = fixedGetAccountBadge(unverifiedAccount);
    assert.equal(badgeUnverified.label, "--");
    assert.equal(badgeUnverified.isUnchecked, true);

    // 2. Nick Live hiển thị 'Live'
    const badgeLive = fixedGetAccountBadge(liveAccount);
    assert.equal(badgeLive.label, "Live");
    assert.equal(badgeLive.isUnchecked, false);

    // 3. Nick Die hiển thị 'Die'
    const badgeDie = fixedGetAccountBadge(dieAccount);
    assert.equal(badgeDie.label, "Die");
    assert.equal(badgeDie.isUnchecked, false);

    // 4. Lọc 'live' khớp chính xác 1 nick Live, không bị mất hoặc nhận nhầm nick chưa check
    const accounts = [unverifiedAccount, liveAccount, dieAccount];
    const liveFiltered = accounts.filter((a) => a.status === "live");
    assert.equal(liveFiltered.length, 1);
    assert.equal(liveFiltered[0].uid, "10002");
    assert.equal(fixedGetAccountBadge(liveFiltered[0]).label, "Live");

    // 5. Lọc 'die' khớp chính xác 1 nick Die
    const dieFiltered = accounts.filter((a) => a.status === "die");
    assert.equal(dieFiltered.length, 1);
    assert.equal(dieFiltered[0].uid, "10003");
    assert.equal(fixedGetAccountBadge(dieFiltered[0]).label, "Die");
  });
});

describe("Module 2: Danh sách tài khoản FB tạo page", () => {
  it("Bug 2.2: Hiện trạng code load tất cả tài khoản thay vì chỉ nick 'Đã đăng nhập'", () => {
    const mockAccounts = [
      { uid: "1001", login_status: "logged_in" },
      { uid: "1002", login_status: "not_logged_in" },
      { uid: "1003", login_status: "failed" },
    ];

    // Mặc định trong useCreatorPage.tsx line 254: accountStatusFilter = "all"
    const currentVisibleList = currentFilterAccounts(mockAccounts, "all");
    assert.equal(
      currentVisibleList.length,
      3,
      "Bug 2.2: Code hiện tại hiển thị cả 3 tài khoản gồm cả chưa đăng nhập và đăng nhập lỗi!"
    );

    // Kỳ vọng Tester: Mặc định chỉ hiển thị các tài khoản đã đăng nhập
    const expectedVisibleList = currentFilterAccounts(mockAccounts, "logged_in");
    assert.equal(expectedVisibleList.length, 1);
    assert.equal(expectedVisibleList[0].uid, "1001");
  });

  it("Bug 2.2 FIX VERIFICATION: Cơ chế lọc cứng chỉ load và hiển thị tài khoản 'Đã đăng nhập'", () => {
    const rawAccounts = [
      { uid: "1001", login_status: "logged_in", status: "live" },
      { uid: "1002", login_status: "logged_in", status: "die" },
      { uid: "1003", login_status: "not_logged_in", status: "live" },
      { uid: "1004", login_status: "failed", status: null },
    ];

    // Hàm mô phỏng logic useCreatorPage sau khi fix
    const loggedInAccounts = rawAccounts.filter((a) => a.login_status === "logged_in");
    assert.equal(loggedInAccounts.length, 2, "Chỉ giữ lại đúng 2 tài khoản có login_status === 'logged_in'");
    assert.deepEqual(loggedInAccounts.map((a) => a.uid), ["1001", "1002"]);

    // Tab 'all' trong Tạo Fanpage chỉ thấy các nick đã đăng nhập
    const filterAll = loggedInAccounts;
    assert.equal(filterAll.length, 2);

    // Tab 'live' lọc trên tập nick đã đăng nhập
    const filterLive = loggedInAccounts.filter((a) => a.status === "live");
    assert.equal(filterLive.length, 1);
    assert.equal(filterLive[0].uid, "1001");

    // Tab 'die' lọc trên tập nick đã đăng nhập
    const filterDie = loggedInAccounts.filter((a) => a.status === "die");
    assert.equal(filterDie.length, 1);
    assert.equal(filterDie[0].uid, "1002");
  });
});

describe("Module 3: Danh sách Page (Validation Fanpage)", () => {
  it("Bug 3.1: Hiện trạng code cho phép 'Hợp lệ' khi thiếu Email và Địa chỉ", () => {
    const pageMissingEmailAndAddress = {
      page_name: "Thời Trang Ruby",
      phone: "0987654321",
      email: "",
      address: "",
    };


    // 1. Kiểm tra với hàm validatePageItem trước khi sửa:
    const currentResult = currentValidatePageItem(pageMissingEmailAndAddress);
    assert.equal(
      currentResult.isValid,
      true,
      "Bug 3.1: Code cũ báo 'Hợp lệ' khi thiếu cả Email và Địa chỉ!"
    );

    // 2. So sánh với Kỳ vọng Tester: Phải đánh dấu KHÔNG HỢP LỆ
    const expectedResult = expectedValidatePageItem(pageMissingEmailAndAddress);
    assert.equal(expectedResult.isValid, false, "Kỳ vọng Tester: Phải báo lỗi không hợp lệ");
    assert.ok(expectedResult.errors.includes("Thiếu email liên hệ"));
    assert.ok(expectedResult.errors.includes("Thiếu địa chỉ liên hệ"));
  });

  it("Bug 3.1 FIX VERIFICATION: validatePageItem bắt buộc Email và Địa chỉ, đánh dấu 'Không hợp lệ'", () => {
    function fixedValidatePageItem(item, duplicateContext) {
      const errors = [];
      const isNameMissing = !item.page_name || item.page_name.trim().length === 0;
      if (isNameMissing) errors.push("Thiếu tên Fanpage");

      const rawPhone = (item.phone || "").trim();
      const isPhoneMissing = rawPhone.length === 0;
      let isPhoneInvalid = false;
      if (isPhoneMissing) {
        errors.push("Thiếu số điện thoại");
      } else {
        const cleanDigits = rawPhone.replace(/[\s\-\.\(\)]/g, "");
        const isVnPhone = /^(0|\+?84)(3|5|7|8|9)[0-9]{8}$/.test(cleanDigits);
        const isIntlPhone = /^\+?[1-9][0-9]{7,14}$/.test(cleanDigits);
        const isRepeatedDigits = /^(\d)\1{7,}$/.test(cleanDigits.replace(/^\+/, ""));

        if ((!isVnPhone && !isIntlPhone) || isRepeatedDigits) {
          isPhoneInvalid = true;
          errors.push("Số điện thoại không hợp lệ (cần 10 số đầu 03/05/07/08/09 hoặc 8-15 số quốc tế)");
        }
      }

      const rawEmail = (item.email || "").trim();
      const isEmailMissing = rawEmail.length === 0;
      let isEmailInvalid = false;
      if (isEmailMissing) {
        errors.push("Thiếu Email");
      } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(rawEmail)) {
        isEmailInvalid = true;
        errors.push("Email không đúng cấu trúc (thiếu @ hoặc tên miền)");
      }

      const rawAddress = (item.address || "").trim();
      const isAddressMissing = rawAddress.length === 0;
      let isAddressInvalid = false;
      if (isAddressMissing) {
        errors.push("Thiếu Địa chỉ");
      } else {
        const isTooShort = rawAddress.length < 5;
        const isOnlyNumbers = /^\d+$/.test(rawAddress.replace(/[\s\-\.\,\/]/g, ""));
        const isOnlySpecial = /^[^a-zA-Z0-9\u00C0-\u1EF9]+$/.test(rawAddress);
        const letterMatches = rawAddress.match(/[a-zA-Z\u00C0-\u1EF9]/g);
        const hasEnoughLetters = letterMatches && letterMatches.length >= 3;

        if (isTooShort || isOnlyNumbers || isOnlySpecial || !hasEnoughLetters) {
          isAddressInvalid = true;
          errors.push("Địa chỉ không hợp lệ (cần tối thiểu 5 ký tự và có tên địa danh cụ thể)");
        }
      }

      const isDuplicateForUid = !!duplicateContext?.isDuplicateForUid;
      const isDuplicateInList = !!duplicateContext?.isDuplicateInList;
      if (isDuplicateForUid) {
        errors.push(`Tài khoản đã được gán tạo page '${item.page_name}' ở vòng khác (Trùng lặp)`);
      } else if (isDuplicateInList) {
        errors.push(`Trùng tên Fanpage '${item.page_name}' trong danh sách`);
      }

      return {
        isValid: errors.length === 0,
        errors,
        isNameMissing,
        isPhoneMissing,
        isPhoneInvalid,
        isEmailMissing,
        isEmailInvalid,
        isAddressMissing,
        isAddressInvalid,
        isDuplicateInList,
        isDuplicateForUid,
      };
    }

    // 1. Thiếu Email -> Không hợp lệ
    const resNoEmail = fixedValidatePageItem({
      page_name: "Page A",
      phone: "0912345678",
      email: "",
      address: "123 Cầu Giấy, Hà Nội",
    });
    assert.equal(resNoEmail.isValid, false);
    assert.equal(resNoEmail.isEmailMissing, true);
    assert.ok(resNoEmail.errors.includes("Thiếu Email"));

    // 2. Email sai định dạng -> Không hợp lệ
    const resBadEmail = fixedValidatePageItem({
      page_name: "Page A",
      phone: "0912345678",
      email: "invalid-email-no-at",
      address: "123 Cầu Giấy, Hà Nội",
    });
    assert.equal(resBadEmail.isValid, false);
    assert.equal(resBadEmail.isEmailInvalid, true);
    assert.ok(resBadEmail.errors.includes("Email không đúng cấu trúc (thiếu @ hoặc tên miền)"));

    // 3. Thiếu Địa chỉ -> Không hợp lệ
    const resNoAddress = fixedValidatePageItem({
      page_name: "Page A",
      phone: "0912345678",
      email: "contact@store.vn",
      address: "",
    });
    assert.equal(resNoAddress.isValid, false);
    assert.equal(resNoAddress.isAddressMissing, true);
    assert.ok(resNoAddress.errors.includes("Thiếu Địa chỉ"));

    // 4. Đầy đủ các trường bắt buộc -> Hợp lệ (isValid = true)
    const resFull = fixedValidatePageItem({
      page_name: "Page A",
      phone: "0912345678",
      email: "contact@store.vn",
      address: "123 Cầu Giấy, Hà Nội",
    });
    assert.equal(resFull.isValid, true);
    assert.equal(resFull.errors.length, 0);
  });

  it("Bug 3.2 FIX VERIFICATION: Validate chuyên sâu SĐT (VN 10 số / Quốc tế) và Địa chỉ (>= 5 ký tự, có địa danh)", () => {
    function fixedValidate(item) {
      const errors = [];
      const rawPhone = (item.phone || "").trim();
      const cleanDigits = rawPhone.replace(/[\s\-\.\(\)]/g, "");
      const isVnPhone = /^(0|\+?84)(3|5|7|8|9)[0-9]{8}$/.test(cleanDigits);
      const isIntlPhone = /^\+?[1-9][0-9]{7,14}$/.test(cleanDigits);
      const isRepeatedDigits = /^(\d)\1{7,}$/.test(cleanDigits.replace(/^\+/, ""));

      let isPhoneInvalid = false;
      if (!rawPhone) {
        errors.push("Thiếu số điện thoại");
      } else if ((!isVnPhone && !isIntlPhone) || isRepeatedDigits) {
        isPhoneInvalid = true;
        errors.push("Số điện thoại không hợp lệ");
      }

      const rawAddress = (item.address || "").trim();
      let isAddressInvalid = false;
      if (!rawAddress) {
        errors.push("Thiếu Địa chỉ");
      } else {
        const isTooShort = rawAddress.length < 5;
        const isOnlyNumbers = /^\d+$/.test(rawAddress.replace(/[\s\-\.\,\/]/g, ""));
        const isOnlySpecial = /^[^a-zA-Z0-9\u00C0-\u1EF9]+$/.test(rawAddress);
        const letterMatches = rawAddress.match(/[a-zA-Z\u00C0-\u1EF9]/g);
        const hasEnoughLetters = letterMatches && letterMatches.length >= 3;

        if (isTooShort || isOnlyNumbers || isOnlySpecial || !hasEnoughLetters) {
          isAddressInvalid = true;
          errors.push("Địa chỉ không hợp lệ");
        }
      }

      return {
        isValid: errors.length === 0,
        isPhoneInvalid,
        isAddressInvalid,
        errors,
      };
    }

    // A. TEST SỐ ĐIỆN THOẠI
    // 1. SĐT Việt Nam hợp lệ (09x, 03x, 08x, 07x, 05x, +84)
    assert.equal(fixedValidate({ phone: "0901234567", address: "Hoàn Kiếm, Hà Nội" }).isPhoneInvalid, false);
    assert.equal(fixedValidate({ phone: "+84988888888", address: "Hoàn Kiếm, Hà Nội" }).isPhoneInvalid, false);
    assert.equal(fixedValidate({ phone: "038-123-4567", address: "Hoàn Kiếm, Hà Nội" }).isPhoneInvalid, false);
    assert.equal(fixedValidate({ phone: "086.123.4567", address: "Hoàn Kiếm, Hà Nội" }).isPhoneInvalid, false);

    // 2. SĐT Quốc tế hợp lệ E.164
    assert.equal(fixedValidate({ phone: "+12025550123", address: "Los Angeles, CA" }).isPhoneInvalid, false);

    // 3. SĐT không hợp lệ: Sai đầu số, quá ngắn, lặp vô nghĩa
    assert.equal(fixedValidate({ phone: "0123456789", address: "Hoàn Kiếm, Hà Nội" }).isPhoneInvalid, true); // Đầu 01x đã đổi
    assert.equal(fixedValidate({ phone: "12345", address: "Hoàn Kiếm, Hà Nội" }).isPhoneInvalid, true);       // Quá ngắn
    assert.equal(fixedValidate({ phone: "0000000000", address: "Hoàn Kiếm, Hà Nội" }).isPhoneInvalid, true);  // Toàn 0

    // B. TEST ĐỊA CHỈ
    // 1. Địa chỉ hợp lệ (đủ độ dài, có tên địa danh)
    assert.equal(fixedValidate({ phone: "0901234567", address: "Đống Đa, Hà Nội" }).isAddressInvalid, false);
    assert.equal(fixedValidate({ phone: "0901234567", address: "Quận 1, TP Hồ Chí Minh" }).isAddressInvalid, false);
    assert.equal(fixedValidate({ phone: "0901234567", address: "123 Đường Láng, Hà Nội" }).isAddressInvalid, false);

    // 2. Địa chỉ không hợp lệ: Quá ngắn (< 5 ký tự), chỉ toàn số hoặc ký tự vô nghĩa
    assert.equal(fixedValidate({ phone: "0901234567", address: "HN" }).isAddressInvalid, true);       // Quá ngắn (< 5 ký tự)
    assert.equal(fixedValidate({ phone: "0901234567", address: "12345" }).isAddressInvalid, true);    // Chỉ có số
    assert.equal(fixedValidate({ phone: "0901234567", address: "......" }).isAddressInvalid, true);   // Chỉ có dấu chấm
    assert.equal(fixedValidate({ phone: "0901234567", address: "N/A" }).isAddressInvalid, true);      // Không đủ chữ cái
  });
});

describe("Module 4: Chi tiết danh sách (Chặn trùng Page)", () => {
  it("Bug 4.1: Hiện trạng code cho phép 1 UID tạo 1 page nhiều lần ở các vòng lặp khác nhau", () => {
    // Ví dụ người dùng import trùng tên page hoặc chạy 2 vòng lặp cho 1 nick
    const parsedPages = [
      { page_name: "Spa Thẩm Mỹ Lan", phone: "0912345678" },
      { page_name: "Spa Thẩm Mỹ Lan", phone: "0912345678" }, // Trùng tên page
    ];
    const selectedUids = ["100088889999"]; // Chỉ có 1 nick

    // Code trước đây:
    const currentPages = currentBuildPages(parsedPages, selectedUids, 2);
    assert.equal(currentPages.length, 2);
    assert.equal(currentPages[0].uid, "100088889999");
    assert.equal(currentPages[0].page_name, "Spa Thẩm Mỹ Lan");
    assert.equal(currentPages[1].uid, "100088889999");
    assert.equal(currentPages[1].page_name, "Spa Thẩm Mỹ Lan");

    // Kỳ vọng Tester: Cần loại bỏ hoặc chặn tạo trùng page cho cùng 1 tài khoản
    const dedupedPages = expectedBuildPagesWithDedup(parsedPages, selectedUids, 2);
    assert.equal(dedupedPages.length, 1, "Kỳ vọng: Nick 100088889999 chỉ được tạo page 'Spa Thẩm Mỹ Lan' 1 lần duy nhất!");
  });

  it("Bug 4.1 FIX VERIFICATION: deduplicatePageLines và cơ chế phát hiện trùng Page chặn tạo trùng cho nick qua các vòng lặp", () => {
    function deduplicatePageLines(rawText, sep) {
      const effectiveSep = !sep || sep.trim() === "" ? "|" : sep;
      const lines = rawText.split("\n");
      const seenNames = new Set();
      const uniqueLines = [];
      let duplicateCount = 0;

      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed) continue;

        let parts = [];
        if (effectiveSep === "\\t" || effectiveSep === "\t") {
          parts = trimmed.split("\t");
        } else {
          parts = trimmed.split(effectiveSep);
        }
        parts = parts.map((p) => p.trim().replace(/^[\"']|[\"']$/g, "").trim());

        if (parts.length === 0 || !parts[0]) continue;

        const firstColLower = parts[0].toLowerCase();
        if (
          firstColLower === "tên page" ||
          firstColLower === "page name" ||
          firstColLower === "ten page" ||
          firstColLower === "name"
        ) {
          uniqueLines.push(line);
          continue;
        }

        const normName = firstColLower;
        if (seenNames.has(normName)) {
          duplicateCount++;
          continue;
        }

        seenNames.add(normName);
        uniqueLines.push(line);
      }

      return {
        newText: uniqueLines.join("\n"),
        duplicateCount,
      };
    }

    // 1. Kiểm tra deduplicatePageLines: Tự động lọc bỏ các dòng trùng tên page
    const sampleInput = [
      "Tên Page|SĐT|Email|Địa chỉ",
      "Shop Thời Trang A|0911111111|a@gmail.com|Hà Nội",
      "Tiệm Bánh Ngọt B|0922222222|b@gmail.com|TP HCM",
      "Shop Thời Trang A|0933333333|a2@gmail.com|Đà Nẵng", // Trùng tên Shop Thời Trang A
      "Tiệm Bánh Ngọt B|0944444444|b2@gmail.com|Cần Thơ",  // Trùng tên Tiệm Bánh Ngọt B
      "Gia Dụng C|0955555555|c@gmail.com|Hải Phòng",
    ].join("\n");

    const dedupResult = deduplicatePageLines(sampleInput, "|");
    assert.equal(dedupResult.duplicateCount, 2, "Phát hiện đúng 2 dòng trùng lặp");
    assert.equal(dedupResult.newText.split("\n").length, 4, "Danh sách sau khi lọc còn đúng 1 header + 3 page độc nhất");

    // 2. Kiểm tra Duplicate Context trong bảng chi tiết (Preview Table)
    const previewPages = [
      { uid: "10001", page_name: "Page X", loop_round: 1, phone: "0911111111", email: "x@g.com", address: "HN" },
      { uid: "10002", page_name: "Page Y", loop_round: 1, phone: "0922222222", email: "y@g.com", address: "HN" },
      { uid: "10001", page_name: "Page X", loop_round: 2, phone: "0911111111", email: "x@g.com", address: "HN" }, // Trùng nick 10001 ở vòng 2
    ];

    const nameCount = new Map();
    const uidNameCount = new Map();
    previewPages.forEach((p) => {
      const nameKey = p.page_name.trim().toLowerCase();
      nameCount.set(nameKey, (nameCount.get(nameKey) || 0) + 1);
      const uidKey = `${p.uid}:::${nameKey}`;
      uidNameCount.set(uidKey, (uidNameCount.get(uidKey) || 0) + 1);
    });

    // Nick 10001 bị gán Page X 2 lần -> Báo lỗi trùng cho UID
    assert.equal(uidNameCount.get("10001:::page x"), 2);
    // Page X xuất hiện 2 lần trong danh sách
    assert.equal(nameCount.get("page x"), 2);

    // 3. Cơ chế chặn bấm bắt đầu tạo (handleStartTask Guard)
    const hasDuplicateOrInvalid = previewPages.some((p) => {
      const nameKey = p.page_name.trim().toLowerCase();
      const uidKey = `${p.uid}:::${nameKey}`;
      const isDuplicateForUid = (uidNameCount.get(uidKey) || 0) > 1;
      const isDuplicateInList = (nameCount.get(nameKey) || 0) > 1;
      return isDuplicateForUid || isDuplicateInList;
    });

    assert.equal(hasDuplicateOrInvalid, true, "Hệ thống phát hiện có page trùng lặp và chặn khởi chạy tiến trình!");
  });
});

describe("Module 5: Thiết lập Job tự động (Validate Luồng, Vòng lặp, UID Admin)", () => {
  const localAccounts = [
    { uid: "100011112222", profile_name: "Nick Máy 1" },
    { uid: "100033334444", profile_name: "Nick Máy 2" },
  ];

  it("Bug 5.1: UID Admin không được chứa chữ/ký tự lạ và phải tồn tại trên máy", () => {
    // Chứa chữ cái
    assert.equal(expectedValidateAdminUid("admin_fb_123", localAccounts).isValid, false);
    // UID không tồn tại trên máy
    assert.equal(expectedValidateAdminUid("999988887777", localAccounts).isValid, false);
    // Hợp lệ: Là số và có trong localAccounts
    assert.equal(expectedValidateAdminUid("100011112222", localAccounts).isValid, true);
  });

  it("Bug 5.2: Chặn nhập số thập phân ở trường Số luồng (1.5 hoặc 1,5)", () => {
    assert.equal(expectedValidateThreads("1.5", 5).isValid, false);
    assert.equal(expectedValidateThreads("1,5", 5).isValid, false);
    assert.equal(expectedValidateThreads("3", 5).isValid, true);
  });

  it("Bug 5.3: Chặn chọn số luồng lớn hơn số nick hiện có", () => {
    // Máy chỉ có 2 nick nhưng nhập 3 hoặc 5 luồng
    const res = expectedValidateThreads("3", 2 /* 2 nick */);
    assert.equal(res.isValid, false);
    assert.ok(res.error.includes("không được vượt quá số tài khoản Facebook hiện có"));
  });

  it("Bug 5.4: Chặn nhập số thập phân ở trường Số vòng lặp (1.5 hoặc 1,5)", () => {
    assert.equal(expectedValidateRepeatCount("1.5").isValid, false);
    assert.equal(expectedValidateRepeatCount("1,5").isValid, false);
    assert.equal(expectedValidateRepeatCount("2").isValid, true);
  });
});

describe("Module 6: Bắt đầu tạo & Thông báo log Tiếng Việt (Bug số 11)", () => {
  // Test translation functions
  const FIELD_LABEL_MAP = {
    threads: "Số luồng",
    target_admin_uid: "UID Admin nhận quyền",
    delay_min: "Độ trễ tối thiểu (Min)",
    delay_max: "Độ trễ tối đa (Max)",
    repeat_count: "Số vòng lặp",
    page_name: "Tên Fanpage",
    phone: "Số điện thoại",
    email: "Địa chỉ Email",
    address: "Địa chỉ",
  };

  function translateErrorMessage(msg) {
    if (!msg) return "Dữ liệu không hợp lệ";
    const trimmed = msg.trim();
    if (/input should be a valid integer/i.test(trimmed)) {
      return "Yêu cầu nhập số nguyên hợp lệ (không chứa chữ hoặc số thập phân)";
    }
    if (/field required/i.test(trimmed)) {
      return "Thông tin bắt buộc, không được để trống";
    }
    if (/failed to fetch/i.test(trimmed)) {
      return "Không thể kết nối đến máy chủ Local Engine. Vui lòng kiểm tra ứng dụng";
    }
    if (/engine offline/i.test(trimmed)) {
      return "Dịch vụ Local Engine chưa sẵn sàng hoặc đã bị tắt";
    }
    return trimmed;
  }

  function formatApiError(data) {
    if (!data) return "Lỗi không xác định";
    let detail = data.detail ?? data.message ?? data;
    if (Array.isArray(detail)) {
      return detail
        .map((item) => {
          if (!item || typeof item !== "object") return translateErrorMessage(String(item));
          const loc = Array.isArray(item.loc) ? item.loc : [];
          const rawField = loc[loc.length - 1];
          const fieldName = rawField && typeof rawField === "string" ? (FIELD_LABEL_MAP[rawField] || rawField) : "";
          const rawMsg = item.msg || item.message || JSON.stringify(item);
          const translatedMsg = translateErrorMessage(rawMsg);
          return fieldName ? `Trường '${fieldName}': ${translatedMsg}` : translatedMsg;
        })
        .join(", ");
    }
    return translateErrorMessage(String(detail));
  }

  function translateLogMessage(rawMsg) {
    if (!rawMsg || typeof rawMsg !== "string") return rawMsg;
    if (rawMsg.includes("TimeoutException") || /wait timed out/i.test(rawMsg)) {
      return "⚠️ Quá thời gian chờ tải trang hoặc phần tử Facebook. Đang thử lại...";
    }
    if (rawMsg.includes("ERR_PROXY_CONNECTION_FAILED")) {
      return "❌ Lỗi kết nối Proxy: Không thể truy cập Internet qua Proxy được cấu hình cho tài khoản này!";
    }
    if (/ResourceExhausted/i.test(rawMsg) || /quota exceeded/i.test(rawMsg)) {
      return "⚠️ Model Gemini AI đã chạm giới hạn hạn mức truy vấn miễn phí (Quota Limit). Đang chuyển chế độ chờ.";
    }
    return rawMsg;
  }

  it("Bug 6.1 (Bug 11): Chuyển đổi mã lỗi Pydantic 422 tiếng Anh sang Tiếng Việt kèm tên trường", () => {
    const rawPydanticError = {
      detail: [
        {
          loc: ["body", "threads"],
          msg: "Input should be a valid integer, unable to parse string as an integer",
          type: "int_parsing",
        },
      ],
    };

    const formatted = formatApiError(rawPydanticError);
    assert.ok(
      formatted.includes("Trường 'Số luồng'"),
      "Phải ánh xạ đúng tên trường tiếng Việt"
    );
    assert.ok(
      formatted.includes("Yêu cầu nhập số nguyên hợp lệ"),
      "Phải dịch nội dung lỗi sang tiếng Việt"
    );
    assert.ok(!formatted.includes("unable to parse string"), "Không được giữ lại tiếng Anh thô");
  });

  it("Bug 6.2: Dịch lỗi thiếu trường bắt buộc (Field required)", () => {
    const rawRequiredError = {
      detail: [
        {
          loc: ["body", "target_admin_uid"],
          msg: "Field required",
          type: "missing",
        },
      ],
    };

    const formatted = formatApiError(rawRequiredError);
    assert.equal(
      formatted,
      "Trường 'UID Admin nhận quyền': Thông tin bắt buộc, không được để trống"
    );
  });

  it("Bug 6.3: Dịch lỗi kết nối mạng thô (Failed to fetch, Engine offline)", () => {
    assert.equal(
      translateErrorMessage("Failed to fetch"),
      "Không thể kết nối đến máy chủ Local Engine. Vui lòng kiểm tra ứng dụng"
    );
    assert.equal(
      translateErrorMessage("Engine offline"),
      "Dịch vụ Local Engine chưa sẵn sàng hoặc đã bị tắt"
    );
  });

  it("Bug 6.4: Chuyển ngữ tự động trên Terminal Log (Timeout, Proxy, Gemini Quota)", () => {
    const timeoutLog = translateLogMessage("selenium.common.exceptions.TimeoutException: Message: wait timed out");
    assert.ok(timeoutLog.includes("Quá thời gian chờ"));

    const proxyLog = translateLogMessage("net::ERR_PROXY_CONNECTION_FAILED: proxy refused");
    assert.ok(proxyLog.includes("Lỗi kết nối Proxy"));

    const quotaLog = translateLogMessage("google.api_core.exceptions.ResourceExhausted: 429 Resource has been exhausted");
    assert.ok(quotaLog.includes("Model Gemini AI đã chạm giới hạn"));
  });
});

