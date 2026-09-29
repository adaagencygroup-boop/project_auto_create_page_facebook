/**
 * creator_flow.test.mjs
 * Frontend Test Suite cho toàn bộ Business Logic & State Machine của luồng Tạo Page (Page Creator):
 *  1. Textarea & Delimiter Parsing Logic
 *  2. Field-Level Validation Rules (Page Name, SĐT, Email)
 *  3. Round-Robin Mapping (1 UID : 1 Page & 1 UID : N Pages)
 *  4. Execution Configuration Rules (Luồng, Delay Min/Max, Vòng lặp)
 *  5. Matching Admin UID Detection (Trùng nick tạo vs Khác nick)
 *  6. SSE Event Handling & State Machine Transitions (Step, Completed, Failed, Pause, Stop)
 */

import { describe, it } from "node:test";
import assert from "node:assert/strict";

// ── Pure Logic extracted from creator/page.tsx & CreatorRunningView.tsx ──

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

function detectDelimiter(rawText) {
  if (!rawText || !rawText.trim()) return "|";
  const lines = rawText.split("\n").map((l) => l.trim()).filter(Boolean).slice(0, 20);
  if (lines.length === 0) return "|";

  let countPipe = 0;
  let countTab = 0;
  let countSemicolon = 0;
  let countComma = 0;

  for (const line of lines) {
    countPipe += (line.match(/\|/g) || []).length;
    countTab += (line.match(/\t/g) || []).length;
    countSemicolon += (line.match(/;/g) || []).length;
    countComma += (line.match(/,/g) || []).length;
  }

  if (countPipe > 0 && countPipe >= countTab && countPipe >= countSemicolon) return "|";
  if (countTab > 0 && countTab >= countPipe && countTab >= countSemicolon) return "\t";
  if (countSemicolon > 0 && countSemicolon >= countComma) return ";";
  if (countComma > 0) return ",";

  return "|";
}

function parsePageLines(rawText, sep = "|") {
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
    parts = parts.map((p) => p.trim());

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

function validatePageItem(item) {
  const errors = [];

  if (!item.page_name || item.page_name.trim().length === 0) {
    errors.push("Thiếu tên Fanpage");
  }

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

function buildPages(parsedItems, selectedUids, repeatCount = 1) {
  if (!parsedItems || parsedItems.length === 0 || !selectedUids || selectedUids.length === 0) {
    return [];
  }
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

function validateDelay(delayMin, delayMax) {
  const minNum = typeof delayMin === "number" ? delayMin : Number(delayMin);
  const maxNum = typeof delayMax === "number" ? delayMax : Number(delayMax);

  const isMinInvalid = delayMin === "" || isNaN(minNum) || minNum <= 0;
  const isMaxInvalid = delayMax === "" || isNaN(maxNum) || maxNum <= 0;
  const isOrderInvalid = !isMinInvalid && !isMaxInvalid && minNum > maxNum;

  let error = null;
  if (isMinInvalid) {
    error = "Độ trễ Min phải là số nguyên dương lớn hơn 0.";
  } else if (isMaxInvalid) {
    error = "Độ trễ Max phải là số nguyên dương lớn hơn 0.";
  } else if (isOrderInvalid) {
    error = "Độ trễ Min không được lớn hơn Max (Min ≤ Max).";
  }

  const warning = !error && (minNum < 60 || maxNum < 60)
    ? "Cảnh báo: Độ trễ dưới 60s có thể làm tăng nguy cơ checkpoint Facebook!"
    : null;

  return { isValid: error === null, error, warning };
}

function clampThreads(threads, selectedCount) {
  const HARD_MAX = 10;
  const maxAllowed = Math.min(HARD_MAX, Math.max(1, selectedCount || 1));
  return Math.max(1, Math.min(threads, maxAllowed));
}

function checkMatchingAdmin(targetAdminUid, selectedUids) {
  const clean = (targetAdminUid || "").trim();
  if (!clean) return false;
  return selectedUids.includes(clean);
}

// State transition reducer simulating CreatorRunningView SSE processing
function processSSELog(prevTasks, isStopped, logItem) {
  const msg = logItem.message || "";
  const extra = logItem.extra || {};
  let updatedList = [...prevTasks];

  let matchedUid = extra.uid || logItem.uid;
  if (!matchedUid) {
    const match = msg.match(/\[(\d{4,25})\]/);
    if (match) matchedUid = match[1];
  }

  let matchedPageName = extra.page_name || extra.pageName;
  if (!matchedPageName) {
    const pMatch = msg.match(/(?:page|Page)[:\s]+'([^']+)'/i);
    if (pMatch) matchedPageName = pMatch[1];
  }

  if (!matchedUid) return updatedList;

  let targetIndex = -1;
  if (matchedPageName) {
    targetIndex = updatedList.findIndex(
      (t) => t.uid === matchedUid && t.page_name === matchedPageName
    );
    if (targetIndex === -1) {
      targetIndex = updatedList.findIndex(
        (t) => t.page_name === matchedPageName && t.status !== "completed"
      );
      if (targetIndex !== -1) {
        updatedList[targetIndex] = {
          ...updatedList[targetIndex],
          uid: matchedUid,
          loop_round: extra.loop_round || updatedList[targetIndex].loop_round,
        };
      }
    }
  }
  if (targetIndex === -1) {
    targetIndex = updatedList.findIndex(
      (t) => t.uid === matchedUid && t.status === "running"
    );
  }
  if (targetIndex === -1) {
    targetIndex = updatedList.findIndex(
      (t) => t.uid === matchedUid && t.status === "pending"
    );
  }

  if (targetIndex === -1) return updatedList;

  const t = updatedList[targetIndex];
  if (isStopped && t.status === "failed") {
    return updatedList;
  }

  let updated = { ...t };
  if (extra.action === "claim") {
    if (!isStopped) {
      updated = {
        ...updated,
        uid: matchedUid,
        loop_round: extra.loop_round || updated.loop_round,
        status: "running",
        step: `Đã bốc bởi nick ${matchedUid}, bắt đầu xử lý...`,
        percent: 5,
      };
    }
  } else if (extra.action === "step") {
    if (!isStopped) {
      const cleanUrl =
        extra.page_url && !extra.page_url.includes("pages/creation")
          ? extra.page_url
          : updated.page_url;
      updated = {
        ...updated,
        status: "running",
        step: extra.step || updated.step,
        subStage: extra.subStage || updated.subStage,
        percent: extra.percent !== undefined ? extra.percent : updated.percent,
        page_url: cleanUrl,
      };
    }
  } else if (extra.action === "completed") {
    const cleanUrl =
      extra.page_url && !extra.page_url.includes("pages/creation")
        ? extra.page_url
        : updated.page_url && !updated.page_url.includes("pages/creation")
        ? updated.page_url
        : undefined;
    updated = {
      ...updated,
      status: "completed",
      step: "Hoàn tất tạo Page thành công",
      subStage: "Thành công",
      percent: 100,
      page_url: cleanUrl,
    };
  } else if (extra.action === "failed") {
    updated = {
      ...updated,
      status: "failed",
      step: msg,
      subStage: "Lỗi thực thi",
      percent: 100,
    };
  }

  updatedList[targetIndex] = updated;
  return updatedList;
}

// ── TEST SUITES ──

describe("1. Textarea & Delimiter Parsing Suite", () => {
  it("Bóc tách định dạng chuẩn Pipe '|' với đầy đủ SĐT, Mail, Địa chỉ", () => {
    const input = "Thời Trang Ruby|0987654321|ruby@shop.com|Hoàn Kiếm, Hà Nội";
    const result = parsePageLines(input, "|");
    assert.equal(result.length, 1);
    assert.equal(result[0].page_name, "Thời Trang Ruby");
    assert.equal(result[0].phone, "0987654321");
    assert.equal(result[0].email, "ruby@shop.com");
    assert.equal(result[0].address, "Hoàn Kiếm, Hà Nội");
  });

  it("Tự động loại bỏ tiền tố nhãn (SĐT:, Email:, Địa chỉ:)", () => {
    const input = "Gia Dụng Thông Minh|SĐT: 0912345678|Email: giadung@smart.vn|Địa chỉ: Cầu Giấy, HN";
    const result = parsePageLines(input, "|");
    assert.equal(result[0].phone, "0912345678");
    assert.equal(result[0].email, "giadung@smart.vn");
    assert.equal(result[0].address, "Cầu Giấy, HN");
  });

  it("Tự động phát hiện phân cách Tab, Phẩy CSV, Chấm phẩy", () => {
    const tabInput = "Page 1\t0981111111\tmail1@fb.com\nPage 2\t0982222222\tmail2@fb.com";
    assert.equal(detectDelimiter(tabInput), "\t");

    const commaInput = "Page 1,0981111111,mail1@fb.com\nPage 2,0982222222,mail2@fb.com";
    assert.equal(detectDelimiter(commaInput), ",");

    const semiInput = "Page 1;0981111111;mail1@fb.com\nPage 2;0982222222;mail2@fb.com";
    assert.equal(detectDelimiter(semiInput), ";");
  });

  it("Tự động bỏ qua dòng tiêu đề mẫu (Header Row: Tên Page, Page Name...)", () => {
    const input =
      "Tên Page|SĐT|Email|Địa Chỉ\n" +
      "Cà Phê Mộc|0901234567|moc@coffee.vn|Đà Lạt\n" +
      "Page Name|Phone|Email|Address\n" +
      "Trà Sữa Oolong|0909888999|tea@oolong.vn|Q1, HCM";
    const result = parsePageLines(input, "|");
    assert.equal(result.length, 2);
    assert.equal(result[0].page_name, "Cà Phê Mộc");
    assert.equal(result[1].page_name, "Trà Sữa Oolong");
  });

  it("Bỏ qua các dòng trống và khoảng trắng thừa", () => {
    const input = "  \n  Cửa Hàng Hoa Tươi | 0988776655  \n\n\n   \n";
    const result = parsePageLines(input, "|");
    assert.equal(result.length, 1);
    assert.equal(result[0].page_name, "Cửa Hàng Hoa Tươi");
    assert.equal(result[0].phone, "0988776655");
  });
});

describe("2. Field-Level Validation Rules Suite", () => {
  it("Báo lỗi khi thiếu Tên Fanpage", () => {
    const val = validatePageItem({ page_name: "", phone: "0987654321" });
    assert.equal(val.isValid, false);
    assert.ok(val.errors.includes("Thiếu tên Fanpage"));
  });

  it("Báo lỗi khi thiếu Số điện thoại", () => {
    const val = validatePageItem({ page_name: "Shop Xinh", phone: "" });
    assert.equal(val.isValid, false);
    assert.equal(val.isPhoneMissing, true);
    assert.ok(val.errors.includes("Thiếu số điện thoại"));
  });

  it("Báo lỗi khi Số điện thoại sai định dạng (< 8 chữ số hoặc chứa chữ cái)", () => {
    const tooShort = validatePageItem({ page_name: "Shop", phone: "12345" });
    assert.equal(tooShort.isValid, false);
    assert.equal(tooShort.isPhoneInvalid, true);

    const hasLetters = validatePageItem({ page_name: "Shop", phone: "09876abc12" });
    assert.equal(hasLetters.isValid, false);
    assert.equal(hasLetters.isPhoneInvalid, true);
  });

  it("Chấp nhận Số điện thoại hợp lệ (8 - 15 số, có dấu cách, gạch nối hoặc +84)", () => {
    const validPhones = ["0987654321", "+84987654321", "098-765-4321", "098 765 4321"];
    for (const phone of validPhones) {
      const val = validatePageItem({ page_name: "Shop", phone });
      assert.equal(val.isPhoneInvalid, false, `Failed on phone: ${phone}`);
    }
  });

  it("Báo lỗi khi Email sai định dạng (thiếu @ hoặc tên miền)", () => {
    const badEmail = validatePageItem({ page_name: "Shop", phone: "0987654321", email: "not-an-email" });
    assert.equal(badEmail.isValid, false);
    assert.equal(badEmail.isEmailInvalid, true);
  });

  it("Email là tùy chọn (nếu bỏ trống thì vẫn hợp lệ)", () => {
    const val = validatePageItem({ page_name: "Shop Hợp Lệ", phone: "0987654321" });
    assert.equal(val.isValid, true);
    assert.equal(val.errors.length, 0);
  });
});

describe("3. Round-Robin Mapping Suite (1 UID : 1 Page vs 1 UID : N Pages & Vòng lặp)", () => {
  it("Khớp chuẩn 1:1 khi số nick bằng số page", () => {
    const pages = [{ page_name: "P1" }, { page_name: "P2" }, { page_name: "P3" }];
    const uids = ["101", "102", "103"];
    const mapped = buildPages(pages, uids, 1);
    assert.equal(mapped.length, 3);
    assert.equal(mapped[0].uid, "101");
    assert.equal(mapped[0].loop_round, 1);
    assert.equal(mapped[1].uid, "102");
    assert.equal(mapped[1].loop_round, 1);
    assert.equal(mapped[2].uid, "103");
    assert.equal(mapped[2].loop_round, 1);
  });

  it("Kịch bản 10 page x 5 account với Vòng lặp = 1: Chỉ chạy đúng 5 page đầu tiên cho 5 nick", () => {
    const pages = Array.from({ length: 10 }, (_, i) => ({ page_name: `Page ${i + 1}` }));
    const uids = ["Acc1", "Acc2", "Acc3", "Acc4", "Acc5"];
    const mapped = buildPages(pages, uids, 1);

    // Chỉ lấy đúng 5 page đầu tiên
    assert.equal(mapped.length, 5);
    for (let i = 0; i < 5; i++) {
      assert.equal(mapped[i].uid, uids[i]);
      assert.equal(mapped[i].page_name, `Page ${i + 1}`);
      assert.equal(mapped[i].loop_round, 1);
    }
  });

  it("Kịch bản 10 page x 5 account với Vòng lặp = 2: Chạy 5 page đầu ở Vòng 1, sau đó 5 page sau ở Vòng 2", () => {
    const pages = Array.from({ length: 10 }, (_, i) => ({ page_name: `Page ${i + 1}` }));
    const uids = ["Acc1", "Acc2", "Acc3", "Acc4", "Acc5"];
    const mapped = buildPages(pages, uids, 2);

    assert.equal(mapped.length, 10);
    // Vòng 1: Page 1..5 cho Acc1..Acc5
    for (let i = 0; i < 5; i++) {
      assert.equal(mapped[i].uid, uids[i]);
      assert.equal(mapped[i].page_name, `Page ${i + 1}`);
      assert.equal(mapped[i].loop_round, 1);
    }
    // Vòng 2: Page 6..10 cho Acc1..Acc5
    for (let i = 5; i < 10; i++) {
      assert.equal(mapped[i].uid, uids[i - 5]);
      assert.equal(mapped[i].page_name, `Page ${i + 1}`);
      assert.equal(mapped[i].loop_round, 2);
    }
  });

  it("Kịch bản số lẻ: 7 page x 5 account với Vòng lặp = 2: Vòng 1 chạy 5 nick, Vòng 2 chạy 2 nick còn lại", () => {
    const pages = Array.from({ length: 7 }, (_, i) => ({ page_name: `Page ${i + 1}` }));
    const uids = ["Acc1", "Acc2", "Acc3", "Acc4", "Acc5"];
    const mapped = buildPages(pages, uids, 2);

    assert.equal(mapped.length, 7);
    // Vòng 1: Page 1..5 cho Acc1..Acc5
    for (let i = 0; i < 5; i++) {
      assert.equal(mapped[i].uid, uids[i]);
      assert.equal(mapped[i].loop_round, 1);
    }
    // Vòng 2: Page 6 cho Acc1, Page 7 cho Acc2
    assert.equal(mapped[5].uid, "Acc1");
    assert.equal(mapped[5].page_name, "Page 6");
    assert.equal(mapped[5].loop_round, 2);
    assert.equal(mapped[6].uid, "Acc2");
    assert.equal(mapped[6].page_name, "Page 7");
    assert.equal(mapped[6].loop_round, 2);
  });

  it("Phân phối xoay vòng Round-Robin khi 1 nick gánh nhiều Page (1 UID : N Pages)", () => {
    const pages = [
      { page_name: "P1" },
      { page_name: "P2" },
      { page_name: "P3" },
      { page_name: "P4" },
      { page_name: "P5" },
    ];
    const uids = ["101", "102"];
    const mapped = buildPages(pages, uids, 3);
    assert.equal(mapped.length, 5);
    assert.equal(mapped[0].uid, "101");
    assert.equal(mapped[0].loop_round, 1);
    assert.equal(mapped[1].uid, "102");
    assert.equal(mapped[1].loop_round, 1);
    assert.equal(mapped[2].uid, "101");
    assert.equal(mapped[2].loop_round, 2);
    assert.equal(mapped[3].uid, "102");
    assert.equal(mapped[3].loop_round, 2);
    assert.equal(mapped[4].uid, "101");
    assert.equal(mapped[4].loop_round, 3);
  });

  it("Trả về danh sách rỗng nếu không có nick nào hoặc không có page nào", () => {
    assert.deepEqual(buildPages([], ["101"]), []);
    assert.deepEqual(buildPages([{ page_name: "P1" }], []), []);
  });
});

describe("4. Execution Configuration Rules Suite", () => {
  it("Kẹp số luồng tối đa không vượt quá 10 và không vượt quá số nick đã chọn", () => {
    // Chọn 3 nick -> Tối đa 3 luồng
    assert.equal(clampThreads(5, 3), 3);
    // Chọn 20 nick -> Tối đa 10 luồng (HARD_MAX = 10)
    assert.equal(clampThreads(15, 20), 10);
    // Số luồng nhỏ hơn 1 -> Tự động đưa về 1
    assert.equal(clampThreads(0, 5), 1);
  });

  it("Báo lỗi khi Delay Min > Delay Max", () => {
    const val = validateDelay(200, 100);
    assert.equal(val.isValid, false);
    assert.ok(val.error.includes("Min không được lớn hơn Max"));
  });

  it("Báo lỗi khi Delay Min hoặc Max <= 0 hoặc không phải số", () => {
    assert.equal(validateDelay(-5, 100).isValid, false);
    assert.equal(validateDelay("abc", 100).isValid, false);
    assert.equal(validateDelay(100, 0).isValid, false);
  });

  it("Đưa ra Cảnh báo khi cấu hình Delay dưới 60s", () => {
    const val = validateDelay(30, 45);
    assert.equal(val.isValid, true);
    assert.ok(val.warning.includes("Cảnh báo: Độ trễ dưới 60s"));
  });
});

describe("5. Matching Admin UID Detection Suite", () => {
  it("Nhận diện chính xác khi targetAdminUid trùng với một trong các nick tạo", () => {
    const selectedUids = ["10001", "10002", "10003"];
    assert.equal(checkMatchingAdmin("10002", selectedUids), true);
    assert.equal(checkMatchingAdmin("  10003  ", selectedUids), true);
  });

  it("Nhận diện là phân quyền cho nick khác khi targetAdminUid không thuộc danh sách tạo", () => {
    const selectedUids = ["10001", "10002"];
    assert.equal(checkMatchingAdmin("99999", selectedUids), false);
    assert.equal(checkMatchingAdmin("", selectedUids), false);
  });
});

describe("6. Realtime SSE Event & State Machine Transitions Suite", () => {
  const initialTasks = [
    { uid: "10001", page_name: "Page A", status: "pending", percent: 0, step: "Chờ..." },
    { uid: "10002", page_name: "Page B", status: "pending", percent: 0, step: "Chờ..." },
  ];

  it("Cập nhật trạng thái Step: chuyển sang running và cập nhật tiến độ %", () => {
    const log = {
      message: "Đang mở Chrome",
      uid: "10001",
      extra: {
        action: "step",
        page_name: "Page A",
        step: "Bước 3/5: Tạo nhận diện AI",
        subStage: "Media AI",
        percent: 55,
      },
    };
    const next = processSSELog(initialTasks, false, log);
    assert.equal(next[0].status, "running");
    assert.equal(next[0].percent, 55);
    assert.equal(next[0].subStage, "Media AI");
    assert.equal(next[1].status, "pending");
  });

  it("Cập nhật trạng thái Completed: chuyển sang completed 100% và làm sạch URL", () => {
    const log = {
      message: "Hoàn tất tạo Page",
      uid: "10001",
      extra: {
        action: "completed",
        page_name: "Page A",
        page_url: "https://www.facebook.com/profile.php?id=61599988887777",
      },
    };
    const next = processSSELog(initialTasks, false, log);
    assert.equal(next[0].status, "completed");
    assert.equal(next[0].percent, 100);
    assert.equal(next[0].page_url, "https://www.facebook.com/profile.php?id=61599988887777");
  });

  it("Loại bỏ URL tạm 'pages/creation' khi nhận sự kiện completed", () => {
    const log = {
      message: "Hoàn tất",
      uid: "10001",
      extra: {
        action: "completed",
        page_name: "Page A",
        page_url: "https://www.facebook.com/pages/creation/?ref_type=launch_point",
      },
    };
    const next = processSSELog(initialTasks, false, log);
    assert.equal(next[0].status, "completed");
    assert.equal(next[0].page_url, undefined);
  });

  it("Cập nhật trạng thái Failed khi tài khoản gặp lỗi checkpoint hoặc crash", () => {
    const log = {
      message: "Lỗi đăng nhập: Checkpoint 282",
      uid: "10002",
      extra: {
        action: "failed",
        page_name: "Page B",
      },
    };
    const next = processSSELog(initialTasks, false, log);
    assert.equal(next[1].status, "failed");
    assert.equal(next[1].percent, 100);
    assert.equal(next[1].subStage, "Lỗi thực thi");
  });

  it("Khi cờ Dừng khẩn cấp đang bật: Không ghi đè lại trạng thái các task đã Failed", () => {
    const failedTask = [
      { uid: "10001", page_name: "Page A", status: "failed", percent: 100, step: "Lỗi do dừng" },
    ];
    const lateStepLog = {
      message: "Đang đóng Chrome",
      uid: "10001",
      extra: { action: "step", page_name: "Page A", percent: 50 },
    };
    const next = processSSELog(failedTask, true /* isStopped */, lateStepLog);
    assert.equal(next[0].status, "failed");
    assert.equal(next[0].percent, 100);
  });
});

// ── Multi-Thread Helpers from CreatorRunningView ──
function computeActiveThreads(taskList, accountMap) {
  const running = taskList.filter((t) => t.status === "running");
  return running.map((t, idx) => {
    const acc = accountMap.get(t.uid);
    return {
      threadNum: idx + 1,
      uid: t.uid,
      page_name: t.page_name,
      proxy: acc?.proxy || "Direct IP",
      accountName: acc?.profile_name || `Nick ${t.uid.slice(-4)}`,
      step: t.step || "Đang xử lý...",
      subStage: t.subStage || "Đang thực thi",
      percent: t.percent || 20,
    };
  });
}

function computeProcessStats(taskList, activeThreads, isStopped) {
  const totalCount = taskList.length;
  const successCount = taskList.filter((t) => t.status === "completed").length;
  const failedCount = taskList.filter((t) => t.status === "failed").length;
  const runningThreadsCount = activeThreads.length;
  const queuedCount = taskList.filter((t) => t.status === "pending").length;

  const hasStarted = taskList.some(
    (t) => t.status === "running" || t.status === "completed" || t.status === "failed"
  );
  const isAllFinished =
    taskList.length > 0 &&
    hasStarted &&
    taskList.every((t) => t.status === "completed" || t.status === "failed");
  const isProcessEnded = isStopped || isAllFinished;

  return {
    totalCount,
    successCount,
    failedCount,
    runningThreadsCount,
    queuedCount,
    isAllFinished,
    isProcessEnded,
  };
}

describe("7. Multi-Thread Active State Management Suite", () => {
  const accountMap = new Map([
    ["10001", { uid: "10001", profile_name: "Profile Alpha", proxy: "1.1.1.1:8080" }],
    ["10002", { uid: "10002", profile_name: "Profile Beta", proxy: "" }],
    ["10003", { uid: "10003", profile_name: "Profile Gamma", proxy: "2.2.2.2:9090" }],
  ]);

  it("Tính toán và hiển thị chính xác 3 luồng chạy đồng thời trên giao diện", () => {
    const taskList = [
      { uid: "10001", page_name: "Page 1", status: "running", percent: 35, step: "Đang gọi Gemini AI" },
      { uid: "10002", page_name: "Page 2", status: "running", percent: 75, step: "Đang điền Form" },
      { uid: "10003", page_name: "Page 3", status: "running", percent: 15, step: "Khởi tạo môi trường" },
      { uid: "10001", page_name: "Page 4", status: "pending", percent: 0, step: "Hàng đợi" },
    ];

    const active = computeActiveThreads(taskList, accountMap);
    assert.equal(active.length, 3);

    // Thread 1
    assert.equal(active[0].threadNum, 1);
    assert.equal(active[0].uid, "10001");
    assert.equal(active[0].proxy, "1.1.1.1:8080");
    assert.equal(active[0].accountName, "Profile Alpha");
    assert.equal(active[0].percent, 35);

    // Thread 2 - không proxy -> Direct IP
    assert.equal(active[1].threadNum, 2);
    assert.equal(active[1].uid, "10002");
    assert.equal(active[1].proxy, "Direct IP");
    assert.equal(active[1].accountName, "Profile Beta");

    // Thread 3
    assert.equal(active[2].threadNum, 3);
    assert.equal(active[2].uid, "10003");
    assert.equal(active[2].proxy, "2.2.2.2:9090");
  });

  it("Khi 1 luồng kết thúc, danh sách activeThreads tự động giảm và giải phóng slot", () => {
    const taskList = [
      { uid: "10001", page_name: "Page 1", status: "completed", percent: 100 },
      { uid: "10002", page_name: "Page 2", status: "running", percent: 75 },
      { uid: "10003", page_name: "Page 3", status: "running", percent: 50 },
    ];

    const active = computeActiveThreads(taskList, accountMap);
    assert.equal(active.length, 2);
    assert.equal(active[0].uid, "10002");
    assert.equal(active[1].uid, "10003");
  });

  it("Khi task mới từ hàng đợi chuyển sang running, activeThreads được nạp tiếp", () => {
    const taskList = [
      { uid: "10001", page_name: "Page 1", status: "completed", percent: 100 },
      { uid: "10002", page_name: "Page 2", status: "running", percent: 90 },
      { uid: "10003", page_name: "Page 3", status: "running", percent: 50 },
      { uid: "10001", page_name: "Page 4", status: "running", percent: 15 },
    ];

    const active = computeActiveThreads(taskList, accountMap);
    assert.equal(active.length, 3);
    assert.equal(active[2].uid, "10001");
    assert.equal(active[2].page_name, "Page 4");
  });
});

describe("8. Concurrent SSE Log De-confliction Suite", () => {
  it("2 tài khoản chạy song song: SSE log của nick nào chỉ cập nhật nick đó", () => {
    const tasks = [
      { uid: "10001", page_name: "Shop Alpha", status: "running", percent: 30 },
      { uid: "10002", page_name: "Shop Beta", status: "running", percent: 30 },
    ];

    const logBeta = {
      message: "Shop Beta hoàn tất",
      uid: "10002",
      extra: { action: "step", page_name: "Shop Beta", percent: 75, step: "Đang mở Chrome" },
    };

    const updated = processSSELog(tasks, false, logBeta);
    // Task 1 của 10001 không bị ảnh hưởng
    assert.equal(updated[0].percent, 30);
    // Task 2 của 10002 được cập nhật đúng
    assert.equal(updated[1].percent, 75);
    assert.equal(updated[1].step, "Đang mở Chrome");
  });

  it("1 tài khoản gánh nhiều Page: log gửi về không làm hỏng Page đã hoàn tất", () => {
    const tasks = [
      { uid: "10001", page_name: "Page 1A", status: "completed", percent: 100, page_url: "https://fb.com/page1a" },
      { uid: "10001", page_name: "Page 1B", status: "running", percent: 35 },
    ];

    // Log không mang page_name cụ thể trong extra, nhưng có UID 10001
    const genericLog = {
      uid: "10001",
      message: "[10001] Đang điền form tạo trang",
      extra: { action: "step", percent: 70, step: "Điền form" },
    };

    const updated = processSSELog(tasks, false, genericLog);
    // Page 1A đã hoàn tất giữ nguyên
    assert.equal(updated[0].status, "completed");
    assert.equal(updated[0].percent, 100);
    assert.equal(updated[0].page_url, "https://fb.com/page1a");

    // Page 1B đang chạy nhận được cập nhật
    assert.equal(updated[1].status, "running");
    assert.equal(updated[1].percent, 70);
  });

  it("Khớp chính xác cả UID và Tên Page khi log mang rõ page_name trong chuỗi thông điệp", () => {
    const tasks = [
      { uid: "10001", page_name: "Thời Trang", status: "running", percent: 20 },
      { uid: "10001", page_name: "Mỹ Phẩm", status: "pending", percent: 0 },
    ];

    const logMsg = {
      uid: "10001",
      message: "[10001] Bắt đầu xử lý page: 'Mỹ Phẩm'",
      extra: { action: "step", page_name: "Mỹ Phẩm", percent: 15 },
    };

    const updated = processSSELog(tasks, false, logMsg);
    assert.equal(updated[1].status, "running");
    assert.equal(updated[1].percent, 15);
  });

  it("Hàng đợi động: Khi Nick 3 bốc Page 6 (trước đó tạm gán Nick 1), dòng Page 6 tự động cập nhật UID sang Nick 3", () => {
    const tasks = [
      { uid: "Acc3", page_name: "Page 3", status: "completed", percent: 100 },
      { uid: "Acc1", page_name: "Page 6", status: "pending", percent: 0, loop_round: 2 },
    ];

    const claimLog = {
      uid: "Acc3",
      message: "🎬 [Acc3] Bốc page 'Page 6' (Vòng 2)...",
      extra: { action: "claim", page_name: "Page 6", uid: "Acc3", loop_round: 2 },
    };

    const updated = processSSELog(tasks, false, claimLog);
    // Page 6 trước đây tạm gán cho Acc1, nay tự động chuyển sang Acc3!
    assert.equal(updated[1].uid, "Acc3");
    assert.equal(updated[1].page_name, "Page 6");
    assert.equal(updated[1].status, "running");
    assert.equal(updated[1].loop_round, 2);
  });
});

describe("9. Batch Lifecycle & Stats Calculation Suite", () => {
  it("Tính toán đúng tỷ lệ tiến độ và số lượng hàng đợi khi chạy đa luồng", () => {
    const taskList = [
      { uid: "10001", page_name: "P1", status: "completed" },
      { uid: "10002", page_name: "P2", status: "completed" },
      { uid: "10003", page_name: "P3", status: "running" },
      { uid: "10004", page_name: "P4", status: "pending" },
      { uid: "10005", page_name: "P5", status: "pending" },
    ];
    const active = [{ uid: "10003" }];

    const stats = computeProcessStats(taskList, active, false);
    assert.equal(stats.totalCount, 5);
    assert.equal(stats.successCount, 2);
    assert.equal(stats.runningThreadsCount, 1);
    assert.equal(stats.queuedCount, 2);
    assert.equal(stats.isAllFinished, false);
    assert.equal(stats.isProcessEnded, false);
  });

  it("Xác nhận tiến trình hoàn tất khi tất cả các task đã xong hoặc lỗi", () => {
    const taskList = [
      { uid: "10001", page_name: "P1", status: "completed" },
      { uid: "10002", page_name: "P2", status: "completed" },
      { uid: "10003", page_name: "P3", status: "failed" },
    ];

    const stats = computeProcessStats(taskList, [], false);
    assert.equal(stats.isAllFinished, true);
    assert.equal(stats.isProcessEnded, true);
    assert.equal(stats.successCount, 2);
    assert.equal(stats.failedCount, 1);
  });

  it("Xác nhận kết thúc tiến trình ngay lập tức khi người dùng bấm Dừng khẩn cấp", () => {
    const taskList = [
      { uid: "10001", page_name: "P1", status: "completed" },
      { uid: "10002", page_name: "P2", status: "running" },
      { uid: "10003", page_name: "P3", status: "pending" },
    ];

    const stats = computeProcessStats(taskList, [{ uid: "10002" }], true /* isStopped */);
    assert.equal(stats.isAllFinished, false);
    assert.equal(stats.isProcessEnded, true);
  });
});
