import { Account } from "@/lib/api_client";

export const COUNTRY_LIST = [
  {
    code: "+84",
    label: "VN (+84) - Việt Nam",
    flag: (
      <svg viewBox="0 0 30 20" className="w-5 h-3.5 rounded-[2px] overflow-hidden shrink-0 shadow-sm border border-white/10">
        <rect width="30" height="20" fill="#DA251D" />
        <polygon
          points="15,4 16.5,8.8 21.5,8.8 17.5,11.8 19,16.5 15,13.5 11,16.5 12.5,11.8 8.5,8.8 13.5,8.8"
          fill="#FFFF00"
        />
      </svg>
    ),
  },
  {
    code: "+1",
    label: "US (+1) - Hoa Kỳ",
    flag: (
      <svg viewBox="0 0 30 20" className="w-5 h-3.5 rounded-[2px] overflow-hidden shrink-0 shadow-sm border border-white/10">
        <rect width="30" height="20" fill="#B22234" />
        <path d="M0,3.08h30M0,6.15h30M0,9.23h30M0,12.31h30M0,15.38h30M0,18.46h30" stroke="#FFF" strokeWidth="1.54" />
        <rect width="12" height="10.8" fill="#3C3B6E" />
      </svg>
    ),
  },
  {
    code: "+63",
    label: "PH (+63) - Philippines",
    flag: (
      <svg viewBox="0 0 30 20" className="w-5 h-3.5 rounded-[2px] overflow-hidden shrink-0 shadow-sm border border-white/10">
        <rect width="30" height="10" fill="#0038A8" />
        <rect y="10" width="30" height="10" fill="#CE1126" />
        <polygon points="0,0 12,10 0,20" fill="#FFFFFF" />
        <circle cx="4" cy="10" r="2" fill="#FCD116" />
      </svg>
    ),
  },
  {
    code: "+62",
    label: "ID (+62) - Indonesia",
    flag: (
      <svg viewBox="0 0 30 20" className="w-5 h-3.5 rounded-[2px] overflow-hidden shrink-0 shadow-sm border border-white/10">
        <rect width="30" height="10" fill="#FF0000" />
        <rect y="10" width="30" height="10" fill="#FFFFFF" />
      </svg>
    ),
  },
  {
    code: "+66",
    label: "TH (+66) - Thái Lan",
    flag: (
      <svg viewBox="0 0 30 20" className="w-5 h-3.5 rounded-[2px] overflow-hidden shrink-0 shadow-sm border border-white/10">
        <rect width="30" height="20" fill="#A51931" />
        <rect y="3.33" width="30" height="13.34" fill="#F4F5F8" />
        <rect y="6.67" width="30" height="6.66" fill="#2D2A4A" />
      </svg>
    ),
  },
  {
    code: "+81",
    label: "JP (+81) - Nhật Bản",
    flag: (
      <svg viewBox="0 0 30 20" className="w-5 h-3.5 rounded-[2px] overflow-hidden shrink-0 shadow-sm border border-white/10 bg-white">
        <rect width="30" height="20" fill="#FFFFFF" />
        <circle cx="15" cy="10" r="6" fill="#BC002D" />
      </svg>
    ),
  },
  {
    code: "+82",
    label: "KR (+82) - Hàn Quốc",
    flag: (
      <svg viewBox="0 0 30 20" className="w-5 h-3.5 rounded-[2px] overflow-hidden shrink-0 shadow-sm border border-white/10 bg-white">
        <rect width="30" height="20" fill="#FFFFFF" />
        <circle cx="15" cy="10" r="5" fill="#CD2E3A" />
        <path d="M15,10 a2.5,2.5 0 0,0 0,-5 a2.5,2.5 0 0,1 0,5 a2.5,2.5 0 0,1 0,5 a2.5,2.5 0 0,0 0,-5" fill="#0047A0" />
      </svg>
    ),
  },
  {
    code: "+44",
    label: "GB (+44) - Vương Quốc Anh",
    flag: (
      <svg viewBox="0 0 30 20" className="w-5 h-3.5 rounded-[2px] overflow-hidden shrink-0 shadow-sm border border-white/10">
        <rect width="30" height="20" fill="#012169" />
        <path d="M0,0 L30,20 M30,0 L0,20" stroke="#FFF" strokeWidth="3" />
        <path d="M0,0 L30,20 M30,0 L0,20" stroke="#C8102E" strokeWidth="1.5" />
        <path d="M15,0 V20 M0,10 H30" stroke="#FFF" strokeWidth="5" />
        <path d="M15,0 V20 M0,10 H30" stroke="#C8102E" strokeWidth="3" />
      </svg>
    ),
  },
];

export const STANDARD_GEMINI_MODELS = [
  "gemini-2.5-flash",
  "gemini-3.8-flash",
  "gemini-3.6-flash",
  "gemini-3.5-flash",
  "gemini-3.5-flash-lite",
  "gemini-3.1-flash-lite",
  "gemini-2.5-flash-lite",
];

export interface ParsedPageData {
  page_name: string;
  phone?: string;
  email?: string;
  address?: string;
}

export function cleanFieldPrefix(val: string, type: "phone" | "email" | "address"): string {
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

export function detectDelimiter(rawText: string): string {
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

  // Pipe has highest priority in Facebook tool workflows
  if (countPipe > 0 && countPipe >= countTab && countPipe >= countSemicolon) return "|";
  if (countTab > 0 && countTab >= countPipe && countTab >= countSemicolon) return "\\t";
  if (countSemicolon > 0 && countSemicolon >= countComma) return ";";
  if (countComma > 0) return ",";

  return "|";
}

export function parsePageLines(rawText: string, sep: string): ParsedPageData[] {
  const effectiveSep = !sep || sep.trim() === "" ? "|" : sep;
  const lines = rawText.split("\n").map((l) => l.trim()).filter(Boolean);
  const items: ParsedPageData[] = [];

  for (const line of lines) {
    let parts: string[] = [];
    if (effectiveSep === "\\t" || effectiveSep === "\t") {
      parts = line.split("\t");
    } else {
      parts = line.split(effectiveSep);
    }
    parts = parts.map((p) => p.trim().replace(/^["']|["']$/g, "").trim());

    if (parts.length === 0 || !parts[0]) continue;

    // Skip CSV / table header rows if present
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

export interface PageValidationResult {
  isValid: boolean;
  errors: string[];
  isNameMissing: boolean;
  isPhoneMissing: boolean;
  isPhoneInvalid: boolean;
  isEmailMissing: boolean;
  isEmailInvalid: boolean;
  isAddressMissing: boolean;
  isAddressInvalid: boolean;
  isDuplicateInList?: boolean;
  isDuplicateForUid?: boolean;
  earlierRound?: number;
}

export function validatePageItem(
  item: ParsedPageData,
  duplicateContext?: {
    isDuplicateInList?: boolean;
    isDuplicateForUid?: boolean;
    earlierRound?: number;
  }
): PageValidationResult {
  const errors: string[] = [];

  // 1. Tên Page: bắt buộc
  const isNameMissing = !item.page_name || item.page_name.trim().length === 0;
  if (isNameMissing) {
    errors.push("Thiếu tên Fanpage");
  }

  // 2. Số điện thoại: bắt buộc, chuẩn hóa ký tự phân tách và kiểm tra định dạng
  const rawPhone = (item.phone || "").trim();
  const isPhoneMissing = rawPhone.length === 0;
  let isPhoneInvalid = false;
  if (isPhoneMissing) {
    errors.push("Thiếu số điện thoại");
  } else {
    // Làm sạch dấu cách, chấm, gạch nối, ngoặc
    const cleanDigits = rawPhone.replace(/[\s\-\.\(\)]/g, "");
    // Chuẩn Việt Nam: 10 chữ số, đầu 03, 05, 07, 08, 09 hoặc +84/84
    const isVnPhone = /^(0|\+?84)(3|5|7|8|9)[0-9]{8}$/.test(cleanDigits);
    // Chuẩn quốc tế E.164: 8 đến 15 chữ số
    const isIntlPhone = /^\+?[1-9][0-9]{7,14}$/.test(cleanDigits);
    // Chặn số giả lập lặp vô nghĩa (như 0000000000, 1111111111)
    const isRepeatedDigits = /^(\d)\1{7,}$/.test(cleanDigits.replace(/^\+/, ""));

    if ((!isVnPhone && !isIntlPhone) || isRepeatedDigits) {
      isPhoneInvalid = true;
      errors.push("Số điện thoại không hợp lệ (cần 10 số đầu 03/05/07/08/09 hoặc 8-15 số quốc tế)");
    }
  }

  // 3. Email: bắt buộc và phải chứa @ và tên miền hợp lệ
  const rawEmail = (item.email || "").trim();
  const isEmailMissing = rawEmail.length === 0;
  let isEmailInvalid = false;
  if (isEmailMissing) {
    errors.push("Thiếu Email");
  } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(rawEmail)) {
    isEmailInvalid = true;
    errors.push("Email không đúng cấu trúc (thiếu @ hoặc tên miền)");
  }

  // 4. Địa chỉ: bắt buộc, tối thiểu 5 ký tự và phải chứa tên địa danh có nghĩa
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

  // 5. Kiểm tra trùng lặp
  const isDuplicateForUid = !!duplicateContext?.isDuplicateForUid;
  const isDuplicateInList = !!duplicateContext?.isDuplicateInList;
  if (duplicateContext?.earlierRound) {
    errors.push(`Tài khoản này đã được gán tạo page '${item.page_name}' ở Vòng ${duplicateContext.earlierRound} (Trùng lặp qua các vòng)`);
  } else if (isDuplicateForUid) {
    errors.push(`Tài khoản này bị gán tạo page '${item.page_name}' nhiều lần ở các vòng khác nhau (Trùng lặp)`);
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
    earlierRound: duplicateContext?.earlierRound,
  };
}

export function deduplicatePageLines(
  rawText: string,
  sep: string
): { newText: string; duplicateCount: number } {
  const effectiveSep = !sep || sep.trim() === "" ? "|" : sep;
  const lines = rawText.split("\n");
  const seenNames = new Set<string>();
  const uniqueLines: string[] = [];
  let duplicateCount = 0;

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) continue;

    let parts: string[] = [];
    if (effectiveSep === "\\t" || effectiveSep === "\t") {
      parts = trimmed.split("\t");
    } else {
      parts = trimmed.split(effectiveSep);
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

// Generate Avatar initials & color
export function getAvatarInfo(name?: string, uid?: string) {
  const display = name?.trim() || uid || "FB";
  const words = display.split(" ").filter(Boolean);
  let initials = "FB";
  if (words.length >= 2) {
    initials = (words[0][0] + words[words.length - 1][0]).toUpperCase();
  } else if (words.length === 1 && words[0].length >= 2) {
    initials = words[0].substring(0, 2).toUpperCase();
  } else if (uid) {
    initials = uid.substring(uid.length - 2).toUpperCase();
  }

  const colors = [
    "bg-blue-600 text-blue-100",
    "bg-indigo-600 text-indigo-100",
    "bg-cyan-600 text-cyan-100",
    "bg-sky-600 text-sky-100",
    "bg-violet-600 text-violet-100",
    "bg-teal-600 text-teal-100",
  ];
  const charCode = initials.charCodeAt(0) + (initials.charCodeAt(1) || 0);
  const colorClass = colors[charCode % colors.length];

  return { initials, colorClass };
}

export function getAccountBadge(account: Account) {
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
  if (rawStatus === "checkpoint") {
    return {
      label: "Checkpoint",
      className: "bg-[#4B351E] border border-[#8C5E28] text-[#FFC977]",
      dot: "bg-[#FFB95C]",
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

export function getLoginBadge(account: Account) {
  const status = account.login_status || (account.cookie ? "logged_in" : "not_logged_in");
  if (status === "failed") {
    return {
      label: "Đăng nhập lỗi",
      className: "bg-[#481D27] border border-[#743A45] text-[#FFAAA9]",
      dot: "bg-[#FF7B7B]",
    };
  }
  if (status === "logged_in") {
    return {
      label: "Đã đăng nhập",
      className: "bg-emerald-950/70 border border-emerald-800/70 text-emerald-400",
      dot: "bg-emerald-400",
    };
  }
  return {
    label: "Chưa đăng nhập",
    className: "bg-[#252E3E] border border-[#37445A] text-[#AEB6C7]",
    dot: "bg-[#8992A3]",
  };
}

