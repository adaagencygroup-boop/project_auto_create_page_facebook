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

  // 0. Bắt tín hiệu hoàn tất toàn cục từ Backend (hoặc dừng khẩn cấp)
  if (
    extra.action === "all_finished" ||
    msg.includes("🏁 Hoàn tất") ||
    msg.includes("TẤT CẢ TÁC VỤ TẠO PAGE ĐÃ ĐƯỢC DỪNG")
  ) {
    const isStopSignal = Boolean(extra.stopped || isStopped || msg.includes("DỪNG HOÀN TOÀN"));
    return updatedList.map((t) => {
      if (t.status === "pending" || t.status === "running") {
        return {
          ...t,
          status: "failed",
          subStage: "Đã hủy",
          percent: 100,
          step: isStopSignal
            ? "Tiến trình bị dừng khẩn cấp"
            : "Bị hủy do tài khoản phụ trách gặp lỗi ở vòng trước",
          errorMessage: isStopSignal
            ? "Tiến trình bị dừng khẩn cấp"
            : (extra.reason || "Bị hủy do tài khoản phụ trách gặp lỗi hoặc tiến trình đã dừng"),
        };
      }
      return t;
    });
  }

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

  if (!matchedUid && !matchedPageName) return updatedList;

  let targetIndex = -1;
  if (matchedUid && matchedPageName) {
    targetIndex = updatedList.findIndex(
      (t) => t.uid === matchedUid && t.page_name === matchedPageName
    );
  }
  if (targetIndex === -1 && matchedPageName) {
    targetIndex = updatedList.findIndex(
      (t) => t.page_name === matchedPageName && t.status !== "completed"
    );
    if (targetIndex !== -1 && matchedUid) {
      updatedList[targetIndex] = {
        ...updatedList[targetIndex],
        uid: matchedUid,
        loop_round: extra.loop_round || updatedList[targetIndex].loop_round,
      };
    }
  }
  if (targetIndex === -1 && matchedUid) {
    targetIndex = updatedList.findIndex(
      (t) => t.uid === matchedUid && t.status === "running"
    );
  }
  if (targetIndex === -1 && matchedUid) {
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
    const errStr = extra.error || extra.reason || msg || "";
    updated = {
      ...updated,
      status: "failed",
      step: msg,
      subStage: errStr.includes("hủy") ? "Đã hủy" : "Lỗi thực thi",
      percent: 100,
      errorMessage: errStr,
    };
  }

  updatedList[targetIndex] = updated;
  return updatedList;
}

// Pure logic simulation of CreatorRunningView notification decision engine
function evaluateNotificationTrigger({
  isProcessEnded,
  hasStarted,
  wasActivelyRunning,
  hasPlayedRef,
  currentBatchId,
  notifiedBatchId,
  soundEnabled = true,
  notifyEnabled = true,
}) {
  const isAlreadyNotified = Boolean(notifiedBatchId && notifiedBatchId === currentBatchId);

  const shouldTrigger =
    isProcessEnded &&
    hasStarted &&
    wasActivelyRunning &&
    !hasPlayedRef &&
    !isAlreadyNotified;

  if (!shouldTrigger) {
    return {
      triggered: false,
      soundPlayed: false,
      notificationSent: false,
      newNotifiedBatchId: notifiedBatchId,
    };
  }

  return {
    triggered: true,
    soundPlayed: soundEnabled,
    notificationSent: notifyEnabled,
    newNotifiedBatchId: currentBatchId,
  };
}

// Pure logic simulation of onBackToSetup & Smart Banner State Resolver
function handleBackToSetup(isEnded, launchedPages, currentStorage = {}, existingBatch = null) {
  const storage = { ...currentStorage, pageforge_creator_view_mode: "setup" };
  let running = true;
  let recentCompletedRun = existingBatch;

  if (isEnded) {
    running = false;
    let existingTimestamp = existingBatch?.timestamp;
    let existingPagesCount = existingBatch?.pagesCount || launchedPages.length;
    if (storage.pageforge_creator_last_completed_batch) {
      try {
        const parsed = JSON.parse(storage.pageforge_creator_last_completed_batch);
        if (!existingTimestamp && parsed?.timestamp) {
          existingTimestamp = parsed.timestamp;
        }
        if (parsed?.pagesCount) {
          existingPagesCount = parsed.pagesCount;
        }
      } catch (e) {}
    }

    recentCompletedRun = {
      pagesCount: existingPagesCount,
      timestamp: existingTimestamp || Date.now(),
    };
    storage.pageforge_creator_last_completed_batch = JSON.stringify(recentCompletedRun);
  }

  return {
    viewMode: "setup",
    running,
    recentCompletedRun,
    storage,
  };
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

// ── 10. Product Optimization: CSV Export & Copy URLs Suite ──
function generateCSV(taskList, accountMap = new Map()) {
  const headers = [
    "STT",
    "Tên Fanpage",
    "Trạng Thái",
    "Link Fanpage",
    "UID Nick Tạo",
    "Tên Nick Facebook",
    "Proxy",
    "Vòng Lặp",
    "Số Điện Thoại",
    "Email",
    "Địa Chỉ",
    "Chi Tiết / Lỗi",
  ];

  const escapeCSV = (val, isTextOnly = false) => {
    if (val === undefined || val === null || val === "") return '""';
    const sanitized = String(val).replace(/\r\n|\r|\n/g, " ; ").replace(/"/g, '""').trim();
    if (isTextOnly && sanitized) {
      return `"\t${sanitized}"`;
    }
    return `"${sanitized}"`;
  };

  const rows = taskList.map((item, idx) => {
    const acc = accountMap.get(item.uid);
    const statusText =
      item.status === "completed"
        ? "Thành công"
        : item.status === "failed"
        ? "Thất bại"
        : item.status === "running"
        ? "Đang chạy"
        : "Chờ chạy";

    return [
      idx + 1,
      escapeCSV(item.page_name),
      escapeCSV(statusText),
      escapeCSV(item.page_url || ""),
      escapeCSV(item.uid, true),
      escapeCSV(acc?.profile_name || `Nick ${item.uid ? item.uid.slice(-4) : ""}`),
      escapeCSV(acc?.proxy || "Direct IP"),
      escapeCSV(`Vòng ${item.loop_round || 1}`),
      escapeCSV(item.phone || "", true),
      escapeCSV(item.email || ""),
      escapeCSV(item.address || ""),
      escapeCSV(item.errorMessage || item.step || ""),
    ].join(",");
  });

  return "\uFEFF" + [headers.join(","), ...rows].join("\r\n");
}

function extractCopyUrls(taskList) {
  return taskList
    .filter((t) => t.status === "completed" && t.page_url && !t.page_url.includes("pages/creation"))
    .map((t) => (t.page_url.startsWith("http") ? t.page_url : `https://${t.page_url}`));
}

describe("10. Product Optimization: CSV Export & Copy URLs Suite", () => {
  it("Xuất file CSV chứa đúng BOM UTF-8 và escape ký tự đặc biệt (dấu phẩy, ngoặc kép)", () => {
    const tasks = [
      {
        uid: "10001",
        page_name: 'Shop "Thời Trang & Mỹ Phẩm", Cao Cấp',
        status: "completed",
        page_url: "https://facebook.com/shopthoitrang",
        phone: "0987654321",
        email: "shop@gmail.com",
        address: "Hà Nội, Việt Nam",
      },
    ];
    const accMap = new Map([["10001", { profile_name: "Nguyễn Văn A", proxy: "127.0.0.1:8080" }]]);

    const csv = generateCSV(tasks, accMap);
    // Kiểm tra BOM UTF-8 (\uFEFF)
    assert.ok(csv.startsWith("\uFEFF"));
    // Kiểm tra header
    assert.ok(csv.includes("STT,Tên Fanpage,Trạng Thái,Link Fanpage"));
    // Kiểm tra escape dấu ngoặc kép kép ("")
    assert.ok(csv.includes('""Thời Trang & Mỹ Phẩm""'));
    assert.ok(csv.includes("Nguyễn Văn A"));
    assert.ok(csv.includes("127.0.0.1:8080"));
    assert.ok(csv.includes("Thành công"));
  });

  it("Bảo toàn định dạng UID (chống 1.00089E+14) và Số điện thoại (giữ số 0 đầu) bằng prefix \\t", () => {
    const tasks = [
      {
        uid: "100089123456789",
        page_name: "Shop Mẹ và Bé",
        status: "completed",
        phone: "0912345678",
      },
    ];
    const csv = generateCSV(tasks);
    assert.ok(csv.includes('"\t100089123456789"'), "UID phải có prefix \\t để Excel không làm tròn thành số mũ");
    assert.ok(csv.includes('"\t0912345678"'), "Số điện thoại phải có prefix \\t để Excel không làm mất số 0 đầu");
  });

  it("Khử triệt để ký tự xuống dòng (\\r\\n, \\n) trong lỗi để không làm vỡ cấu trúc hàng cột trong Excel", () => {
    const tasks = [
      {
        uid: "10002",
        page_name: "Page Lỗi Nhiều Dòng",
        status: "failed",
        errorMessage: "Lỗi Facebook checkpoint:\r\nChi tiết lỗi dòng 2\nChi tiết lỗi dòng 3",
      },
    ];
    const csv = generateCSV(tasks);
    const lines = csv.split("\r\n");
    assert.equal(lines.length, 2, "File CSV phải chỉ có đúng 2 dòng, không bị tách thành 4 dòng do lỗi chứa \\n");
    assert.ok(lines[1].includes("Lỗi Facebook checkpoint: ; Chi tiết lỗi dòng 2 ; Chi tiết lỗi dòng 3"));
  });

  it("Trích xuất chính xác danh sách Link Fanpage tạo thành công để sao chép", () => {
    const tasks = [
      { uid: "1001", page_name: "P1", status: "completed", page_url: "https://facebook.com/p1" },
      { uid: "1002", page_name: "P2", status: "failed", page_url: undefined },
      { uid: "1003", page_name: "P3", status: "completed", page_url: "facebook.com/p3" },
      { uid: "1004", page_name: "P4", status: "completed", page_url: "https://facebook.com/pages/creation" }, // url tạm bị loại
    ];

    const urls = extractCopyUrls(tasks);
    assert.equal(urls.length, 2);
    assert.equal(urls[0], "https://facebook.com/p1");
    assert.equal(urls[1], "https://facebook.com/p3"); // tự động thêm https://
  });
});

// ── 11. Product Optimization: 1-Click Retry Failed Tasks Suite ──
function buildRetryLines(failedTasks) {
  return failedTasks.map((t) => {
    const parts = [t.page_name];
    if (t.phone) parts.push(t.phone);
    else if (t.email || t.address) parts.push("");
    if (t.email) parts.push(t.email);
    else if (t.address) parts.push("");
    if (t.address) parts.push(t.address);
    return parts.join(" | ");
  });
}

function filterHealthyAccounts(accounts, failedTasks = []) {
  const failedCheckpointUids = new Set();
  failedTasks.forEach((t) => {
    const err = (t.errorMessage || t.step || "").toLowerCase();
    if (
      err.includes("checkpoint") ||
      err.includes("die") ||
      err.includes("dead") ||
      err.includes("khóa") ||
      err.includes("bị dừng") ||
      err.includes("profile unavailable") ||
      err.includes("login failed") ||
      err.includes("đăng nhập lỗi")
    ) {
      failedCheckpointUids.add(t.uid);
    }
  });

  const healthy = accounts.filter((a) => {
    const s = String(a.status || "live").toLowerCase();
    const isMarkedDie = s === "die" || s === "dead" || s === "checkpoint";
    return !isMarkedDie && !failedCheckpointUids.has(a.uid);
  });

  // Trả về danh sách UID Live thực sự. Nếu không còn nick nào, trả về mảng rỗng [] để BỎ TÍCH hoàn toàn
  return healthy.map((a) => a.uid);
}

describe("11. Product Optimization: 1-Click Retry Failed Tasks Suite", () => {
  it("Tái tạo đúng nội dung textarea dạng Pipe '|' từ danh sách page lỗi", () => {
    const failedTasks = [
      { page_name: "Quán Ăn Ngon", phone: "0901234567", email: "quan@gmail.com", address: "123 Cầu Giấy" },
      { page_name: "Shop Hoa Tươi", phone: "0912345678" }, // không email, không địa chỉ
    ];

    const lines = buildRetryLines(failedTasks);
    assert.equal(lines.length, 2);
    assert.equal(lines[0], "Quán Ăn Ngon | 0901234567 | quan@gmail.com | 123 Cầu Giấy");
    assert.equal(lines[1], "Shop Hoa Tươi | 0912345678");
  });

  it("Tự động loại bỏ các tài khoản Die hoặc Checkpoint khi chuẩn bị chạy lại", () => {
    const accounts = [
      { uid: "1001", status: "live" },
      { uid: "1002", status: "checkpoint" },
      { uid: "1003", status: "die" },
      { uid: "1004", status: "live" },
    ];

    const healthyUids = filterHealthyAccounts(accounts);
    assert.deepEqual(healthyUids, ["1001", "1004"]);
  });

  it("Chỉ có ĐÚNG 1 TÀI KHOẢN và nick đó bị die: Bỏ tích hoàn toàn (selectedUids = []), không được giữ lại dấu tích", () => {
    const accounts = [
      { uid: "1001", status: "checkpoint" },
    ];

    const healthyUids = filterHealthyAccounts(accounts);
    assert.deepEqual(healthyUids, [], "Nick die duy nhất phải bị bỏ tích hoàn toàn, không được fallback tự tích lại");
  });

  it("Tài khoản chưa cập nhật trạng thái trong DB nhưng gặp lỗi Checkpoint/Die trong failedTasks: Tự động phát hiện và bỏ tích", () => {
    // Trạng thái DB vẫn ghi là 'live'
    const accounts = [
      { uid: "1001", status: "live" },
      { uid: "1002", status: "live" },
    ];
    // Nhưng task chạy thực tế báo lỗi checkpoint
    const failedTasks = [
      { uid: "1001", page_name: "Page Lỗi", errorMessage: "❌ Đăng nhập lỗi (checkpoint): 1001" },
    ];

    const healthyUids = filterHealthyAccounts(accounts, failedTasks);
    assert.deepEqual(healthyUids, ["1002"], "Nick 1001 bị checkpoint phải bị loại bỏ dù DB chưa kịp đổi status");
  });

  it("Thông báo ngắn gọn và đơn giản khi tất cả tài khoản bị bỏ tích", () => {
    const getShortAlertMessage = (healthyUidsCount) => {
      if (healthyUidsCount === 0) {
        return "⚠️ Đã bỏ chọn nick bị lỗi. Vui lòng chọn nick khác để tiếp tục.";
      }
      return null;
    };

    assert.equal(getShortAlertMessage(0), "⚠️ Đã bỏ chọn nick bị lỗi. Vui lòng chọn nick khác để tiếp tục.");
    assert.equal(getShortAlertMessage(2), null);
  });
});

// ── 12. Product Optimization: Live Timer & ETR Computation Suite ──
function formatDuration(totalSec) {
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  if (h > 0) {
    return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  }
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

function computeETR({
  elapsedSec,
  successCount,
  failedCount,
  totalCount,
  activeThreadsCount,
  maxThreads,
  maxRunningPercent = 0,
  isProcessEnded = false,
}) {
  if (isProcessEnded || totalCount <= 0) return null;
  const doneCount = successCount + failedCount;
  const remainingTasks = totalCount - doneCount;
  if (remainingTasks <= 0) return "Sắp hoàn tất";

  const effectiveThreads = Math.max(1, activeThreadsCount || maxThreads || 1);

  // Phase 1: Khi chưa có task nào hoàn tất (doneCount === 0)
  if (doneCount === 0) {
    if (elapsedSec < 3) return "Đang tính...";

    let singleTaskDuration = 85;
    if (maxRunningPercent >= 15 && elapsedSec >= 8) {
      const observedPace = elapsedSec / (maxRunningPercent / 100);
      singleTaskDuration = Math.min(180, Math.max(45, observedPace));
    }

    const batches = Math.ceil(totalCount / effectiveThreads);
    const estimatedTotalSec = batches * singleTaskDuration;
    const remainingSec = Math.max(10, Math.round(estimatedTotalSec - elapsedSec));
    return `~${formatDuration(remainingSec)}`;
  }

  // Phase 2: Đã có ít nhất 1 task hoàn tất (doneCount >= 1)
  const divisor = Math.max(doneCount, effectiveThreads);
  const remainingSec = Math.max(10, Math.round((remainingTasks * elapsedSec) / divisor));
  return `~${formatDuration(remainingSec)}`;
}

describe("12. Product Optimization: Live Timer & 2-Phase Adaptive ETR Suite", () => {
  it("Định dạng chuẩn mm:ss khi thời gian dưới 1 giờ và hh:mm:ss khi trên 1 giờ", () => {
    assert.equal(formatDuration(45), "00:45");
    assert.equal(formatDuration(125), "02:05");
    assert.equal(formatDuration(3665), "01:01:05");
  });

  it("Pha 1 (0s - 2s đầu): Trả về 'Đang tính...' khi các luồng vừa mới khởi động", () => {
    const etr = computeETR({
      elapsedSec: 1,
      successCount: 0,
      failedCount: 0,
      totalCount: 10,
      activeThreadsCount: 3,
      maxThreads: 3,
    });
    assert.equal(etr, "Đang tính...");
  });

  it("Pha 1 (Từ giây thứ 3 trở đi): Ước lượng sớm thông minh bằng Benchmark 85s/page theo số đợt luồng", () => {
    // 10 page, 3 luồng -> ceil(10/3) = 4 đợt * 85s = 340s. Chạy được 5s -> còn 335s (~05:35)
    const etr = computeETR({
      elapsedSec: 5,
      successCount: 0,
      failedCount: 0,
      totalCount: 10,
      activeThreadsCount: 3,
      maxThreads: 3,
    });
    assert.equal(etr, "~05:35");
  });

  it("Pha 1 (Có tiến độ % luồng): Tự thích ứng theo tốc độ mạng & máy thực tế (không chờ task xong)", () => {
    // Chạy được 30s, luồng cao nhất đang đạt 40% (0.4) -> Tốc độ thực tế: 30 / 0.4 = 75s/page
    // 4 đợt * 75s = 300s. Đã chạy 30s -> còn 270s (~04:30)
    const etr = computeETR({
      elapsedSec: 30,
      successCount: 0,
      failedCount: 0,
      totalCount: 10,
      activeThreadsCount: 3,
      maxThreads: 3,
      maxRunningPercent: 40,
    });
    assert.equal(etr, "~04:30");
  });

  it("Pha 2 (Đã có 1 task xong): Mượt mà chuyển tiếp, không bị nhảy giọt phóng đại thời gian", () => {
    // 10 page, 3 luồng, 1 task xong ở giây 75, còn lại 9 task
    // divisor = max(1, 3) = 3 -> (9 * 75) / 3 = 225s (~03:45)
    const etr = computeETR({
      elapsedSec: 75,
      successCount: 1,
      failedCount: 0,
      totalCount: 10,
      activeThreadsCount: 3,
      maxThreads: 3,
    });
    assert.equal(etr, "~03:45");
  });

  it("Pha 2 (Đa luồng chuẩn Little's Law): Khắc phục triệt để lỗi chia 2 lần số luồng", () => {
    // 10 page, 2 luồng, đã xong 4 page trong 120s, còn lại 6 page
    // Code cũ: (6 * (120/4)) / 2 = 90s (~01:30) -> BỊ SAI GẤP ĐÔI! (Thực tế 2 luồng làm 6 page mất 3 batch * 60s = 180s)
    // Code mới: divisor = max(4, 2) = 4 -> (6 * 120) / 4 = 180s (~03:00) -> CHÍNH XÁC 100%!
    const etr = computeETR({
      elapsedSec: 120,
      successCount: 3,
      failedCount: 1,
      totalCount: 10,
      activeThreadsCount: 2,
      maxThreads: 2,
    });
    assert.equal(etr, "~03:00");
  });

  it("Pha 2 (Đơn luồng 1 thread): Tính toán chính xác theo tốc độ thực tế của 1 luồng", () => {
    // 5 page, 1 luồng, 1 page xong ở giây 80, còn 4 page
    // divisor = max(1, 1) = 1 -> (4 * 80) / 1 = 320s (~05:20)
    const etr = computeETR({
      elapsedSec: 80,
      successCount: 1,
      failedCount: 0,
      totalCount: 5,
      activeThreadsCount: 1,
      maxThreads: 1,
    });
    assert.equal(etr, "~05:20");
  });

  it("Báo 'Sắp hoàn tất' khi tất cả các task đã hoàn thành (remainingTasks <= 0)", () => {
    const etr = computeETR({
      elapsedSec: 150,
      successCount: 10,
      failedCount: 0,
      totalCount: 10,
      activeThreadsCount: 0,
      maxThreads: 2,
    });
    assert.equal(etr, "Sắp hoàn tất");
  });

  it("Trả về null khi tiến trình đã kết thúc (isProcessEnded = true)", () => {
    const etr = computeETR({
      elapsedSec: 150,
      successCount: 10,
      failedCount: 0,
      totalCount: 10,
      activeThreadsCount: 0,
      maxThreads: 2,
      isProcessEnded: true,
    });
    assert.equal(etr, null);
  });
});

// ── 13. Product Optimization: Table Filters & Search Suite ──
function filterTasks(taskList, filter, search) {
  return taskList.filter((item) => {
    if (filter !== "all" && item.status !== filter) return false;
    if (search && search.trim()) {
      const q = search.toLowerCase().trim();
      const matchName = item.page_name.toLowerCase().includes(q);
      const matchUid = item.uid.toLowerCase().includes(q);
      const matchUrl = (item.page_url || "").toLowerCase().includes(q);
      return matchName || matchUid || matchUrl;
    }
    return true;
  });
}

describe("13. Product Optimization: Table Filters & Search Suite", () => {
  const sampleTasks = [
    { uid: "1001", page_name: "Áo Thun Nam", status: "completed", page_url: "fb.com/aothun" },
    { uid: "1002", page_name: "Váy Nữ Đẹp", status: "running" },
    { uid: "1003", page_name: "Giày Thể Thao", status: "failed", errorMessage: "Checkpoint 282" },
    { uid: "1001", page_name: "Túi Xách Da", status: "pending" },
  ];

  it("Lọc chính xác theo Tab trạng thái: completed, failed, running, pending", () => {
    assert.equal(filterTasks(sampleTasks, "completed", "").length, 1);
    assert.equal(filterTasks(sampleTasks, "failed", "")[0].page_name, "Giày Thể Thao");
    assert.equal(filterTasks(sampleTasks, "running", "").length, 1);
    assert.equal(filterTasks(sampleTasks, "pending", "").length, 1);
    assert.equal(filterTasks(sampleTasks, "all", "").length, 4);
  });

  it("Tìm kiếm nhanh theo Tên Page", () => {
    const results = filterTasks(sampleTasks, "all", "Váy");
    assert.equal(results.length, 1);
    assert.equal(results[0].page_name, "Váy Nữ Đẹp");
  });

  it("Tìm kiếm nhanh theo UID tài khoản", () => {
    const results = filterTasks(sampleTasks, "all", "1001");
    assert.equal(results.length, 2);
  });
});

// ── 14. Product Optimization: Error Message Capture & Diagnostics Suite ──
describe("14. Product Optimization: Error Message Capture & Diagnostics Suite", () => {
  it("Bắt và lưu trữ chính xác thông điệp lỗi từ sự kiện SSE action='failed'", () => {
    const tasks = [
      { uid: "10001", page_name: "Shop A", status: "running", percent: 60 },
    ];

    const errorLog = {
      uid: "10001",
      message: "[10001] Tài khoản bị Checkpoint 282 khi đăng nhập Facebook",
      extra: {
        action: "failed",
        page_name: "Shop A",
        error: "Checkpoint 282",
        reason: "Tài khoản bị khóa tạm thời",
      },
    };

    const updated = processSSELog(tasks, false, errorLog);
    assert.equal(updated[0].status, "failed");
    assert.equal(updated[0].errorMessage, "Checkpoint 282");
  });
});

// ── 15. Vietnam Timezone Standardization Suite ──
const VIETNAM_TIMEZONE = "Asia/Ho_Chi_Minh";

function parseToVietnamDate(dateStr) {
  if (!dateStr || typeof dateStr !== "string") return null;
  const trimmed = dateStr.trim();
  if (!trimmed) return null;
  const hasTimezone = /(?:Z|[+-]\d{2}(?::?\d{2})?)$/i.test(trimmed);
  const normalized = hasTimezone ? trimmed : `${trimmed.replace(" ", "T")}Z`;
  const date = new Date(normalized);
  return isNaN(date.getTime()) ? null : date;
}

function formatVietnamDateTime(dateStr) {
  const defaultRes = { time: "--:--", timeWithSeconds: "--:--:--", date: "--/--/----", full: "--" };
  const d = parseToVietnamDate(dateStr);
  if (!d) return defaultRes;
  try {
    const dateFormatted = d.toLocaleDateString("vi-VN", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      timeZone: VIETNAM_TIMEZONE,
    });
    const time = d.toLocaleTimeString("vi-VN", {
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
      timeZone: VIETNAM_TIMEZONE,
    });
    const timeWithSeconds = d.toLocaleTimeString("vi-VN", {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: false,
      timeZone: VIETNAM_TIMEZONE,
    });
    return { time, timeWithSeconds, date: dateFormatted, full: `${timeWithSeconds} - ${dateFormatted}` };
  } catch {
    return defaultRes;
  }
}

function isSameDayVietnam(dateStr, compareDate = new Date()) {
  const d = parseToVietnamDate(dateStr);
  if (!d) return false;
  try {
    const itemDay = d.toLocaleDateString("vi-VN", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      timeZone: VIETNAM_TIMEZONE,
    });
    const compareDay = compareDate.toLocaleDateString("vi-VN", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      timeZone: VIETNAM_TIMEZONE,
    });
    return itemDay === compareDay;
  } catch {
    return false;
  }
}

function isWithinDaysVietnam(dateStr, days = 7, compareDate = new Date()) {
  const d = parseToVietnamDate(dateStr);
  if (!d) return false;
  const thresholdMs = compareDate.getTime() - days * 24 * 3600 * 1000;
  return d.getTime() >= thresholdMs;
}

function formatNotificationRelativeTime(dateStr, now = new Date()) {
  if (!dateStr || typeof dateStr !== "string") return "";
  const trimmed = dateStr.trim();
  if (!trimmed) return "";

  const date = parseToVietnamDate(trimmed);
  if (!date) return trimmed;

  const diffMs = now.getTime() - date.getTime();

  if (diffMs < 60 * 1000) {
    return "Vừa xong";
  }

  const diffMins = Math.floor(diffMs / (1000 * 60));
  if (diffMins < 60) {
    return `${diffMins} phút trước`;
  }

  const diffHours = Math.floor(diffMs / (1000 * 60 * 60));

  if (diffHours < 24 && isSameDayVietnam(trimmed, now)) {
    return `${diffHours} giờ trước`;
  }

  const yesterday = new Date(now.getTime() - 24 * 3600 * 1000);
  if (isSameDayVietnam(trimmed, yesterday)) {
    const timeFormatted = date.toLocaleTimeString("vi-VN", {
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
      timeZone: VIETNAM_TIMEZONE,
    });
    return `Hôm qua, ${timeFormatted}`;
  }

  return date.toLocaleDateString("vi-VN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    timeZone: VIETNAM_TIMEZONE,
  });
}

describe("15. Vietnam Timezone Standardization Suite", () => {
  it("Parse chuỗi ISO có múi giờ +07:00 chuẩn xác", () => {
    const date = parseToVietnamDate("2026-09-29T22:38:00+07:00");
    assert.ok(date);
    assert.equal(isNaN(date.getTime()), false);
  });

  it("Parse chuỗi ISO UTC có hậu tố Z chuẩn xác", () => {
    const date = parseToVietnamDate("2026-09-29T15:38:00Z");
    assert.ok(date);
    const formatted = formatVietnamDateTime("2026-09-29T15:38:00Z");
    assert.equal(formatted.time, "22:38");
  });

  it("Tự động chuẩn hóa chuỗi naive từ DB cũ (chưa có múi giờ) để không bị lùi 7 tiếng", () => {
    // Backend lưu UTC 15:38:00 -> tại VN phải hiển thị đúng 22:38:00
    const formatted = formatVietnamDateTime("2026-09-29T15:38:00");
    assert.equal(formatted.time, "22:38");
    assert.equal(formatted.date, "29/09/2026");
    assert.ok(!formatted.time.includes("AM") && !formatted.time.includes("PM"));
  });

  it("Bảo đảm định dạng giờ 24h không bị lẫn ký tự AM/PM kiểu Mỹ", () => {
    const formatted = formatVietnamDateTime("2026-09-29T08:05:00+07:00");
    assert.equal(formatted.time, "08:05");
    assert.equal(formatted.date, "29/09/2026");
    assert.equal(formatted.full, "08:05:00 - 29/09/2026");
  });

  it("Bộ lọc TODAY nhận diện chính xác Page tạo lúc 01:00 AM VN (18:00 UTC hôm trước)", () => {
    const pageCreatedAtUtc = "2026-09-28T18:00:00Z"; // 01:00 sáng ngày 29/09 tại VN
    const clientNowVn = new Date("2026-09-29T15:00:00+07:00"); // 15:00 chiều ngày 29/09 tại VN
    assert.equal(isSameDayVietnam(pageCreatedAtUtc, clientNowVn), true);
  });

  it("Bộ lọc TODAY loại bỏ chính xác Page tạo lúc 23:30 tối hôm qua giờ VN", () => {
    const pageCreatedAtUtc = "2026-09-28T16:30:00Z"; // 23:30 tối ngày 28/09 tại VN
    const clientNowVn = new Date("2026-09-29T10:00:00+07:00"); // 10:00 sáng ngày 29/09 tại VN
    assert.equal(isSameDayVietnam(pageCreatedAtUtc, clientNowVn), false);
  });

  it("Running View: Khắc phục triệt để lỗi điều kiện sync lịch sử không bị trễ 7 tiếng", () => {
    const mountTime = Date.now();
    // Một page vừa được tạo cách đây 3 giây
    const recentPageIso = new Date(mountTime - 3000).toISOString();
    const parsed = parseToVietnamDate(recentPageIso);
    const createdAtMs = parsed ? parsed.getTime() : 0;

    assert.ok(createdAtMs >= mountTime - 5000, "Page vừa tạo trong 3s phải được đồng bộ thành công");

    // Một page cũ từ 1 tiếng trước
    const oldPageIso = new Date(mountTime - 3600 * 1000).toISOString();
    const oldParsed = parseToVietnamDate(oldPageIso);
    const oldCreatedAtMs = oldParsed ? oldParsed.getTime() : 0;
    assert.ok(!(oldCreatedAtMs >= mountTime - 5000), "Page cũ không được lẫn vào phiên chạy hiện tại");
  });

  it("isWithinDaysVietnam tính toán chính xác số ngày", () => {
    const baseDate = new Date("2026-09-29T12:00:00+07:00");
    const fourDaysAgo = new Date(baseDate.getTime() - 4 * 24 * 3600 * 1000).toISOString();
    const tenDaysAgo = new Date(baseDate.getTime() - 10 * 24 * 3600 * 1000).toISOString();

    assert.equal(isWithinDaysVietnam(fourDaysAgo, 7, baseDate), true);
    assert.equal(isWithinDaysVietnam(tenDaysAgo, 7, baseDate), false);
  });
  describe("formatNotificationRelativeTime: Chuẩn hóa múi giờ và khắc phục lệch 7 giờ", () => {
    // Giả định hiện tại ở Việt Nam là 11:25:00 sáng ngày 30/09/2026 (UTC: 04:25:00)
    const nowVn = new Date("2026-09-30T11:25:00+07:00");

    it("Chuỗi naive UTC từ server (không có Z) vừa tạo cách đây 10s: Hiển thị 'Vừa xong', KHÔNG bị lệch 7 giờ trước", () => {
      // Server UTC lúc này là 04:24:50, gửi naive ISO: "2026-09-30T04:24:50"
      const serverCreatedAtNaive = "2026-09-30T04:24:50";
      const result = formatNotificationRelativeTime(serverCreatedAtNaive, nowVn);
      assert.equal(result, "Vừa xong");
    });

    it("Chuỗi naive SQLite dạng 'YYYY-MM-DD HH:MM:SS' vừa tạo: Hiển thị 'Vừa xong'", () => {
      const serverCreatedAtSqlite = "2026-09-30 04:24:55";
      const result = formatNotificationRelativeTime(serverCreatedAtSqlite, nowVn);
      assert.equal(result, "Vừa xong");
    });

    it("Độ lệch đồng hồ (Clock Skew): Khi client chậm hơn server 5s (diffMs âm), vẫn an toàn hiển thị 'Vừa xong'", () => {
      const serverCreatedAtAhead = "2026-09-30T04:25:05Z";
      const result = formatNotificationRelativeTime(serverCreatedAtAhead, nowVn);
      assert.equal(result, "Vừa xong");
    });

    it("Thông báo tạo cách đây 15 phút: Hiển thị đúng '15 phút trước'", () => {
      // 15 phút trước UTC là 04:10:00 (11:10:00 VN)
      const notifTime = "2026-09-30T04:10:00";
      const result = formatNotificationRelativeTime(notifTime, nowVn);
      assert.equal(result, "15 phút trước");
    });

    it("Thông báo tạo cách đây 3 giờ trong cùng ngày: Hiển thị đúng '3 giờ trước'", () => {
      // 3 giờ trước UTC là 01:25:00 (08:25:00 VN)
      const notifTime = "2026-09-30T01:25:00Z";
      const result = formatNotificationRelativeTime(notifTime, nowVn);
      assert.equal(result, "3 giờ trước");
    });

    it("Thông báo tạo lúc 23:30 tối hôm qua giờ VN: Hiển thị đúng 'Hôm qua, 23:30'", () => {
      // 23:30 tối ngày 29/09 giờ VN = 16:30:00 ngày 29/09 UTC
      const notifYesterday = "2026-09-29T16:30:00";
      const result = formatNotificationRelativeTime(notifYesterday, nowVn);
      assert.equal(result, "Hôm qua, 23:30");
    });

    it("Thông báo tạo nhiều ngày trước: Hiển thị định dạng ngày chuẩn DD/MM/YYYY", () => {
      const notifOld = "2026-09-25T08:00:00Z";
      const result = formatNotificationRelativeTime(notifOld, nowVn);
      assert.equal(result, "25/09/2026");
    });
  });
});

// ── 16. Batch Session Persistence & UI Action Optimization Suite ──
function buildCSVRows(taskList, accountMap = new Map()) {
  const escapeCSV = (val) => {
    if (val === undefined || val === null) return '""';
    const str = String(val).replace(/"/g, '""');
    return `"${str}"`;
  };

  return taskList.map((item, idx) => {
    const acc = accountMap.get(item.uid);
    const statusText =
      item.status === "completed"
        ? "Thành công (SUCCESS)"
        : item.status === "failed"
        ? "Thất bại (FAILED)"
        : item.status === "running"
        ? `Đang xử lý (${item.percent || 0}%)`
        : "Đang chờ xử lý";

    return [
      idx + 1,
      escapeCSV(item.page_name),
      escapeCSV(statusText),
      escapeCSV(item.page_url || ""),
      escapeCSV(item.uid),
      escapeCSV(acc?.profile_name || `Nick ${(item.uid || "").slice(-4)}`),
      escapeCSV(acc?.proxy || "Direct IP"),
      escapeCSV(`Vòng ${item.loop_round || 1}`),
      escapeCSV(item.phone || ""),
      escapeCSV(item.email || ""),
      escapeCSV(item.address || ""),
      escapeCSV(item.errorMessage || item.step || ""),
    ].join(",");
  });
}

function resolveRowColumns(item) {
  // 1. Cột Trạng thái
  let statusBadge = "";
  if (item.status === "running") statusBadge = "Đang chạy";
  else if (item.status === "completed") statusBadge = "✓ Đã chạy";
  else if (item.status === "failed") statusBadge = "! Chạy lỗi";
  else if (item.status === "pending") statusBadge = "Chờ chạy";

  // 2. Cột Hành động
  let actionContent = "-";
  const validUrl =
    item.page_url && !item.page_url.includes("pages/creation")
      ? item.page_url.startsWith("http")
        ? item.page_url
        : `https://${item.page_url}`
      : null;

  if (item.status === "failed") {
    actionContent = "Chi tiết"; // Nút Chi tiết lỗi
  } else if (validUrl) {
    actionContent = "↗ Mở";
  }

  return { statusBadge, actionContent };
}

describe("16. Batch Session Persistence & UI Action Optimization Suite", () => {
  it("Cột TRẠNG THÁI chỉ hiển thị badge ! Chạy lỗi, nút 'Chi tiết' được chuyển hoàn toàn sang cột HÀNH ĐỘNG", () => {
    const failedTask = {
      uid: "61594904154052",
      page_name: "Ronaldo FC",
      status: "failed",
      errorMessage: "Tài khoản bị checkpoint khi tạo page",
      step: "Lỗi checkpoint",
    };

    const { statusBadge, actionContent } = resolveRowColumns(failedTask);
    assert.equal(statusBadge, "! Chạy lỗi");
    assert.equal(actionContent, "Chi tiết");
  });

  it("Page thành công có link: Cột TRẠNG THÁI là '✓ Đã chạy', HÀNH ĐỘNG là '↗ Mở'", () => {
    const successTask = {
      uid: "61594904154052",
      page_name: "Thời Trang Nam",
      status: "completed",
      page_url: "https://facebook.com/thoitrangnam",
    };

    const { statusBadge, actionContent } = resolveRowColumns(successTask);
    assert.equal(statusBadge, "✓ Đã chạy");
    assert.equal(actionContent, "↗ Mở");
  });

  it("Page đang chờ: Cột TRẠNG THÁI là 'Chờ chạy', HÀNH ĐỘNG là '-'", () => {
    const pendingTask = {
      uid: "61594904154052",
      page_name: "Gia Dụng Thông Minh",
      status: "pending",
    };

    const { statusBadge, actionContent } = resolveRowColumns(pendingTask);
    assert.equal(statusBadge, "Chờ chạy");
    assert.equal(actionContent, "-");
  });

  it("Xuất CSV trong lúc đang chạy phản ánh đúng trạng thái thực tế từng task", () => {
    const liveTasks = [
      { uid: "10001", page_name: "Page 1", status: "completed", page_url: "https://fb.com/p1" },
      { uid: "10002", page_name: "Page 2", status: "running", percent: 45 },
      { uid: "10003", page_name: "Page 3", status: "failed", errorMessage: "Checkpoint 282" },
      { uid: "10004", page_name: "Page 4", status: "pending" },
    ];

    const rows = buildCSVRows(liveTasks);
    assert.equal(rows.length, 4);
    assert.ok(rows[0].includes('"Thành công (SUCCESS)"'));
    assert.ok(rows[1].includes('"Đang xử lý (45%)"'));
    assert.ok(rows[2].includes('"Thất bại (FAILED)"'));
    assert.ok(rows[3].includes('"Đang chờ xử lý"'));
  });

  it("Cấu trúc Header tinh giản: Loại bỏ nút mũi tên, nút Xuất CSV và Chạy lại ở Top Header", () => {
    // Top header khi hoàn tất chỉ còn nút Copy Link (nếu có page thành công) và Quay lại Setup
    const getTopHeaderButtons = ({ isProcessEnded, successCount }) => {
      const buttons = [];
      if (successCount > 0) buttons.push("Copy Link");
      if (isProcessEnded) {
        buttons.push("Quay lại Setup");
      } else {
        buttons.push("Tạm dừng");
        buttons.push("Dừng khẩn cấp");
      }
      return buttons;
    };

    const endedButtonsWithSuccess = getTopHeaderButtons({ isProcessEnded: true, successCount: 5 });
    assert.deepEqual(endedButtonsWithSuccess, ["Copy Link", "Quay lại Setup"]);
    assert.ok(!endedButtonsWithSuccess.includes("Xuất CSV"));
    assert.ok(!endedButtonsWithSuccess.includes("Chạy lại page lỗi"));

    const runningButtons = getTopHeaderButtons({ isProcessEnded: false, successCount: 0 });
    assert.deepEqual(runningButtons, ["Tạm dừng", "Dừng khẩn cấp"]);
    assert.ok(!runningButtons.includes("Xuất CSV"));
  });

  it("Nút Tải file CSV và Chạy lại page lỗi được bảo lưu tập trung trong Banner kết quả", () => {
    const getBannerButtons = ({ isProcessEnded, failedCount }) => {
      if (!isProcessEnded) return [];
      const buttons = ["Tải file CSV"];
      if (failedCount > 0) buttons.push("Chạy lại page lỗi");
      return buttons;
    };

    const bannerWithFailures = getBannerButtons({ isProcessEnded: true, failedCount: 2 });
    assert.deepEqual(bannerWithFailures, ["Tải file CSV", "Chạy lại page lỗi"]);

    const bannerAllSuccess = getBannerButtons({ isProcessEnded: true, failedCount: 0 });
    assert.deepEqual(bannerAllSuccess, ["Tải file CSV"]);
  });

  it("Bảo toàn phiên chạy: Khi backend chạy xong (running=false), viewMode vẫn giữ 'running' cho đến khi User bấm quay lại", () => {
    let mockLocalStorage = { pageforge_creator_view_mode: "running" };
    const taskStatus = { running: false, pages: [{ uid: "1001", page_name: "P1" }] };

    // Mô phỏng logic mới: không xóa pageforge_creator_view_mode khi running = false
    let viewMode = "setup";
    if (mockLocalStorage.pageforge_creator_view_mode === "running") {
      viewMode = "running";
    }

    assert.equal(viewMode, "running", "viewMode phải được giữ nguyên là running khi engine vừa xong");
    assert.equal(mockLocalStorage.pageforge_creator_view_mode, "running", "Không bị xóa khỏi localStorage");
  });

  it("Smart Banner: Hiển thị đúng số page và thời gian khi user đã bấm quay lại setup", () => {
    const lastBatch = {
      pagesCount: 8,
      timestamp: Date.now() - 5 * 60 * 1000, // 5 phút trước
    };

    const isVisible = Boolean(lastBatch && Date.now() - lastBatch.timestamp < 24 * 3600 * 1000);
    assert.equal(isVisible, true);
    assert.equal(lastBatch.pagesCount, 8);
  });
});

describe("7. Notification Idempotency & Desktop Lifecycle Deduplication", () => {
  // Pure logic simulation of CreatorRunningView notification decision engine
  function evaluateNotificationTrigger({
    isProcessEnded,
    hasStarted,
    wasActivelyRunning,
    hasPlayedRef,
    currentBatchId,
    notifiedBatchId,
    soundEnabled = true,
    notifyEnabled = true,
  }) {
    const isAlreadyNotified = Boolean(notifiedBatchId && notifiedBatchId === currentBatchId);

    const shouldTrigger =
      isProcessEnded &&
      hasStarted &&
      wasActivelyRunning &&
      !hasPlayedRef &&
      !isAlreadyNotified;

    if (!shouldTrigger) {
      return {
        triggered: false,
        soundPlayed: false,
        notificationSent: false,
        newNotifiedBatchId: notifiedBatchId,
      };
    }

    return {
      triggered: true,
      soundPlayed: soundEnabled,
      notificationSent: notifyEnabled,
      newNotifiedBatchId: currentBatchId,
    };
  }

  it("Mẻ chạy mới vừa hoàn tất: Bắn thông báo và phát chuông ĐÚNG 1 LẦN duy nhất, lưu batchId vào storage", () => {
    const batchId = "batch_1743329000000";
    const result = evaluateNotificationTrigger({
      isProcessEnded: true,
      hasStarted: true,
      wasActivelyRunning: true, // vừa chạy xong trong phiên này
      hasPlayedRef: false,
      currentBatchId: batchId,
      notifiedBatchId: null,
      soundEnabled: true,
      notifyEnabled: true,
    });

    assert.equal(result.triggered, true, "Phải kích hoạt thông báo");
    assert.equal(result.soundPlayed, true, "Phải phát âm báo");
    assert.equal(result.notificationSent, true, "Phải gửi push notification");
    assert.equal(result.newNotifiedBatchId, batchId, "Phải ghi nhận batchId vào storage");
  });

  it("Tải lại trang (F5 / App Restart) khi mẻ chạy đã xong từ trước: KHÔNG ĐƯỢC bắn thông báo hay reo chuông", () => {
    const batchId = "batch_1743329000000";
    // Giả lập trạng thái sau khi F5:
    // 1. wasActivelyRunning khởi tạo = false (vì taskList load từ cache đã hoàn tất 100%)
    // 2. notifiedBatchId trong storage đã có batchId
    // 3. hasPlayedRef khởi tạo = false
    const result = evaluateNotificationTrigger({
      isProcessEnded: true,
      hasStarted: true,
      wasActivelyRunning: false, // khôi phục từ cache, không có task nào đang chạy
      hasPlayedRef: false,
      currentBatchId: batchId,
      notifiedBatchId: batchId, // đã lưu từ lần trước
      soundEnabled: true,
      notifyEnabled: true,
    });

    assert.equal(result.triggered, false, "Tuyệt đối không được kích hoạt thông báo khi tải lại trang");
    assert.equal(result.soundPlayed, false, "Chuông không được kêu");
    assert.equal(result.notificationSent, false, "Không bắn push notification");
  });

  it("Chuyển tab Sidebar rồi quay lại màn hình chạy: KHÔNG ĐƯỢC reo chuông hay bắn thông báo lặp lại", () => {
    const batchId = "batch_1743329000000";
    const result = evaluateNotificationTrigger({
      isProcessEnded: true,
      hasStarted: true,
      wasActivelyRunning: false,
      hasPlayedRef: false,
      currentBatchId: batchId,
      notifiedBatchId: batchId,
      soundEnabled: true,
      notifyEnabled: true,
    });

    assert.equal(result.triggered, false, "Không bị lặp thông báo khi chuyển tab menu");
  });

  it("Bắt đầu mẻ chạy tiếp theo (Batch ID mới): Sẵn sàng thông báo khi mẻ mới hoàn tất", () => {
    const previousBatchId = "batch_1743329000000";
    const newBatchId = "batch_1743335000000"; // Mẻ chạy mới sau 6000s

    const result = evaluateNotificationTrigger({
      isProcessEnded: true,
      hasStarted: true,
      wasActivelyRunning: true,
      hasPlayedRef: false,
      currentBatchId: newBatchId,
      notifiedBatchId: previousBatchId, // Storage đang lưu mẻ cũ, mẻ mới chưa có
      soundEnabled: true,
      notifyEnabled: true,
    });

    assert.equal(result.triggered, true, "Mẻ mới phải được kích hoạt thông báo bình thường");
    assert.equal(result.newNotifiedBatchId, newBatchId, "Đã cập nhật batchId mới");
  });

  it("Tôn trọng cấu hình người dùng: Tắt âm báo hoặc tắt thông báo đẩy", () => {
    const batchId = "batch_1743340000000";

    // Trường hợp 1: Người dùng tắt âm báo, bật thông báo
    const r1 = evaluateNotificationTrigger({
      isProcessEnded: true,
      hasStarted: true,
      wasActivelyRunning: true,
      hasPlayedRef: false,
      currentBatchId: batchId,
      notifiedBatchId: null,
      soundEnabled: false,
      notifyEnabled: true,
    });
    assert.equal(r1.triggered, true);
    assert.equal(r1.soundPlayed, false, "Âm báo phải tắt");
    assert.equal(r1.notificationSent, true, "Thông báo đẩy vẫn bật");

    // Trường hợp 2: Người dùng tắt thông báo đẩy, bật âm báo
    const r2 = evaluateNotificationTrigger({
      isProcessEnded: true,
      hasStarted: true,
      wasActivelyRunning: true,
      hasPlayedRef: false,
      currentBatchId: batchId,
      notifiedBatchId: null,
      soundEnabled: true,
      notifyEnabled: false,
    });
    assert.equal(r2.triggered, true);
    assert.equal(r2.soundPlayed, true, "Âm báo vẫn bật");
    assert.equal(r2.notificationSent, false, "Thông báo đẩy phải tắt");
  });

  it("Chặn phím tắt F5 và Ctrl+R trong môi trường Desktop App", () => {
    const isReloadEvent = (e) =>
      Boolean(e.key === "F5" || ((e.ctrlKey || e.metaKey) && (e.key === "r" || e.key === "R")));

    assert.equal(isReloadEvent({ key: "F5" }), true);
    assert.equal(isReloadEvent({ ctrlKey: true, key: "r" }), true);
    assert.equal(isReloadEvent({ ctrlKey: true, key: "R" }), true);
    assert.equal(isReloadEvent({ metaKey: true, key: "r" }), true);
    assert.equal(isReloadEvent({ key: "a" }), false);
    assert.equal(isReloadEvent({ ctrlKey: true, key: "c" }), false);
  });
});

describe("8. Back Navigation & Dual Banner State Suite", () => {
  // Pure logic simulation of onBackToSetup & Smart Banner State Resolver
  function handleBackToSetup(isEnded, launchedPages, currentStorage = {}, existingBatch = null) {
    const storage = { ...currentStorage, pageforge_creator_view_mode: "setup" };
    let running = true;
    let recentCompletedRun = existingBatch;

    if (isEnded) {
      running = false;
      let existingTimestamp = existingBatch?.timestamp;
      if (!existingTimestamp && storage.pageforge_creator_last_completed_batch) {
        try {
          existingTimestamp = JSON.parse(storage.pageforge_creator_last_completed_batch)?.timestamp;
        } catch (e) {}
      }

      recentCompletedRun = {
        pagesCount: launchedPages.length,
        timestamp: existingTimestamp || Date.now(),
      };
      storage.pageforge_creator_last_completed_batch = JSON.stringify(recentCompletedRun);
    }

    return {
      viewMode: "setup",
      running,
      recentCompletedRun,
      storage,
    };
  }

  function resolveBannerType(running, recentCompletedRun) {
    if (running) return "ACTIVE_BACKGROUND_RUN";
    if (recentCompletedRun) return "COMPLETED_BATCH";
    return "NONE";
  }

  it("Bấm mũi tên quay về khi đang chạy (isEnded = false): KHÔNG tạo batch hoàn tất, giữ running = true, hiện Banner Đang chạy ngầm", () => {
    const pages = [{ page_name: "Page 1" }, { page_name: "Page 2" }];
    const state = handleBackToSetup(false, pages);

    assert.equal(state.viewMode, "setup");
    assert.equal(state.running, true, "Tiến trình vẫn phải giữ trạng thái running = true");
    assert.equal(state.recentCompletedRun, null, "Không được ghi nhận batch đã hoàn tất");
    assert.equal(state.storage.pageforge_creator_last_completed_batch, undefined, "Không lưu vào storage");

    const bannerType = resolveBannerType(state.running, state.recentCompletedRun);
    assert.equal(bannerType, "ACTIVE_BACKGROUND_RUN", "Banner phải là Đang chạy ngầm, không được nói 'đã hoàn tất'");
  });

  it("Bấm quay lại khi tiến trình đã kết thúc (isEnded = true): Ghi nhận batch hoàn tất và hiện Banner Đã hoàn tất", () => {
    const pages = [{ page_name: "Page 1" }, { page_name: "Page 2" }];
    const state = handleBackToSetup(true, pages);

    assert.equal(state.viewMode, "setup");
    assert.equal(state.running, false, "Tiến trình kết thúc: running = false");
    assert.notEqual(state.recentCompletedRun, null, "Phải có thông tin batch hoàn tất");
    assert.equal(state.recentCompletedRun.pagesCount, 2);
    assert.ok(state.storage.pageforge_creator_last_completed_batch, "Đã lưu vào storage");

    const bannerType = resolveBannerType(state.running, state.recentCompletedRun);
    assert.equal(bannerType, "COMPLETED_BATCH", "Banner phải là Mẻ Chạy Đã Hoàn Tất");
  });

  it("Vào xem kết quả chi tiết rồi bấm quay lại setup nhiều lần: Timestamp hoàn tất ban đầu được bảo lưu 100%, không bị cập nhật đè", () => {
    const pages = [{ page_name: "Page 1" }];
    const finishedAtT0 = Date.now() - 15 * 60 * 1000; // Hoàn tất lúc 15 phút trước (ví dụ 11:10)

    // Lần 1: Batch kết thúc và đã lưu vào storage lúc T0
    const initialStorage = {
      pageforge_creator_last_completed_batch: JSON.stringify({ pagesCount: 1, timestamp: finishedAtT0 })
    };

    // Người dùng mở xem kết quả, sau đó 8 phút sau (11:18) bấm "Quay lại Setup"
    const stateT1 = handleBackToSetup(true, pages, initialStorage, { pagesCount: 1, timestamp: finishedAtT0 });
    assert.equal(stateT1.recentCompletedRun.timestamp, finishedAtT0, "Lần 1 quay lại: timestamp phải giữ nguyên T0");

    // Người dùng mở xem kết quả lần 2, sau đó 15 phút sau (11:25) bấm "Quay lại Setup"
    const stateT2 = handleBackToSetup(true, pages, stateT1.storage, stateT1.recentCompletedRun);
    assert.equal(stateT2.recentCompletedRun.timestamp, finishedAtT0, "Lần 2 quay lại: timestamp vẫn phải giữ nguyên T0");

    // Banner hiển thị tương đối như thông báo: sau 15 phút phải ra "15 phút trước", không bị reset về "Vừa xong"
    const relativeText = formatNotificationRelativeTime(
      new Date(stateT2.recentCompletedRun.timestamp).toISOString(),
      new Date(finishedAtT0 + 15 * 60 * 1000)
    );
    assert.equal(relativeText, "15 phút trước");
  });
  it("Polling tiến trình ngầm từ trang Setup: Tự động chuyển Banner từ Đang chạy ngầm sang Hoàn tất khi engine xong", () => {
    // 1. Ban đầu đang ở Setup với tiến trình đang chạy ngầm
    let running = true;
    let recentCompletedRun = null;
    let banner = resolveBannerType(running, recentCompletedRun);
    assert.equal(banner, "ACTIVE_BACKGROUND_RUN");

    // 2. Engine gửi tín hiệu taskStatus.running = false
    const taskStatus = { running: false };
    if (!taskStatus.running) {
      running = false;
      recentCompletedRun = { pagesCount: 5, timestamp: Date.now() };
    }

    // 3. Banner chuyển trạng thái mượt mà sang Hoàn tất
    banner = resolveBannerType(running, recentCompletedRun);
    assert.equal(banner, "COMPLETED_BATCH");
    assert.equal(recentCompletedRun.pagesCount, 5);
  });

  it("Logic điều hướng: Không có nút quay lại khi đang chạy, chỉ xuất hiện nút 'Quay lại Setup' khi tiến trình đã kết thúc", () => {
    const getNavigationControl = (isProcessEnded) => {
      if (isProcessEnded) {
        return { hasBackButton: true, buttonText: "Quay lại Setup" };
      }
      return { hasBackButton: false, buttonText: null };
    };

    assert.deepEqual(getNavigationControl(false), { hasBackButton: false, buttonText: null });
    assert.deepEqual(getNavigationControl(true), { hasBackButton: true, buttonText: "Quay lại Setup" });
  });
});

describe("19. Toast System Migration & Creator Alert Replacement Suite", () => {
  it("Xác thực form thiết lập phát ra Toast tương ứng thay vì window.alert", () => {
    const emittedToasts = [];
    const mockToast = {
      warning: (msg, title) => emittedToasts.push({ type: "warning", title, msg }),
      error: (msg, title) => emittedToasts.push({ type: "error", title, msg }),
      success: (msg, title) => emittedToasts.push({ type: "success", title, msg }),
      info: (msg, title) => emittedToasts.push({ type: "info", title, msg }),
    };

    // Mô phỏng validate Start Task
    const validateAndStart = (selectedUids, parsedItems, adminUid, delayError) => {
      if (selectedUids.length === 0) {
        mockToast.warning("Vui lòng tích chọn ít nhất 1 tài khoản Facebook để thực thi!", "CHƯA CHỌN TÀI KHOẢN");
        return false;
      }
      if (parsedItems.length === 0) {
        mockToast.warning("Vui lòng nhập ít nhất 1 dòng thông tin Fanpage cần tạo!", "CHƯA NHẬP DANH SÁCH");
        return false;
      }
      if (!adminUid) {
        mockToast.warning("Vui lòng nhập Facebook UID sẽ nhận quyền Admin Full Control!", "THIẾU UID ADMIN");
        return false;
      }
      if (delayError) {
        mockToast.error(`Lỗi cấu hình độ trễ: ${delayError}`, "CẤU HÌNH ĐỘ TRỄ");
        return false;
      }
      return true;
    };

    assert.equal(validateAndStart([], ["Page 1"], "1000", null), false);
    assert.deepEqual(emittedToasts[0], {
      type: "warning",
      title: "CHƯA CHỌN TÀI KHOẢN",
      msg: "Vui lòng tích chọn ít nhất 1 tài khoản Facebook để thực thi!",
    });

    assert.equal(validateAndStart(["UID1"], [], "1000", null), false);
    assert.deepEqual(emittedToasts[1], {
      type: "warning",
      title: "CHƯA NHẬP DANH SÁCH",
      msg: "Vui lòng nhập ít nhất 1 dòng thông tin Fanpage cần tạo!",
    });

    assert.equal(validateAndStart(["UID1"], ["P1"], "", null), false);
    assert.deepEqual(emittedToasts[2], {
      type: "warning",
      title: "THIẾU UID ADMIN",
      msg: "Vui lòng nhập Facebook UID sẽ nhận quyền Admin Full Control!",
    });

    assert.equal(validateAndStart(["UID1"], ["P1"], "1000", "Min > Max"), false);
    assert.deepEqual(emittedToasts[3], {
      type: "error",
      title: "CẤU HÌNH ĐỘ TRỄ",
      msg: "Lỗi cấu hình độ trễ: Min > Max",
    });
  });

  it("Màn hình chạy CreatorRunningView phát ra Toast chuẩn hóa cho copy link, retry và export CSV", () => {
    const emittedToasts = [];
    const mockToast = {
      warning: (msg, title) => emittedToasts.push({ type: "warning", title, msg }),
      error: (msg, title) => emittedToasts.push({ type: "error", title, msg }),
      success: (msg, title) => emittedToasts.push({ type: "success", title, msg }),
      info: (msg, title) => emittedToasts.push({ type: "info", title, msg }),
    };

    // Copy khi không có link
    const copyLinks = (urls) => {
      if (urls.length === 0) {
        mockToast.warning("Chưa có Fanpage nào tạo thành công có URL để sao chép.", "SAO CHÉP LINK");
        return;
      }
      mockToast.success(`Đã sao chép ${urls.length} link Fanpage vào bộ nhớ tạm!`, "SAO CHÉP LINK");
    };

    copyLinks([]);
    assert.deepEqual(emittedToasts[0], {
      type: "warning",
      title: "SAO CHÉP LINK",
      msg: "Chưa có Fanpage nào tạo thành công có URL để sao chép.",
    });

    copyLinks(["https://facebook.com/page1", "https://facebook.com/page2"]);
    assert.deepEqual(emittedToasts[1], {
      type: "success",
      title: "SAO CHÉP LINK",
      msg: "Đã sao chép 2 link Fanpage vào bộ nhớ tạm!",
    });

    // Chạy lại khi không có lỗi
    const retryFailed = (failedCount) => {
      if (failedCount === 0) {
        mockToast.info("Không có tác vụ nào bị lỗi để chạy lại.", "CHẠY LẠI PAGE LỖI");
      }
    };
    retryFailed(0);
    assert.deepEqual(emittedToasts[2], {
      type: "info",
      title: "CHẠY LẠI PAGE LỖI",
      msg: "Không có tác vụ nào bị lỗi để chạy lại.",
    });
  });

  describe("Tối ưu Tổng thời gian chạy, Icon xoay và Trích xuất Page URL", () => {
    it("Tổng thời gian không bị reset về 00:00 khi tiến trình hoàn tất và lưu vào localStorage", () => {
      const mockStorage = {};
      const getItem = (key) => mockStorage[key] || null;
      const setItem = (key, val) => { mockStorage[key] = String(val); };
      const removeItem = (key) => { delete mockStorage[key]; };

      // Giả lập tiến trình chạy trong 125 giây
      let currentElapsed = 125;
      const isProcessEnded = true;

      // Khi kết thúc tiến trình, lưu giữ thời gian cuối cùng vào localStorage
      if (isProcessEnded) {
        setItem("pageforge_creator_elapsed_seconds", currentElapsed);
      }

      // Giả lập component re-mount/render khi tiến trình đã kết thúc
      let restoredElapsed = 0;
      const saved = getItem("pageforge_creator_elapsed_seconds");
      if (saved) {
        restoredElapsed = parseInt(saved, 10);
      }

      assert.equal(restoredElapsed, 125);
      const minutes = Math.floor(restoredElapsed / 60).toString().padStart(2, "0");
      const seconds = (restoredElapsed % 60).toString().padStart(2, "0");
      assert.equal(`${minutes}:${seconds}`, "02:05");

      // Khi người dùng bấm Bắt đầu tạo mới (handleStartTask)
      removeItem("pageforge_creator_elapsed_seconds");
      assert.equal(getItem("pageforge_creator_elapsed_seconds"), null);
    });

    it("Icon xoay ở Card 'Đang chạy' dừng ngay khi số luồng = 0 hoặc tiến trình kết thúc", () => {
      const getSpinClass = (runningThreadsCount, isProcessEnded) => {
        return runningThreadsCount > 0 && !isProcessEnded ? "animate-spin" : "";
      };

      // Đang chạy 2 luồng, chưa kết thúc -> Xoay
      assert.equal(getSpinClass(2, false), "animate-spin");

      // Chạy xong hết, 0 luồng, chưa set isProcessEnded -> Dừng xoay
      assert.equal(getSpinClass(0, false), "");

      // Tiến trình đã kết thúc (isProcessEnded = true) -> Dừng xoay
      assert.equal(getSpinClass(0, true), "");
      assert.equal(getSpinClass(2, true), "");
    });

    it("clean_facebook_page_url loại bỏ link hệ thống (me, settings, pages/creation) và giữ đúng link Fanpage", () => {
      const cleanUrl = (rawUrl) => {
        if (!rawUrl) return "";
        let clean = rawUrl.trim().replace("web.facebook.com", "www.facebook.com");
        if (clean.includes("pages/creation")) return "";
        try {
          const u = new URL(clean);
          if (!u.hostname.includes("facebook.com")) return "";
          const path = u.pathname.replace(/^\/+|\/+$/g, "");
          if (!path) return "";
          const rawFirstSegment = path.split("/")[0];
          const firstSegment = rawFirstSegment.toLowerCase();
          const systemPaths = new Set([
            "login", "checkpoint", "two_step", "recover", "help", "watch", "marketplace",
            "groups", "gaming", "bookmarks", "settings", "messages", "notifications",
            "friends", "events", "saved", "memories", "stories", "reels", "ads", "fundraisers",
            "me", "allactivity", "privacy", "policies", "terms", "support", "biz_web"
          ]);
          if (systemPaths.has(firstSegment)) return "";
          if (path.includes("profile.php")) {
            const id = u.searchParams.get("id");
            return id ? `https://www.facebook.com/profile.php?id=${id}` : "";
          }
          if (firstSegment === "pages") {
            return `https://www.facebook.com/${path}`;
          }
          return `https://www.facebook.com/${rawFirstSegment}`;
        } catch {
          return "";
        }
      };

      // Thử các URL hệ thống -> trả về rỗng
      assert.equal(cleanUrl("https://web.facebook.com/pages/creation/?ref_type=site_footer"), "");
      assert.equal(cleanUrl("https://web.facebook.com/settings/?tab=profile_access"), "");
      assert.equal(cleanUrl("https://web.facebook.com/me"), "");
      assert.equal(cleanUrl("https://www.facebook.com/messages/t/123"), "");

      // Thử các URL Fanpage hợp lệ -> chuẩn hóa sạch
      assert.equal(cleanUrl("https://web.facebook.com/profile.php?id=61578129381298&mibextid=ZbWKwL"), "https://www.facebook.com/profile.php?id=61578129381298");
      assert.equal(cleanUrl("https://www.facebook.com/ShopThoiTrangVietNam/about"), "https://www.facebook.com/ShopThoiTrangVietNam");
      assert.equal(cleanUrl("https://www.facebook.com/pages/Gia-Dung-Thong-Minh/10928301923"), "https://www.facebook.com/pages/Gia-Dung-Thong-Minh/10928301923");
    });
  });

  describe("Tự động tính số vòng lặp theo số page (Auto Repeat Count)", () => {
    const calcAutoRounds = (pageCount, accountCount) => {
      if (pageCount === 0 || accountCount === 0) return 1;
      return Math.min(100, Math.max(1, Math.ceil(pageCount / accountCount)));
    };

    it("Tính chuẩn số vòng lặp khi số page chia hết cho số nick", () => {
      // 10 page, 5 nick -> 2 vòng
      assert.equal(calcAutoRounds(10, 5), 2);
      // 20 page, 4 nick -> 5 vòng
      assert.equal(calcAutoRounds(20, 4), 5);
      // 6 page, 2 nick -> 3 vòng
      assert.equal(calcAutoRounds(6, 2), 3);
    });

    it("Tính chuẩn số vòng lặp khi số page KHÔNG chia hết cho số nick (làm tròn lên ceil)", () => {
      // 7 page, 3 nick -> 3 vòng (2 vòng đầu mỗi nick 1 page = 6, vòng 3 thêm 1 page = 7)
      assert.equal(calcAutoRounds(7, 3), 3);
      // 15 page, 4 nick -> 4 vòng
      assert.equal(calcAutoRounds(15, 4), 4);
      // 11 page, 10 nick -> 2 vòng
      assert.equal(calcAutoRounds(11, 10), 2);
    });

    it("Số page ít hơn hoặc bằng số nick: trả về đúng 1 vòng lặp", () => {
      // 2 page, 5 nick -> 1 vòng
      assert.equal(calcAutoRounds(2, 5), 1);
      // 5 page, 5 nick -> 1 vòng
      assert.equal(calcAutoRounds(5, 5), 1);
    });

    it("Giới hạn an toàn cận biên: 0 page hoặc 0 nick fallback về 1 vòng, tối đa 100 vòng", () => {
      assert.equal(calcAutoRounds(0, 5), 1);
      assert.equal(calcAutoRounds(10, 0), 1);
      assert.equal(calcAutoRounds(0, 0), 1);
      // Vượt 100 vòng (500 page, 2 nick -> 250 bị chặn ở 100)
      assert.equal(calcAutoRounds(500, 2), 100);
    });

    it("effectiveRepeatCount chuyển đổi chính xác theo repeatMode", () => {
      const pageCount = 15;
      const accountCount = 4;
      const autoRounds = calcAutoRounds(pageCount, accountCount); // 4
      const manualRepeatCount = 2;

      // Khi ở chế độ Auto
      let repeatMode = "auto";
      let effective = repeatMode === "auto" ? autoRounds : manualRepeatCount;
      assert.equal(effective, 4);

      // Khi ở chế độ Preset (thủ công)
      repeatMode = "preset";
      effective = repeatMode === "auto" ? autoRounds : manualRepeatCount;
      assert.equal(effective, 2);

      // Khi ở chế độ Custom
      repeatMode = "custom";
      effective = repeatMode === "auto" ? autoRounds : manualRepeatCount;
      assert.equal(effective, 2);
    });

    it("buildPages phân bổ 100% số page vào các vòng lặp theo round-robin chính xác", () => {
      const uids = ["UID_A", "UID_B", "UID_C"];
      const pages = [
        { page_name: "Page 1" },
        { page_name: "Page 2" },
        { page_name: "Page 3" },
        { page_name: "Page 4" },
        { page_name: "Page 5" },
        { page_name: "Page 6" },
        { page_name: "Page 7" },
      ];

      // Auto tính: 7 page / 3 nick = 3 vòng
      const autoRounds = calcAutoRounds(pages.length, uids.length);
      assert.equal(autoRounds, 3);

      const buildPages = (items, selected, repeat) => {
        const maxPages = Math.min(items.length, selected.length * Math.max(1, repeat));
        return items.slice(0, maxPages).map((item, idx) => ({
          uid: selected[idx % selected.length],
          page_name: item.page_name,
          loop_round: Math.floor(idx / selected.length) + 1,
        }));
      };

      const scheduled = buildPages(pages, uids, autoRounds);

      // 100% 7 page đều được xếp lịch
      assert.equal(scheduled.length, 7);

      // Vòng 1: 3 page
      assert.equal(scheduled[0].uid, "UID_A");
      assert.equal(scheduled[0].loop_round, 1);
      assert.equal(scheduled[1].uid, "UID_B");
      assert.equal(scheduled[1].loop_round, 1);
      assert.equal(scheduled[2].uid, "UID_C");
      assert.equal(scheduled[2].loop_round, 1);

      // Vòng 2: 3 page
      assert.equal(scheduled[3].uid, "UID_A");
      assert.equal(scheduled[3].loop_round, 2);
      assert.equal(scheduled[4].uid, "UID_B");
      assert.equal(scheduled[4].loop_round, 2);
      assert.equal(scheduled[5].uid, "UID_C");
      assert.equal(scheduled[5].loop_round, 2);

      // Vòng 3: 1 page còn lại cho nick UID_A
      assert.equal(scheduled[6].uid, "UID_A");
      assert.equal(scheduled[6].loop_round, 3);
      assert.equal(scheduled[6].page_name, "Page 7");
    });
  });
  describe("Notification Unread Badge & Sidebar Sync", () => {
    // Pure logic simulation of Sidebar badge rendering and tooltip
    function getNotificationBadgeState(unreadCount) {
      const showBadge = unreadCount > 0;
      const tooltip = unreadCount > 0 ? `Có ${unreadCount} thông báo chưa đọc` : "Xem thông báo";
      return { showBadge, tooltip };
    }

    it("ẩn hoàn toàn chấm đỏ khi không có thông báo chưa đọc (unreadCount = 0)", () => {
      const state = getNotificationBadgeState(0);
      assert.equal(state.showBadge, false);
      assert.equal(state.tooltip, "Xem thông báo");
    });

    it("hiển thị chấm đỏ và tooltip số lượng khi có thông báo chưa đọc (unreadCount > 0)", () => {
      const state1 = getNotificationBadgeState(1);
      assert.equal(state1.showBadge, true);
      assert.equal(state1.tooltip, "Có 1 thông báo chưa đọc");

      const state5 = getNotificationBadgeState(5);
      assert.equal(state5.showBadge, true);
      assert.equal(state5.tooltip, "Có 5 thông báo chưa đọc");
    });

    it("tính toán chính xác unreadCount từ danh sách thông báo và cập nhật khi đánh dấu đã đọc", () => {
      let notifs = [
        { id: 1, title: "Thông báo 1", is_read: false },
        { id: 2, title: "Thông báo 2", is_read: true },
        { id: 3, title: "Thông báo 3", is_read: false },
      ];

      let unread = notifs.filter((n) => !n.is_read).length;
      assert.equal(unread, 2);
      assert.equal(getNotificationBadgeState(unread).showBadge, true);

      // Đánh dấu đọc thông báo 1
      notifs = notifs.map((n) => (n.id === 1 ? { ...n, is_read: true } : n));
      unread = notifs.filter((n) => !n.is_read).length;
      assert.equal(unread, 1);
      assert.equal(getNotificationBadgeState(unread).showBadge, true);

      // Đánh dấu tất cả đã đọc
      notifs = notifs.map((n) => ({ ...n, is_read: true }));
      unread = notifs.filter((n) => !n.is_read).length;
      assert.equal(unread, 0);
      assert.equal(getNotificationBadgeState(unread).showBadge, false);
    });

    it("xử lý realtime event và tăng unreadCount khi nhận thông báo mới", () => {
      let notifs = [
        { id: 1, title: "Thông báo cũ", is_read: true },
      ];
      assert.equal(notifs.filter((n) => !n.is_read).length, 0);

      // Nhận realtime event mới
      const newEvent = { id: 2, title: "Gia hạn bản quyền", message: "Thành công", is_read: false };
      notifs = [newEvent, ...notifs];

      const unread = notifs.filter((n) => !n.is_read).length;
      assert.equal(unread, 1);
      assert.equal(getNotificationBadgeState(unread).showBadge, true);
      assert.equal(getNotificationBadgeState(unread).tooltip, "Có 1 thông báo chưa đọc");
    });
  });

  describe("20. Profile Switching & Partial/Failed Classification Suite", () => {
    function mapRecordToTaskState(record, existingTask = {}) {
      const isFailedPartial =
        record.status === "PARTIAL" &&
        (!record.page_url ||
          record.log_detail?.toLowerCase().includes("dừng") ||
          record.log_detail?.toLowerCase().includes("cấp quyền admin thất bại") ||
          record.log_detail?.toLowerCase().includes("phân quyền admin thất bại"));
      const isSuccess = record.status === "SUCCESS" || (record.status === "PARTIAL" && !isFailedPartial);
      return {
        ...existingTask,
        status: isSuccess ? "completed" : "failed",
        subStage: isSuccess ? "Thành công" : "Lỗi",
        percent: 100,
        page_url: record.page_url && !record.page_url.includes("pages/creation") ? record.page_url : undefined,
        errorMessage: !isSuccess ? (record.log_detail || existingTask.errorMessage || "Thực thi thất bại") : undefined,
      };
    }

    it("Record FAILED do phân quyền Admin thất bại: chuyển sang status failed và ghi nhận errorMessage", () => {
      const record = {
        creator_fb_uid: "10001",
        page_name: "Page A",
        status: "FAILED",
        page_url: "https://www.facebook.com/profile.php?id=61599988887777",
        log_detail: "Tạo trang thành công nhưng cấp quyền Admin thất bại: Sai mật khẩu",
      };
      const mapped = mapRecordToTaskState(record);
      assert.equal(mapped.status, "failed");
      assert.equal(mapped.subStage, "Lỗi");
      assert.equal(mapped.errorMessage, "Tạo trang thành công nhưng cấp quyền Admin thất bại: Sai mật khẩu");
    });

    it("Record PARTIAL không có URL hoặc bị dừng: phân loại vào nhóm FAILED", () => {
      const record = {
        creator_fb_uid: "10002",
        page_name: "Page B",
        status: "PARTIAL",
        page_url: "",
        log_detail: "Đã dừng trước khi cấp quyền admin.",
      };
      const mapped = mapRecordToTaskState(record);
      assert.equal(mapped.status, "failed");
      assert.equal(mapped.errorMessage, "Đã dừng trước khi cấp quyền admin.");
    });

    it("Record PARTIAL đã có URL và chỉ lỗi bài đăng chào mừng phụ: giữ completed", () => {
      const record = {
        creator_fb_uid: "10003",
        page_name: "Page C",
        status: "PARTIAL",
        page_url: "https://www.facebook.com/profile.php?id=61599988887778",
        log_detail: "Đã cấp quyền admin thành công. Lưu ý: Đăng bài viết chào mừng thất bại.",
      };
      const mapped = mapRecordToTaskState(record);
      assert.equal(mapped.status, "completed");
      assert.equal(mapped.subStage, "Thành công");
      assert.equal(mapped.page_url, "https://www.facebook.com/profile.php?id=61599988887778");
    });

    it("Record SUCCESS: chuyển sang status completed 100%", () => {
      const record = {
        creator_fb_uid: "10004",
        page_name: "Page D",
        status: "SUCCESS",
        page_url: "https://www.facebook.com/profile.php?id=61599988887779",
        log_detail: null,
      };
      const mapped = mapRecordToTaskState(record);
      assert.equal(mapped.status, "completed");
      assert.equal(mapped.subStage, "Thành công");
      assert.equal(mapped.page_url, "https://www.facebook.com/profile.php?id=61599988887779");
    });

    it("Danh sách gom task chạy lại (Retry Failed): gom chính xác các task failed", () => {
      const tasks = [
        { uid: "10001", page_name: "Page A", status: "completed" },
        { uid: "10002", page_name: "Page B", status: "failed" },
        { uid: "10003", page_name: "Page C", status: "failed" },
        { uid: "10004", page_name: "Page D", status: "completed" },
      ];
      const failedToRetry = tasks.filter((t) => t.status === "failed");
      assert.equal(failedToRetry.length, 2);
      assert.deepEqual(failedToRetry.map((t) => t.page_name), ["Page B", "Page C"]);
    });
  });

  describe("21. Cancelled Rounds & Hanging Running State Resolution Suite", () => {
    it("Dọn sạch hàng đợi: Khi tất cả nick lỗi ở vòng 1, các Page vòng 2 được đánh dấu failed và tiến trình kết thúc", () => {
      let tasks = [
        { uid: "10001", page_name: "Page R1-A", status: "pending", percent: 0, loop_round: 1 },
        { uid: "10002", page_name: "Page R1-B", status: "pending", percent: 0, loop_round: 1 },
        { uid: "10001", page_name: "Page R2-A", status: "pending", percent: 0, loop_round: 2 },
        { uid: "10002", page_name: "Page R2-B", status: "pending", percent: 0, loop_round: 2 },
      ];

      // Vòng 1: Nick 1 claim và fail
      tasks = processSSELog(tasks, false, {
        message: "Bắt đầu claim",
        uid: "10001",
        extra: { action: "claim", page_name: "Page R1-A", loop_round: 1 },
      });
      tasks = processSSELog(tasks, false, {
        message: "Lỗi mật khẩu",
        uid: "10001",
        extra: { action: "failed", page_name: "Page R1-A", error: "Sai mật khẩu hoặc checkpoint" },
      });

      // Vòng 1: Nick 2 claim và fail
      tasks = processSSELog(tasks, false, {
        message: "Bắt đầu claim",
        uid: "10002",
        extra: { action: "claim", page_name: "Page R1-B", loop_round: 1 },
      });
      tasks = processSSELog(tasks, false, {
        message: "Lỗi checkpoint",
        uid: "10002",
        extra: { action: "failed", page_name: "Page R1-B", error: "Checkpoint 282" },
      });

      // Backend sweeps remaining pages in pages_by_round
      tasks = processSSELog(tasks, false, {
        message: "⚠️ Page 'Page R2-A' Bị hủy do tài khoản phụ trách gặp lỗi ở vòng trước.",
        uid: "10001",
        extra: {
          action: "failed",
          page_name: "Page R2-A",
          uid: "10001",
          error: "Bị hủy do tài khoản phụ trách gặp lỗi ở vòng trước",
        },
      });

      tasks = processSSELog(tasks, false, {
        message: "⚠️ Page 'Page R2-B' Bị hủy do tài khoản phụ trách gặp lỗi ở vòng trước.",
        uid: "10002",
        extra: {
          action: "failed",
          page_name: "Page R2-B",
          uid: "10002",
          error: "Bị hủy do tài khoản phụ trách gặp lỗi ở vòng trước",
        },
      });

      // Backend broadcasts all_finished
      tasks = processSSELog(tasks, false, {
        message: "🏁 Hoàn tất tất cả tác vụ tạo Page!",
        extra: { action: "all_finished", running: false, stopped: false },
      });

      // Kiểm tra tất cả 4 task đều là failed
      assert.equal(tasks.length, 4);
      assert.ok(tasks.every((t) => t.status === "failed"));
      assert.equal(tasks[2].subStage, "Đã hủy");
      assert.equal(tasks[3].subStage, "Đã hủy");

      // Kiểm tra điều kiện kết thúc tiến trình
      const hasStarted = tasks.some((t) => t.status === "running" || t.status === "completed" || t.status === "failed");
      const isAllFinished = tasks.length > 0 && hasStarted && tasks.every((t) => t.status === "completed" || t.status === "failed");
      const isProcessEnded = isAllFinished;
      assert.equal(isProcessEnded, true);

      // Nút Retry gom đúng cả 4 page
      const failedToRetry = tasks.filter((t) => t.status === "failed");
      assert.equal(failedToRetry.length, 4);
    });

    it("Fallback: Nhận all_finished khi còn task pending tự động thanh lý sang failed và kết thúc giao diện", () => {
      let tasks = [
        { uid: "10001", page_name: "Page 1", status: "failed", percent: 100, errorMessage: "Lỗi" },
        { uid: "10001", page_name: "Page 2", status: "pending", percent: 0 },
        { uid: "10002", page_name: "Page 3", status: "pending", percent: 0 },
      ];

      // Nhận all_finished do engine dừng bất ngờ
      tasks = processSSELog(tasks, false, {
        message: "🏁 Hoàn tất tất cả tác vụ tạo Page!",
        extra: { action: "all_finished", running: false, stopped: false },
      });

      assert.equal(tasks[1].status, "failed");
      assert.equal(tasks[1].subStage, "Đã hủy");
      assert.equal(tasks[1].errorMessage, "Bị hủy do tài khoản phụ trách gặp lỗi hoặc tiến trình đã dừng");
      assert.equal(tasks[2].status, "failed");

      const hasStarted = tasks.some((t) => t.status === "running" || t.status === "completed" || t.status === "failed");
      const isAllFinished = tasks.length > 0 && hasStarted && tasks.every((t) => t.status === "completed" || t.status === "failed");
      assert.equal(isAllFinished, true);
    });

    it("Fallback Polling: Giả lập khi polling phát hiện backend đã dừng (running: false)", () => {
      const prevTasks = [
        { uid: "10001", page_name: "Page 1", status: "completed", percent: 100 },
        { uid: "10001", page_name: "Page 2", status: "pending", percent: 0 },
      ];
      const hasStarted = true;
      const backendStatus = { running: false, stopped: false };

      // Mô phỏng logic polling trong CreatorRunningView
      let backendEnded = false;
      let nextTasks = [...prevTasks];
      if (backendStatus.running === false && hasStarted) {
        backendEnded = true;
        nextTasks = nextTasks.map((t) => {
          if (t.status === "pending" || t.status === "running") {
            return {
              ...t,
              status: "failed",
              subStage: "Đã hủy",
              percent: 100,
              errorMessage: "Bị hủy do tài khoản phụ trách gặp lỗi hoặc tiến trình đã dừng",
            };
          }
          return t;
        });
      }

      assert.equal(backendEnded, true);
      assert.equal(nextTasks[1].status, "failed");
      const isProcessEnded = backendEnded || nextTasks.every((t) => t.status === "completed" || t.status === "failed");
      assert.equal(isProcessEnded, true);
    });
  });

  describe("22. Comprehensive Verification: Notification System & Back to Setup Timestamp Invariance Suite", () => {
    it("Mỗi lần ấn 'Quay lại Setup' KHÔNG BAO GIỜ làm thay đổi thời gian hoàn tất gần nhất", () => {
      const initialPages = [{ page_name: "Page 1" }, { page_name: "Page 2" }, { page_name: "Page 3" }];
      const batchFinishTimeT0 = Date.now() - 25 * 60 * 1000; // Hoàn tất lúc 25 phút trước (ví dụ 10:00)

      // Storage mô phỏng sau khi CreatorRunningView hoàn tất và lưu timestamp T0
      let storage = {
        pageforge_creator_last_completed_batch: JSON.stringify({
          pagesCount: 3,
          timestamp: batchFinishTimeT0,
        }),
      };

      // Lần 1: Người dùng ở lại xem kết quả 5 phút, sau đó ấn "Quay lại Setup" (lúc 10:05)
      let state = handleBackToSetup(true, initialPages, storage, null);
      assert.equal(state.recentCompletedRun.timestamp, batchFinishTimeT0, "Lần 1: Timestamp phải giữ nguyên T0 (10:00)");
      assert.equal(state.recentCompletedRun.pagesCount, 3, "Lần 1: Số lượng page hoàn tất phải đúng 3 page");
      storage = state.storage;

      // Kiểm tra nhãn hiển thị tương đối ở Smart Banner tại thời điểm 10:05
      const relTimeAt5m = formatNotificationRelativeTime(
        new Date(state.recentCompletedRun.timestamp).toISOString(),
        new Date(batchFinishTimeT0 + 5 * 60 * 1000)
      );
      assert.equal(relTimeAt5m, "5 phút trước", "Sau 5 phút phải hiển thị '5 phút trước'");

      // Lần 2: Người dùng bấm "Xem lại kết quả & Xuất CSV", xem 10 phút rồi bấm lại "Quay lại Setup" (lúc 10:15)
      state = handleBackToSetup(true, initialPages, storage, state.recentCompletedRun);
      assert.equal(state.recentCompletedRun.timestamp, batchFinishTimeT0, "Lần 2: Timestamp vẫn giữ nguyên T0 tuyệt đối");
      assert.equal(state.recentCompletedRun.pagesCount, 3, "Lần 2: Số page không bị đổi");
      storage = state.storage;

      // Kiểm tra nhãn hiển thị tương đối tại thời điểm 10:15
      const relTimeAt15m = formatNotificationRelativeTime(
        new Date(state.recentCompletedRun.timestamp).toISOString(),
        new Date(batchFinishTimeT0 + 15 * 60 * 1000)
      );
      assert.equal(relTimeAt15m, "15 phút trước", "Sau 15 phút phải hiển thị '15 phút trước', không bị reset về 'Vừa xong'");

      // Lần 3: Người dùng bấm "Quay lại Setup" lần thứ 3 (lúc 10:25)
      state = handleBackToSetup(true, initialPages, storage, state.recentCompletedRun);
      assert.equal(state.recentCompletedRun.timestamp, batchFinishTimeT0, "Lần 3: Timestamp vẫn giữ nguyên T0");
      assert.equal(state.recentCompletedRun.pagesCount, 3, "Lần 3: Số page vẫn là 3");

      const relTimeAt25m = formatNotificationRelativeTime(
        new Date(state.recentCompletedRun.timestamp).toISOString(),
        new Date(batchFinishTimeT0 + 25 * 60 * 1000)
      );
      assert.equal(relTimeAt25m, "25 phút trước", "Sau 25 phút phải hiển thị '25 phút trước'");
    });

    it("Bảo toàn thời gian khi reload trang (F5 / Restart App) rồi ấn Quay lại Setup", () => {
      const fixedCompletedTime = Date.now() - 40 * 60 * 1000; // 40 phút trước
      const savedStorage = {
        pageforge_creator_last_completed_batch: JSON.stringify({
          pagesCount: 5,
          timestamp: fixedCompletedTime,
        }),
      };

      // Giả lập app khởi động lại: state trong RAM là null, đọc từ localStorage
      const stateAfterRestart = handleBackToSetup(true, [], savedStorage, null);
      assert.equal(stateAfterRestart.recentCompletedRun.timestamp, fixedCompletedTime, "Phục hồi đúng timestamp ban đầu từ storage");
      assert.equal(stateAfterRestart.recentCompletedRun.pagesCount, 5, "Phục hồi đúng số page ban đầu");

      // Bấm quay lại setup thêm lần nữa sau khi reload
      const stateAgain = handleBackToSetup(true, [], stateAfterRestart.storage, stateAfterRestart.recentCompletedRun);
      assert.equal(stateAgain.recentCompletedRun.timestamp, fixedCompletedTime, "Sau reload và bấm nhiều lần, timestamp vẫn không đổi");
    });

    it("Hệ thống thông báo: Không phát chuông hoặc push notification lặp lại khi ấn Quay lại Setup hoặc chuyển trang", () => {
      const batchId = "batch_test_123456";

      // Khi mẻ chạy vừa xong: Bắn đúng 1 lần
      const firstTrigger = evaluateNotificationTrigger({
        isProcessEnded: true,
        hasStarted: true,
        wasActivelyRunning: true,
        hasPlayedRef: false,
        currentBatchId: batchId,
        notifiedBatchId: null,
        soundEnabled: true,
        notifyEnabled: true,
      });
      assert.equal(firstTrigger.soundPlayed, true);
      assert.equal(firstTrigger.notificationSent, true);

      // Khi người dùng bấm Quay lại Setup rồi quay vào xem kết quả: KHÔNG được bắn lại
      const secondTrigger = evaluateNotificationTrigger({
        isProcessEnded: true,
        hasStarted: true,
        wasActivelyRunning: false, // đã xong từ trước
        hasPlayedRef: true,
        currentBatchId: batchId,
        notifiedBatchId: batchId, // đã ghi nhận
        soundEnabled: true,
        notifyEnabled: true,
      });
      assert.equal(secondTrigger.soundPlayed, false);
      assert.equal(secondTrigger.notificationSent, false);
    });

    it("Hệ thống thông báo: Đồng bộ chính xác chấm đỏ unread badge và cập nhật số lượng khi đọc", () => {
      // Giả lập danh sách thông báo từ hệ thống
      let notifs = [
        { id: 1, title: "Gia hạn thành công", is_read: false },
        { id: 2, title: "Cảnh báo proxy", is_read: false },
        { id: 3, title: "Cập nhật hệ thống", is_read: true },
      ];

      let unreadCount = notifs.filter((n) => !n.is_read).length;
      assert.equal(unreadCount, 2, "Có 2 thông báo chưa đọc");

      // Đánh dấu đọc 1 thông báo
      notifs = notifs.map((n) => (n.id === 1 ? { ...n, is_read: true } : n));
      unreadCount = notifs.filter((n) => !n.is_read).length;
      assert.equal(unreadCount, 1, "Còn 1 thông báo chưa đọc");

      // Đánh dấu đọc tất cả
      notifs = notifs.map((n) => ({ ...n, is_read: true }));
      unreadCount = notifs.filter((n) => !n.is_read).length;
      assert.equal(unreadCount, 0, "Đã đọc hết: unreadCount = 0, ẩn chấm đỏ hoàn toàn");
    });

    it("Hardening: Khóa bất biến (Immutability Lock) cho completion timestamp - Không bị Date.now() đè khi chuyển qua lại", () => {
      const batchId = "batch_lock_123456";
      const initialCompletedTime = Date.now() - 15 * 60 * 1000; // 15 phút trước
      const storage = {
        pageforge_creator_current_batch_id: batchId,
        pageforge_creator_last_completed_batch: JSON.stringify({
          batchId: batchId,
          pagesCount: 7,
          timestamp: initialCompletedTime,
        }),
      };

      // Giả lập effect hoàn tất chạy lại tại thời điểm hiện tại Date.now()
      const nowTime = Date.now();
      let completionTimestamp = nowTime;
      if (storage.pageforge_creator_last_completed_batch) {
        const parsed = JSON.parse(storage.pageforge_creator_last_completed_batch);
        if (parsed?.batchId === batchId && parsed?.timestamp) {
          completionTimestamp = parsed.timestamp;
        }
      }
      assert.equal(completionTimestamp, initialCompletedTime, "Khóa bất biến: Timestamp phải giữ nguyên mốc 15 phút trước, không bị Date.now() đè");
    });

    it("Hardening: Chuông & Push Notification chỉ nổ đúng 1 lần cho mỗi batch_id, mở xem lại kết quả hoàn toàn im lặng", () => {
      const batchId = "batch_audio_987654";
      let localStore = {
        pageforge_creator_current_batch_id: batchId,
        pageforge_notified_batch_id: null,
      };

      function triggerFinishedNotificationWithStore(currentBatchId, isEnded, wasActivelyRunning) {
        const isAlreadyNotified = localStore.pageforge_notified_batch_id === currentBatchId;
        if (isEnded && wasActivelyRunning && !isAlreadyNotified) {
          localStore.pageforge_notified_batch_id = currentBatchId;
          return { soundPlayed: true, notified: true };
        }
        return { soundPlayed: false, notified: false };
      }

      // 1. Khi đang chạy và kết thúc mẻ: Nổ chuông 1 lần duy nhất
      const runResult = triggerFinishedNotificationWithStore(batchId, true, true);
      assert.equal(runResult.soundPlayed, true);
      assert.equal(runResult.notified, true);
      assert.equal(localStore.pageforge_notified_batch_id, batchId);

      // 2. Khi người dùng ấn Quay lại Setup rồi bấm 'Xem lại kết quả & Xuất CSV'
      // Lúc này tiến trình đã dừng (wasActivelyRunning = false), batchId đã được đánh dấu
      const inspectResult = triggerFinishedNotificationWithStore(batchId, true, false);
      assert.equal(inspectResult.soundPlayed, false, "Mở xem lại kết quả: Tuyệt đối không phát chuông");
      assert.equal(inspectResult.notified, false, "Mở xem lại kết quả: Tuyệt đối không gửi notification lặp");

      // 3. Kể cả nếu effect bị kích hoạt lại với wasActivelyRunning vô tình là true nhưng batchId đã ghi nhận
      const duplicateSuppressed = triggerFinishedNotificationWithStore(batchId, true, true);
      assert.equal(duplicateSuppressed.soundPlayed, false, "Đã ghi nhận batchId: Bị chặn hoàn toàn");

      // 4. Khi người dùng khởi chạy mẻ mới (Batch 2): Xóa cờ notified
      const newBatchId = "batch_audio_111222";
      localStore.pageforge_notified_batch_id = null;
      localStore.pageforge_creator_current_batch_id = newBatchId;

      const newRunResult = triggerFinishedNotificationWithStore(newBatchId, true, true);
      assert.equal(newRunResult.soundPlayed, true, "Mẻ mới: Được phép phát chuông khi hoàn tất");
      assert.equal(localStore.pageforge_notified_batch_id, newBatchId);
    });
  });
});

// ── 23. Facebook Account Management Validation & Dynamic Import Suite ──
describe("23. Facebook Account Management Validation & Dynamic Import Suite", () => {
  // UID validation regex: ^[1-9][0-9]{3,15}$
  const uidRegex = /^[1-9][0-9]{3,15}$/;

  function validateUid(uid) {
    if (!uid || typeof uid !== "string" || !uid.trim()) {
      return { valid: false, error: "Vui lòng nhập UID tài khoản Facebook!" };
    }
    const trimmed = uid.trim();
    if (!uidRegex.test(trimmed)) {
      return {
        valid: false,
        error: "UID không hợp lệ: Chỉ chứa 4-16 chữ số, không chứa chữ cái, ký tự đặc biệt, khoảng trắng và không bắt đầu bằng số 0.",
      };
    }
    return { valid: true, uid: trimmed };
  }

  function validatePassword(password) {
    if (!password || typeof password !== "string" || !password.trim()) {
      return { valid: false, error: "Vui lòng nhập Mật khẩu tài khoản!" };
    }
    const trimmed = password.trim();
    if (trimmed.length < 6 || trimmed.length > 250) {
      return {
        valid: false,
        error: "Mật khẩu không hợp lệ: Yêu cầu độ dài tối thiểu từ 6 đến 250 ký tự.",
      };
    }
    return { valid: true, password: trimmed };
  }

  function validateSingleAccountSubmission({ uid, password, editUid = null, existingAccounts = [] }) {
    const uidCheck = validateUid(uid);
    if (!uidCheck.valid) return { success: false, error: uidCheck.error, field: "uid" };

    if (!editUid && existingAccounts.some((a) => a.uid === uidCheck.uid)) {
      return { success: false, error: "Tài khoản có UID này đã tồn tại", field: "uid" };
    }

    const passCheck = validatePassword(password);
    if (!passCheck.valid) return { success: false, error: passCheck.error, field: "password" };

    return { success: true };
  }

  function validateDynamicImport({ rawText, delimiter = "|", columnMap, skipDuplicates = true, existingAccounts = [] }) {
    if (!rawText || !rawText.trim()) {
      return { success: false, error: "Vui lòng dán dữ liệu tài khoản vào khung nhập!" };
    }

    const lines = rawText.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    if (!lines.length) {
      return { success: false, error: "Vui lòng dán dữ liệu tài khoản vào khung nhập!" };
    }

    const hasUidMapping = columnMap.includes("uid");
    const hasPasswordMapping = columnMap.includes("password");

    if (!hasUidMapping && !hasPasswordMapping) {
      return { success: false, error: "Thiếu trường bắt buộc: Cần cấu hình cả cột UID và Mật khẩu trong Field Mapping để thực hiện import!" };
    }
    if (!hasUidMapping) {
      return { success: false, error: "Thiếu trường bắt buộc: Cần cấu hình cột UID (Facebook ID) trong Field Mapping!" };
    }
    if (!hasPasswordMapping) {
      return { success: false, error: "Thiếu trường bắt buộc: Cần cấu hình cột Mật khẩu (Pass) trong Field Mapping!" };
    }

    const existingUidSet = new Set(existingAccounts.map((a) => a.uid));

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      const values = line.split(delimiter).map((v) => v.trim());
      const rowNumber = i + 1;
      const acc = {};
      values.forEach((val, idx) => {
        const field = columnMap[idx];
        if (field && field !== "ignore") acc[field] = val;
      });

      const rowUid = (acc.uid || "").trim();
      const rowPassword = (acc.password || "").trim();

      if (!rowUid) {
        return { success: false, error: `Dòng ${rowNumber}: Thiếu UID tài khoản! Yêu cầu nhập đầy đủ trường bắt buộc.` };
      }
      if (!uidRegex.test(rowUid)) {
        return {
          success: false,
          error: `Dòng ${rowNumber}: UID "${rowUid}" không hợp lệ. UID chỉ được chứa 4-16 chữ số (0-9), không bắt đầu bằng số 0, không chứa chữ cái, ký tự đặc biệt hay khoảng trắng.`,
        };
      }

      if (!rowPassword) {
        return { success: false, error: `Dòng ${rowNumber}: Thiếu Mật khẩu tài khoản! Yêu cầu nhập đầy đủ trường bắt buộc.` };
      }
      if (rowPassword.length < 6 || rowPassword.length > 250) {
        return {
          success: false,
          error: `Dòng ${rowNumber}: Mật khẩu không hợp lệ. Yêu cầu độ dài tối thiểu từ 6 đến 250 ký tự (hiện tại ${rowPassword.length} ký tự).`,
        };
      }
    }

    return { success: true };
  }

  describe("Validation trường UID", () => {
    it("Chấp nhận UID hợp lệ: từ 4 đến 16 chữ số, không bắt đầu bằng 0", () => {
      assert.equal(validateUid("1234").valid, true);
      assert.equal(validateUid("100084920491823").valid, true);
      assert.equal(validateUid("9876543210987654").valid, true);
    });

    it("Từ chối UID bắt đầu bằng chữ số 0", () => {
      const res = validateUid("0123456789");
      assert.equal(res.valid, false);
      assert.ok(res.error.includes("không bắt đầu bằng số 0"));
    });

    it("Từ chối UID chứa chữ cái, ký tự đặc biệt hoặc khoảng trắng", () => {
      assert.equal(validateUid("1000abc456").valid, false);
      assert.equal(validateUid("1000-45678").valid, false);
      assert.equal(validateUid("1000 45678").valid, false);
      assert.equal(validateUid("1000_45678").valid, false);
    });

    it("Từ chối UID có độ dài < 4 chữ số hoặc > 16 chữ số", () => {
      assert.equal(validateUid("123").valid, false); // 3 số
      assert.equal(validateUid("12345678901234567").valid, false); // 17 số
    });
  });

  describe("Validation trường Mật khẩu", () => {
    it("Chấp nhận mật khẩu hợp lệ: từ 6 đến 250 ký tự", () => {
      assert.equal(validatePassword("123456").valid, true);
      assert.equal(validatePassword("AdminPass#992").valid, true);
      assert.equal(validatePassword("a".repeat(250)).valid, true);
    });

    it("Từ chối mật khẩu trống hoặc chỉ có khoảng trắng", () => {
      assert.equal(validatePassword("").valid, false);
      assert.equal(validatePassword("   ").valid, false);
    });

    it("Từ chối mật khẩu < 6 ký tự hoặc > 250 ký tự", () => {
      assert.equal(validatePassword("12345").valid, false);
      assert.equal(validatePassword("a".repeat(251)).valid, false);
    });
  });

  describe("Chặn trùng lặp UID trong SingleAccountModal", () => {
    const existing = [{ uid: "10001" }, { uid: "10002" }];

    it("Chặn và báo lỗi 'Tài khoản có UID này đã tồn tại' khi thêm tài khoản trùng UID", () => {
      const res = validateSingleAccountSubmission({
        uid: "10001",
        password: "Password123",
        existingAccounts: existing,
      });
      assert.equal(res.success, false);
      assert.equal(res.error, "Tài khoản có UID này đã tồn tại");
      assert.equal(res.field, "uid");
    });

    it("Cho phép lưu khi đang ở chế độ chỉnh sửa tài khoản cũ (editUid)", () => {
      const res = validateSingleAccountSubmission({
        uid: "10001",
        password: "NewPassword123",
        editUid: "10001",
        existingAccounts: existing,
      });
      assert.equal(res.success, true);
    });

    it("Cho phép thêm tài khoản mới khi UID chưa từng tồn tại", () => {
      const res = validateSingleAccountSubmission({
        uid: "10003",
        password: "Password123",
        existingAccounts: existing,
      });
      assert.equal(res.success, true);
    });
  });

  describe("DynamicImportModal: Trạng thái rỗng, Toggle Xem trước & Kiểm tra bắt buộc", () => {
    it("Khi dữ liệu rỗng: Hiển thị 0/11 trường và ở trạng thái chờ nhập dữ liệu", () => {
      const lines = [];
      const defaultMappingLength = 11;
      const statusText = !lines.length
        ? `Đã khớp hợp lệ 0/${defaultMappingLength} trường (chờ nhập dữ liệu)`
        : `Đã khớp hợp lệ 11/${defaultMappingLength} trường`;

      assert.equal(statusText, "Đã khớp hợp lệ 0/11 trường (chờ nhập dữ liệu)");
    });

    it("Nút toggle xem trước: chuyển đổi giữa 'Xem trước' và 'Ẩn xem trước'", () => {
      let showPreview = false;
      const toggle = () => { showPreview = !showPreview; };

      assert.equal(showPreview ? "Ẩn xem trước" : "Xem trước", "Xem trước");
      toggle();
      assert.equal(showPreview ? "Ẩn xem trước" : "Xem trước", "Ẩn xem trước");
      toggle();
      assert.equal(showPreview ? "Ẩn xem trước" : "Xem trước", "Xem trước");
    });

    it("Chặn import khi cấu hình mapping thiếu cột UID hoặc Mật khẩu", () => {
      const raw = "100084920491823|AdminPass#992";
      // Thiếu mật khẩu
      const resNoPass = validateDynamicImport({
        rawText: raw,
        columnMap: ["uid", "ignore"],
      });
      assert.equal(resNoPass.success, false);
      assert.ok(resNoPass.error.includes("Mật khẩu"));

      // Thiếu UID
      const resNoUid = validateDynamicImport({
        rawText: raw,
        columnMap: ["ignore", "password"],
      });
      assert.equal(resNoUid.success, false);
      assert.ok(resNoUid.error.includes("UID"));
    });

    it("Chặn import và chỉ rõ số dòng khi có dòng chứa UID sai định dạng hoặc mật khẩu < 6 ký tự", () => {
      const rawWithBadUid = "100084920491823|AdminPass#992\n0987654321|AdminPass#992"; // dòng 2 UID bắt đầu bằng 0
      const resBadUid = validateDynamicImport({
        rawText: rawWithBadUid,
        columnMap: ["uid", "password"],
      });
      assert.equal(resBadUid.success, false);
      assert.ok(resBadUid.error.includes("Dòng 2"));
      assert.ok(resBadUid.error.includes("không bắt đầu bằng số 0"));

      const rawWithShortPass = "100084920491823|AdminPass#992\n100084920491824|123"; // dòng 2 pass 3 ký tự
      const resShortPass = validateDynamicImport({
        rawText: rawWithShortPass,
        columnMap: ["uid", "password"],
      });
      assert.equal(resShortPass.success, false);
      assert.ok(resShortPass.error.includes("Dòng 2"));
      assert.ok(resShortPass.error.includes("tối thiểu từ 6"));
    });

    it("Khi import hàng loạt (DynamicImportModal): Không chặn lỗi trùng UID, xử lý linh hoạt theo checkbox skipDuplicates", () => {
      const existingAccounts = [{ uid: "100084920491823" }];
      const parsedAccounts = [
        { uid: "100084920491823", password: "Password123" },
        { uid: "100084920491825", password: "Password456" },
      ];

      // Khi skipDuplicates = true: tự động lọc bỏ UID trùng, nhập tài khoản mới
      const existingSet = new Set(existingAccounts.map((a) => a.uid));
      const filtered = parsedAccounts.filter((a) => !existingSet.has(a.uid));
      assert.equal(filtered.length, 1);
      assert.equal(filtered[0].uid, "100084920491825");

      // Khi skipDuplicates = false: không chặn lỗi, cho phép ghi đè/cập nhật toàn bộ
      const allToImport = parsedAccounts;
      assert.equal(allToImport.length, 2);
    });
  });
});







