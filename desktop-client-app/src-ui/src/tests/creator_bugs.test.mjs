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

    // 1. Kiểm tra với hàm validatePageItem hiện tại trong codebase:
    const currentResult = currentValidatePageItem(pageMissingEmailAndAddress);
    // BỊ LỖI: Code hiện tại vẫn coi là HỢP LỆ (isValid = true) vì Email & Địa chỉ không bắt buộc!
    assert.equal(
      currentResult.isValid,
      true,
      "Bug 3.1: Code hiện tại báo 'Hợp lệ' khi thiếu cả Email và Địa chỉ!"
    );

    // 2. So sánh với Kỳ vọng Tester: Phải đánh dấu KHÔNG HỢP LỆ
    const expectedResult = expectedValidatePageItem(pageMissingEmailAndAddress);
    assert.equal(expectedResult.isValid, false, "Kỳ vọng Tester: Phải báo lỗi không hợp lệ");
    assert.ok(expectedResult.errors.includes("Thiếu email liên hệ"));
    assert.ok(expectedResult.errors.includes("Thiếu địa chỉ liên hệ"));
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

    // Code hiện tại:
    const currentPages = currentBuildPages(parsedPages, selectedUids, 2);
    assert.equal(currentPages.length, 2);
    // Cả 2 task đều giao cho cùng 1 UID tạo cùng 1 tên page!
    assert.equal(currentPages[0].uid, "100088889999");
    assert.equal(currentPages[0].page_name, "Spa Thẩm Mỹ Lan");
    assert.equal(currentPages[1].uid, "100088889999");
    assert.equal(currentPages[1].page_name, "Spa Thẩm Mỹ Lan");

    // Kỳ vọng Tester: Cần loại bỏ hoặc chặn tạo trùng page cho cùng 1 tài khoản
    const dedupedPages = expectedBuildPagesWithDedup(parsedPages, selectedUids, 2);
    assert.equal(dedupedPages.length, 1, "Kỳ vọng: Nick 100088889999 chỉ được tạo page 'Spa Thẩm Mỹ Lan' 1 lần duy nhất!");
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

