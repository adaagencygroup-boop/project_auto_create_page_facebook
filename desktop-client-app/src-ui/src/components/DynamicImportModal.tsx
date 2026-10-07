"use client";

import React, { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { Account } from "@/lib/api_client";
import { useToast } from "@/components/common/Alert";
import ConfirmDialog from "@/components/common/ConfirmDialog";
import {
  Braces, Check, ChevronDown, CircleCheck, Eye, EyeOff, Info, ListFilter,
  ShieldCheck, Sparkles, Trash2, Upload, UserRoundPlus, X,
} from "lucide-react";

interface Props {
  isOpen: boolean;
  onClose: () => void;
  onImport: (accounts: Account[], checkAfterImport: boolean) => Promise<boolean>;
  existingAccounts?: Account[];
}

type AccountField = Exclude<keyof Account, "id"> | "ignore";

const FIELD_OPTIONS: Array<{ value: AccountField; label: string; shortLabel: string }> = [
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

const DEFAULT_MAPPING: AccountField[] = [
  "uid", "password", "two_fa", "cookie", "token", "email",
  "pass_mail", "mail_recovery", "token_hotmail", "client_id", "proxy",
];

const DELIMITERS = [
  { value: "|", label: "| (dấu gạch đứng – mặc định)" },
  { value: ":", label: ": (dấu hai chấm)" },
  { value: ",", label: ", (dấu phẩy)" },
  { value: "\t", label: "Tab" },
];



// chuan hoa user va email
function normalizeImportedValue(value: string) {
  const normalized = value.trim().replace(/\\_/g, "_");
  const markdownEmail = normalized.match(/^\[([^\]]+@[^\]]+)\]\(mailto:[^)]+\)$/i);
  return markdownEmail?.[1] || normalized;
}

//tu dong nhan dang
function detectColumnMapping(lines: string[], delimiter: string, columnCount: number): AccountField[] {
  const mapping = Array.from<AccountField>({ length: columnCount }).fill("ignore");
  const samplesByColumn = Array.from({ length: columnCount }, (_, columnIndex) =>
    lines.slice(0, 50)
      .map((line) => normalizeImportedValue(line.split(delimiter)[columnIndex] || ""))
      .filter(Boolean),
  );
  const allMatch = (samples: string[], pattern: RegExp) => samples.length > 0 && samples.every((value) => pattern.test(value));
  const someMatch = (samples: string[], pattern: RegExp) => samples.length > 0 && samples.some((value) => pattern.test(value));

  const assignedFields = new Set<AccountField>();

  // 1. Nhận diện Proxy trước (tránh nhầm với token hoặc UUID)
  samplesByColumn.forEach((samples, index) => {
    if (!samples.length || assignedFields.has("proxy")) return;
    if (samples.every((value) => /^(?:(?:https?:\/\/)?(?:[^\s:@]+:[^\s:@]+@)?(?:\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}|[\w.-]+):\d{2,5}(?::[^:|]+){0,2})$/.test(value))) {
      mapping[index] = "proxy";
      assignedFields.add("proxy");
    }
  });

  // 2. Nhận diện Cookie chuỗi (chứa c_user và xs)
  samplesByColumn.forEach((samples, index) => {
    if (!samples.length || mapping[index] !== "ignore" || assignedFields.has("cookie")) return;
    if (samples.every((value) => /(?:^|;)\s*c_user=\d+/i.test(value) && /(?:^|;)\s*xs=/i.test(value))) {
      mapping[index] = "cookie";
      assignedFields.add("cookie");
    }
  });

  // 3. Nhận diện Access Token Facebook (bắt đầu bằng EAAA)
  samplesByColumn.forEach((samples, index) => {
    if (!samples.length || mapping[index] !== "ignore" || assignedFields.has("token")) return;
    if (allMatch(samples, /^EAAA/i)) {
      mapping[index] = "token";
      assignedFields.add("token");
    }
  });

  // 4. Nhận diện UID (chuỗi 5-20 số)
  samplesByColumn.forEach((samples, index) => {
    if (!samples.length || mapping[index] !== "ignore" || assignedFields.has("uid")) return;
    if (allMatch(samples, /^\d{5,20}$/)) {
      mapping[index] = "uid";
      assignedFields.add("uid");
    }
  });

  // 5. Nhận diện 2FA Secret Key (base32 16-64 ký tự)
  samplesByColumn.forEach((samples, index) => {
    if (!samples.length || mapping[index] !== "ignore" || assignedFields.has("two_fa")) return;
    if (allMatch(samples, /^[A-Z2-7]{16,64}$/)) {
      mapping[index] = "two_fa";
      assignedFields.add("two_fa");
    }
  });

  // 6. Nhận diện Email (Cột email đầu tiên gán 'email', cột email thứ hai gán 'mail_recovery')
  samplesByColumn.forEach((samples, index) => {
    if (!samples.length || mapping[index] !== "ignore") return;
    if (allMatch(samples, /^[^\s@]+@[^\s@]+\.[^\s@]+$/i)) {
      if (!assignedFields.has("email")) {
        mapping[index] = "email";
        assignedFields.add("email");
      } else if (!assignedFields.has("mail_recovery")) {
        mapping[index] = "mail_recovery";
        assignedFields.add("mail_recovery");
      }
    }
  });

  // 7. Nhận diện Hotmail Token (chuỗi token MSA/Hotmail dài đặc trưng)
  samplesByColumn.forEach((samples, index) => {
    if (!samples.length || mapping[index] !== "ignore" || assignedFields.has("token_hotmail")) return;
    if (someMatch(samples, /^(?:M\.C\d+_|MsaArtifacts|EwB)/i) || (samples.every((v) => v.length > 120 && !v.startsWith("EAAA")))) {
      mapping[index] = "token_hotmail";
      assignedFields.add("token_hotmail");
    }
  });

  // 8. Nhận diện Client ID (UUID)
  samplesByColumn.forEach((samples, index) => {
    if (!samples.length || mapping[index] !== "ignore") return;
    if (allMatch(samples, /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i)) {
      if (!assignedFields.has("client_id")) {
        mapping[index] = "client_id";
        assignedFields.add("client_id");
      } else {
        // Cột UUID thứ hai trở đi (Tenant ID hoặc ID phụ) -> Bỏ qua, KHÔNG gán nhầm vào proxy
        mapping[index] = "ignore";
      }
    }
  });

  // 9. Heuristic theo vị trí cho Password và Pass Mail
  const uidIndex = mapping.indexOf("uid");
  if (uidIndex >= 0 && uidIndex + 1 < columnCount && mapping[uidIndex + 1] === "ignore" && !assignedFields.has("password")) {
    mapping[uidIndex + 1] = "password";
    assignedFields.add("password");
  }

  const emailIndex = mapping.indexOf("email");
  if (emailIndex >= 0 && emailIndex + 1 < columnCount && mapping[emailIndex + 1] === "ignore" && !assignedFields.has("pass_mail")) {
    mapping[emailIndex + 1] = "pass_mail";
    assignedFields.add("pass_mail");
  }

  // 10. Điền các trường còn lại theo thứ tự DEFAULT_MAPPING (nếu chưa gán)
  mapping.forEach((field, index) => {
    if (field === "ignore" && index < DEFAULT_MAPPING.length) {
      const fallback = DEFAULT_MAPPING[index];
      if (fallback && !assignedFields.has(fallback)) {
        mapping[index] = fallback;
        assignedFields.add(fallback);
      }
    }
  });

  // 11. Đảm bảo tính toàn vẹn: Mỗi trường chỉ xuất hiện duy nhất 1 lần
  const finalUsed = new Set<AccountField>();
  return mapping.map((field) => {
    if (field === "ignore") return "ignore";
    if (finalUsed.has(field)) return "ignore";
    finalUsed.add(field);
    return field;
  });
}

function truncateValue(value: unknown, visible = 16) {
  const text = String(value || "");
  if (!text) return "—";
  return text.length > visible ? `${text.slice(0, visible)}...` : text;
}

export default function DynamicImportModal({ isOpen, onClose, onImport, existingAccounts = [] }: Props) {
  const toast = useToast();
  const [mounted, setMounted] = useState(false);
  const [rawText, setRawText] = useState("");
  const [delimiter, setDelimiter] = useState("|");
  const [columnMap, setColumnMap] = useState<AccountField[]>(DEFAULT_MAPPING);
  const [skipDuplicates, setSkipDuplicates] = useState(true);
  const [showOverwriteConfirm, setShowOverwriteConfirm] = useState(false);
  const [checkAfterImport, setCheckAfterImport] = useState(true);
  const [isImporting, setIsImporting] = useState(false);
  const [showPreview, setShowPreview] = useState(false);
  const [mappingManuallyEdited, setMappingManuallyEdited] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const handleToggleSkipDuplicates = (checked: boolean) => {
    if (!checked) {
      // Khi người dùng bấm BỎ TÍCH -> hiển thị Confirm Dialog để xác nhận ghi đè
      setShowOverwriteConfirm(true);
    } else {
      // Khi người dùng tích lại -> bật lại chế độ tự động bỏ qua trùng lặp
      setSkipDuplicates(true);
    }
  };

  const lines = useMemo(
    () => rawText.split(/\r?\n/).map((line) => line.trim()).filter(Boolean).slice(0, 100),
    [rawText],
  );

  const detectedColumnCount = useMemo(() => {
    if (!lines.length) return DEFAULT_MAPPING.length;
    return Math.max(...lines.slice(0, 50).map((line) => line.split(delimiter).length), 1);
  }, [delimiter, lines]);

  //ket qua tu dong nhan dang
  const suggestedColumnMap = useMemo(
    () => detectColumnMapping(lines, delimiter, detectedColumnCount),
    [delimiter, detectedColumnCount, lines],
  );

  useEffect(() => {
    if (lines.length && !mappingManuallyEdited) {
      setColumnMap(suggestedColumnMap);
      return;
    }
    setColumnMap((current) => {
      if (current.length >= detectedColumnCount) return current;
      return Array.from({ length: detectedColumnCount }, (_, index) => current[index] || DEFAULT_MAPPING[index] || "ignore");
    });
  }, [detectedColumnCount, lines.length, mappingManuallyEdited, suggestedColumnMap]);

  const parsedAccounts = useMemo(() => {
    const parsed: Account[] = [];
    const seen = new Set<string>();
    for (const line of lines) {
      const values = line.split(delimiter).map(normalizeImportedValue);
      const account: Account = { uid: "" };
      values.forEach((value, index) => {
        const field = columnMap[index];
        if (field && field !== "ignore") (account as unknown as Record<string, unknown>)[field] = value;
      });
      if (!account.uid || seen.has(account.uid)) continue;
      seen.add(account.uid);
      parsed.push(account);
    }
    return parsed;
  }, [columnMap, delimiter, lines]);

  const existingUidSet = useMemo(() => new Set(existingAccounts.map((account) => account.uid)), [existingAccounts]);
  const accountsToImport = useMemo(
    () => skipDuplicates ? parsedAccounts.filter((account) => !existingUidSet.has(account.uid)) : parsedAccounts,
    [existingUidSet, parsedAccounts, skipDuplicates],
  );
  const skippedExistingCount = parsedAccounts.length - accountsToImport.length;

  const visibleColumnCount = Math.max(detectedColumnCount, DEFAULT_MAPPING.length);
  const activeMappings = columnMap.slice(0, visibleColumnCount).filter((field) => field !== "ignore");
  const mappedFieldCount = new Set(activeMappings).size;
  const hasUidMapping = activeMappings.includes("uid");
  const hasPasswordMapping = activeMappings.includes("password");
  const hasDuplicateMappings = activeMappings.some((field, index) => activeMappings.indexOf(field) !== index);
  const canImport = accountsToImport.length > 0 && hasUidMapping && hasPasswordMapping && !hasDuplicateMappings && !isImporting;

  const previewColumns = useMemo(() => {
    const list: Array<{ index: number; field: AccountField; shortLabel: string }> = [];
    columnMap.slice(0, visibleColumnCount).forEach((field, index) => {
      if (field && field !== "ignore") {
        const option = FIELD_OPTIONS.find((opt) => opt.value === field);
        list.push({
          index,
          field,
          shortLabel: option?.shortLabel || field.toUpperCase(),
        });
      }
    });
    if (!list.length) {
      DEFAULT_MAPPING.forEach((field, index) => {
        const option = FIELD_OPTIONS.find((opt) => opt.value === field);
        list.push({
          index,
          field,
          shortLabel: option?.shortLabel || field.toUpperCase(),
        });
      });
    }
    return list;
  }, [columnMap, visibleColumnCount]);

  useEffect(() => {
    if (isOpen) {
      setShowPreview(false);
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !isImporting) onClose();
    };
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [isImporting, isOpen, onClose]);

  if (!isOpen || !mounted) return null;

  const resetForm = () => {
    setRawText("");
    setColumnMap(DEFAULT_MAPPING);
    setMappingManuallyEdited(false);
    setShowPreview(false);
  };

  const handleImport = async () => {
    // 1. Kiểm tra dữ liệu rỗng
    if (!rawText.trim() || !lines.length) {
      toast.error("Vui lòng dán dữ liệu tài khoản vào khung nhập!", "LỖI NHẬP TÀI KHOẢN");
      return;
    }

    // Kiểm tra giới hạn tối đa 100 tài khoản
    const totalLinesCount = rawText.split(/\r?\n/).map((line) => line.trim()).filter(Boolean).length;
    if (totalLinesCount > 100) {
      toast.error(
        `Bạn đang nhập ${totalLinesCount} tài khoản. Hệ thống chỉ cho phép tối đa 100 tài khoản cho mỗi lần import!`,
        "VƯỢT QUÁ GIỚI HẠN"
      );
      return;
    }

    // 2. Chặn import và hiển thị thông báo lỗi khi thiếu các trường bắt buộc (UID hoặc Mật khẩu) trong Field Mapping
    if (!hasUidMapping && !hasPasswordMapping) {
      toast.error(
        "Thiếu trường bắt buộc: Cần cấu hình cả cột UID và Mật khẩu trong Field Mapping để thực hiện import!",
        "THIẾU TRƯỜNG BẮT BUỘC"
      );
      return;
    }
    if (!hasUidMapping) {
      toast.error(
        "Thiếu trường bắt buộc: Cần cấu hình cột UID (Facebook ID) trong Field Mapping!",
        "THIẾU CỘT UID"
      );
      return;
    }
    if (!hasPasswordMapping) {
      toast.error(
        "Thiếu trường bắt buộc: Cần cấu hình cột Mật khẩu (Pass) trong Field Mapping!",
        "THIẾU CỘT MẬT KHẨU"
      );
      return;
    }

    if (hasDuplicateMappings) {
      toast.error(
        "Cấu hình mapping không hợp lệ: Mỗi trường chỉ được gán cho một cột duy nhất.",
        "LỖI FIELD MAPPING"
      );
      return;
    }

    // 3. Validate từng dòng dữ liệu (UID và Mật khẩu bắt buộc và đúng quy cách)
    const uidRegex = /^[1-9][0-9]{3,15}$/;
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      const values = line.split(delimiter).map(normalizeImportedValue);
      const rowNumber = i + 1;
      const acc: Partial<Record<AccountField, string>> = {};
      values.forEach((value, index) => {
        const field = columnMap[index];
        if (field && field !== "ignore") acc[field] = value;
      });

      const rowUid = (acc.uid || "").trim();
      const rowPassword = (acc.password || "").trim();

      // Kiểm tra UID bắt buộc và đúng chuẩn
      if (!rowUid) {
        toast.error(`Dòng ${rowNumber}: Thiếu UID tài khoản! Yêu cầu nhập đầy đủ trường bắt buộc.`, "THIẾU DỮ LIỆU");
        return;
      }
      if (!uidRegex.test(rowUid)) {
        toast.error(
          `Dòng ${rowNumber}: UID "${rowUid}" không hợp lệ. UID chỉ được chứa 4-16 chữ số (0-9), không bắt đầu bằng số 0, không chứa chữ cái, ký tự đặc biệt hay khoảng trắng.`,
          "UID KHÔNG HỢP LỆ"
        );
        return;
      }

      // Kiểm tra Mật khẩu bắt buộc và đúng chuẩn độ dài 6-250 ký tự
      if (!rowPassword) {
        toast.error(`Dòng ${rowNumber}: Thiếu Mật khẩu tài khoản! Yêu cầu nhập đầy đủ trường bắt buộc.`, "THIẾU DỮ LIỆU");
        return;
      }
      if (rowPassword.length < 6 || rowPassword.length > 250) {
        toast.error(
          `Dòng ${rowNumber}: Mật khẩu không hợp lệ. Yêu cầu độ dài tối thiểu từ 6 đến 250 ký tự (hiện tại ${rowPassword.length} ký tự).`,
          "MẬT KHẨU KHÔNG HỢP LỆ"
        );
        return;
      }
    }

    if (accountsToImport.length === 0) {
      toast.warning("Tất cả tài khoản trong danh sách đã tồn tại trong hệ thống (đã bị bỏ qua do trùng lặp).", "THÔNG BÁO");
      return;
    }

    setIsImporting(true);
    try {
      const success = await onImport(accountsToImport, checkAfterImport);
      if (success) {
        resetForm();
        onClose();
      }
    } finally {
      setIsImporting(false);
    }
  };

  const modalContent = (
    <div
      className="fixed inset-0 z-[99999] flex items-center justify-center p-3 sm:p-5 bg-black/80 backdrop-blur-md animate-fadeIn select-none w-screen h-screen overflow-y-auto"
      style={{ top: 0, left: 0, right: 0, bottom: 0, margin: 0 }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="bulk-import-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !isImporting) onClose();
      }}
    >
      <div
        className="flex max-h-[90vh] w-full max-w-[1180px] flex-col overflow-hidden rounded-[20px] border border-[#293448] bg-[#151D2A] shadow-[0_28px_100px_rgba(0,0,0,.7)] font-inter animate-scaleUp"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="h-1 shrink-0 bg-gradient-to-r from-[#04BFF3] via-[#4B8EFF] to-[#7ED8F5]" />

        <header className="flex shrink-0 items-center justify-between border-b border-[#182232] px-5 py-4 sm:px-8 sm:py-5">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[12px] bg-[#14233D]/70 border border-[#1E3A66]/70 text-[#7BD0FF] shadow-inner">
              <UserRoundPlus className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <h2 id="bulk-import-title" className="text-[18px] font-bold text-[#DDE2F3] leading-[26px] font-vietnam">
                Nhập tài khoản Facebook
              </h2>
              <p className="text-[13px] font-normal text-[#C1C6D6] mt-0.5 leading-[20px] font-vietnam">
                Nhập danh sách tài khoản theo định dạng phân tách để tự động giải mã và lưu trữ an toàn
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isImporting}
            aria-label="Đóng"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#202936] text-[#B9C2D2] transition hover:bg-[#293547] hover:text-white cursor-pointer disabled:opacity-50"
          >
            <X className="h-4 w-4" />
          </button>
        </header>

        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4 sm:px-8 sm:py-5">
          <div className="grid gap-0 overflow-hidden rounded-[20px] border border-[#2B3547] bg-[#101824] xl:grid-cols-[1.17fr_.83fr]">
            <section className="flex min-h-[450px] flex-col border-b border-[#2B3547] p-4 sm:p-5 xl:border-b-0 xl:border-r">
              <div className="mb-4 flex items-center justify-between gap-3">
                <h3 className="flex items-center gap-2.5 text-[14px] font-bold text-white tracking-wide font-vietnam">
                  <Braces className="h-4 w-4 text-[#18B9F5]" />Dữ liệu tài khoản
                </h3>
                <span className="rounded-full border border-[#2A4059] bg-[#18283A] px-3 py-1 text-[11px] font-medium font-mono tracking-[.08em] text-[#2CB9F2]">
                  {lines.length.toLocaleString("vi-VN")} / 100 dòng
                </span>
              </div>

              <div className="grid min-h-[300px] flex-1 grid-cols-[44px_1fr] overflow-hidden rounded-xl border border-[#293447] bg-[#080F1C] focus-within:border-[#3E75C5]">
                <div aria-hidden="true" className="overflow-hidden border-r border-[#273143] bg-[#0C1421] py-4 text-right font-mono text-[12px] leading-[26px] text-[#626D80]">
                  {Array.from({ length: Math.max(14, rawText.split(/\r?\n/).length) }, (_, index) => <div key={index} className="pr-3">{String(index + 1).padStart(2, "0")}</div>)}
                </div>
                <textarea
                  value={rawText}
                  onChange={(event) => {
                    setRawText(event.target.value);
                  }}
                  spellCheck={false}
                  aria-label="Danh sách tài khoản"
                  placeholder={"100084920491823|AdminPass#992|JBSWY3DPEHPK3PXP|c_user=...|EAAAAUaZA...|user@gmail.com|MailPass@2024|recovery@mail.com|hot_tok_99182a|CID_4819204|103.142.12.88:8080:user:pass"}
                  className="min-h-[300px] w-full resize-none overflow-auto bg-transparent p-4 font-mono text-[12px] leading-[26px] text-[#16C8A2] outline-none placeholder:text-[#536477]"
                />
              </div>

              <div className="mt-4 flex flex-col gap-3 border-t border-[#263143] pt-3 sm:flex-row sm:items-center sm:justify-between">
                <label className="flex min-w-0 flex-1 items-center gap-2.5 text-[13px] text-[#A9B2C2] font-inter">
                  <span className="shrink-0">Ký tự phân cách:</span>
                  <span className="relative min-w-0 max-w-[210px] flex-1">
                    <select
                      value={delimiter}
                      onChange={(event) => {
                        setDelimiter(event.target.value);
                        setMappingManuallyEdited(false);
                      }}
                      className="h-9 w-full appearance-none truncate rounded-lg border border-[#2B374A] bg-[#151E2C] py-0 pl-3 pr-9 text-[13px] text-[#CDD4E1] outline-none focus:border-[#3F84DB]"
                    >
                      {DELIMITERS.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
                    </select>
                    <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8592A6]" />
                  </span>
                </label>
                <div className="flex shrink-0 items-center gap-2">
                  <button
                    type="button"
                    onClick={resetForm}
                    disabled={!rawText}
                    className="flex h-9 shrink-0 whitespace-nowrap items-center gap-2 rounded-lg border border-[#2B374A] bg-[#1A202B] hover:bg-[#242A36] px-3.5 text-[13px] font-medium text-[#AEB7C8] hover:text-white transition-colors cursor-pointer disabled:opacity-40"
                  >
                    <Trash2 className="h-4 w-4 shrink-0" />
                    <span>Xóa trắng</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowPreview((prev) => !prev)}
                    className={`flex h-9 shrink-0 whitespace-nowrap items-center gap-2 rounded-lg border px-3.5 text-[13px] font-medium transition cursor-pointer ${
                      showPreview
                        ? "border-[#2B374A] bg-[#1A202B] text-[#CBD3E3] hover:bg-[#242A36]"
                        : "border-[#176994] bg-[#11304A] text-[#27B8F4] hover:bg-[#173C59]"
                    }`}
                  >
                    {showPreview ? <EyeOff className="h-4 w-4 shrink-0" /> : <Eye className="h-4 w-4 shrink-0" />}
                    <span>{showPreview ? "Ẩn xem trước" : "Xem trước"}</span>
                  </button>
                </div>
              </div>
            </section>

            <section className="min-h-[450px] p-4 sm:p-5">
              {/* button tu dong nhan dang */}
              <div className="mb-4 flex items-center justify-between gap-3">
                <h3 className="flex items-center gap-2.5 text-[14px] font-bold text-white tracking-wide font-vietnam">
                  <ListFilter className="h-4 w-4 text-[#28B9F5]" />Field Mapping
                </h3>
                <button
                  type="button"
                  onClick={() => {
                    setColumnMap(suggestedColumnMap);
                    setMappingManuallyEdited(false);
                  }}
                  disabled={!lines.length}
                  className="flex h-7 shrink-0 whitespace-nowrap items-center gap-1.5 rounded-lg border border-[#28537B] bg-[#142A40] px-2.5 text-[11px] font-medium text-[#59BDF1] transition hover:bg-[#193650] cursor-pointer disabled:opacity-40"
                >
                  <Sparkles className="h-3.5 w-3.5 shrink-0" />
                  <span>Tự nhận dạng</span>
                </button>
              </div>
              <div className="max-h-[405px] space-y-2 overflow-y-auto pr-2">
                {/* mapping thu cong */}
                {Array.from({ length: visibleColumnCount }, (_, index) => (
                  <div key={index} className="flex h-[46px] items-center gap-3 rounded-xl border border-[#263143] bg-[#151E2B] px-3">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-[#2868B2] bg-[#17355D] text-[11px] font-semibold text-[#65A7FF]">{index + 1}</span>
                    <span className="min-w-[64px] flex-1 text-[13px] text-[#C9D0DE] font-inter">Cột {index + 1}</span>
                    <span className="relative w-[58%] min-w-0">
                      <select
                        value={columnMap[index] || "ignore"}
                        onChange={(event) => {
                          const next = [...columnMap];
                          next[index] = event.target.value as AccountField; //gan truong moi cho cot 
                          setColumnMap(next);//cap nhat mapping 
                          setMappingManuallyEdited(true); //danh dau da chon cot thu cong, ngan chan tu dong nhan dang ghi de
                        }}
                        className="h-8 w-full appearance-none truncate rounded-lg border border-[#2B374A] bg-[#0E1623] py-0 pl-3 pr-8 text-[12px] font-inter text-[#BEC7D7] outline-none focus:border-[#3F84DB]"
                      >
                        {FIELD_OPTIONS.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
                      </select>
                      <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#8592A6]" />
                    </span>
                  </div>
                ))}
              </div>
              {hasDuplicateMappings && <p className="mt-3 text-[12px] text-[#F7A69E] font-inter">Mỗi trường chỉ được gán cho một cột.</p>}
            </section>
          </div>

          <section className="mt-5">
              <div className={`${showPreview ? "mb-3" : ""} flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between`}>
                <h3 className="flex items-center gap-2.5 text-[14px] font-bold text-white tracking-wide font-vietnam">
                  <Eye className="h-4 w-4 text-[#43C3F3]" />Xem trước cấu trúc (3 dòng đầu tiên)
                </h3>
                <div className="flex items-center gap-3 text-[12px] font-inter">
                  <span className="rounded-lg border border-[#455064] bg-[#1B2331] px-3 py-1.5 font-semibold text-[#D4DAE7]">Nhận dạng: {parsedAccounts.length.toLocaleString("vi-VN")} tài khoản</span>
                  <span className={skippedExistingCount > 0 ? "text-[#F6BE6C]" : "text-[#778398]"}>{skippedExistingCount} UID đã có sẽ bỏ qua</span>
                  <span
                    className={`flex items-center gap-2 ${
                      !lines.length
                        ? "text-[#8E9BB0]"
                        : hasUidMapping && hasPasswordMapping && !hasDuplicateMappings
                        ? "text-[#3AD9A0]"
                        : "text-[#F6A89F]"
                    }`}
                  >
                    <span
                      className={`h-2 w-2 rounded-full ${
                        !lines.length
                          ? "bg-[#5B667A]"
                          : hasUidMapping && hasPasswordMapping && !hasDuplicateMappings
                          ? "bg-[#45E2A9] shadow-[0_0_8px_#45E2A9]"
                          : "bg-[#F08B83]"
                      }`}
                    />
                    {!lines.length
                      ? `Đã khớp hợp lệ 0/${DEFAULT_MAPPING.length} trường (chờ nhập dữ liệu)`
                      : hasDuplicateMappings
                      ? "Trùng trường mapping"
                      : !hasUidMapping && !hasPasswordMapping
                      ? "Thiếu cột UID và Mật khẩu"
                      : !hasUidMapping
                      ? "Thiếu cột UID"
                      : !hasPasswordMapping
                      ? "Thiếu cột Mật khẩu"
                      : `Đã khớp hợp lệ ${mappedFieldCount}/${DEFAULT_MAPPING.length} trường`}
                  </span>
                </div>
              </div>
              {showPreview && (
              <div className="overflow-x-auto rounded-xl border border-white/5 bg-[#080E19]/80 shadow-inner">
                <table className="w-full min-w-[1360px] text-left border-collapse">
                  <thead className="h-[40px] border-b border-white/5 bg-[#1A202B]/90 font-inter font-semibold text-[12px] leading-[16px] tracking-[0.55px] uppercase text-[#C1C6D6]">
                    <tr>
                      <th className="w-14 px-[16px] py-[10px] text-center shrink-0">#</th>
                      {previewColumns.map((col) => (
                        <th key={`${col.field}-${col.index}`} className="px-[14px] py-[10px] whitespace-nowrap">
                          {col.shortLabel}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5 font-inter text-[12px] text-[#C1C6D6]">
                    {parsedAccounts.slice(0, 3).map((account, index) => (
                      <tr key={`${account.uid}-${index}`} className="h-[44px] hover:bg-white/[0.02] transition-colors">
                        <td className="px-[16px] py-[8px] text-center text-[#8B90A0] font-mono text-[12px] font-medium">
                          {index + 1}
                        </td>
                        {previewColumns.map((col) => {
                          const val = (account as unknown as Record<string, unknown>)[col.field];
                          const rawStr = String(val ?? "");
                          const isUid = col.field === "uid";
                          const isPassword = col.field === "password" || col.field === "pass_mail";
                          const isHighlight = col.field === "two_fa" || col.field === "token";
                          const isProxy = col.field === "proxy";

                          let colorClass = "text-[#C1C6D6]";
                          if (isUid) colorClass = "font-semibold text-[#7BD0FF]";
                          else if (isPassword) colorClass = "text-[#F6BE6C]";
                          else if (isHighlight) colorClass = "text-[#ADC6FF]";
                          else if (isProxy) colorClass = "text-[#4EDEA3]";

                          const maxLen =
                            col.field === "email" || col.field === "mail_recovery" || col.field === "proxy" || col.field === "cookie"
                              ? 24
                              : 16;

                          return (
                            <td
                              key={`${col.field}-${col.index}`}
                              title={rawStr}
                              className={`truncate px-[14px] py-[8px] font-mono font-medium text-[12px] whitespace-nowrap max-w-[200px] ${colorClass}`}
                            >
                              {truncateValue(rawStr, maxLen)}
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                    {!parsedAccounts.length && (
                      <tr>
                        <td colSpan={previewColumns.length + 1} className="py-10 text-center font-inter text-[13px] text-[#8B90A0]">
                          Dán dữ liệu tài khoản để xem trước cấu trúc
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
              )}
            </section>

          <div className="mt-5 flex flex-col gap-3 rounded-xl bg-[#171F2C] px-4 py-3 text-[12px] font-inter text-[#BCC5D5] lg:flex-row lg:items-center lg:justify-between">
            <label className="flex cursor-pointer items-center gap-2.5">
              <input
                type="checkbox"
                checked={skipDuplicates}
                onChange={(event) => handleToggleSkipDuplicates(event.target.checked)}
                className="peer sr-only"
              />
              <span className={`flex h-5 w-5 items-center justify-center rounded border border-[#3B83E9] text-white peer-focus:ring-2 peer-focus:ring-[#4B8EFF]/30 ${skipDuplicates ? "bg-[#387FE8]" : "bg-transparent"}`}>
                <Check className={`h-3.5 w-3.5 ${skipDuplicates ? "opacity-100" : "opacity-0"}`} />
              </span>
              Tự động bỏ qua UID trùng lặp trong hệ thống
            </label>
            <label className="flex cursor-pointer items-center gap-2.5">
              <input
                type="checkbox"
                checked={checkAfterImport}
                onChange={(event) => setCheckAfterImport(event.target.checked)}
                className="peer sr-only"
              />
              <span className={`flex h-5 w-5 items-center justify-center rounded border border-[#3B83E9] text-white peer-focus:ring-2 peer-focus:ring-[#4B8EFF]/30 ${checkAfterImport ? "bg-[#387FE8]" : "bg-transparent"}`}>
                <Check className={`h-3.5 w-3.5 ${checkAfterImport ? "opacity-100" : "opacity-0"}`} />
              </span>
              Đánh dấu kiểm tra Live/Die sau khi import
            </label>
            <span className="flex items-center gap-2 text-[#73D8B5]"><ShieldCheck className="h-5 w-5" />Mã hóa AES-256 an toàn</span>
          </div>
        </div>

        <footer className="flex shrink-0 flex-col gap-3 border-t border-[#182232] bg-[#171F2A] px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-8">
          <p className="flex items-center gap-2 text-[13px] text-[#AAB4C5] font-inter"><Info className="h-4 w-4 text-[#8EB7FF]" />Dung lượng hỗ trợ tối đa 100 tài khoản mỗi lượt nhập</p>
          <div className="flex items-center justify-end gap-3">
            <button type="button" onClick={onClose} disabled={isImporting} className="h-[38px] px-5 rounded-[12px] bg-[#1A202B] hover:bg-[#242A36] border border-white/5 text-[#C1C6D6] hover:text-white text-[13px] font-semibold tracking-[0.13px] font-inter transition cursor-pointer disabled:opacity-50">Hủy</button>
            <button type="button" onClick={handleImport} disabled={isImporting || !rawText.trim()} className="flex h-[38px] min-w-[150px] items-center justify-center gap-[8px] rounded-[12px] bg-[#4B8EFF] hover:bg-[#3D7BE6] px-5 text-[13px] font-semibold text-white tracking-[0.13px] font-inter shadow-lg shadow-[#4B8EFF]/25 transition cursor-pointer disabled:cursor-not-allowed disabled:opacity-50 active:scale-95">{isImporting ? <><CircleCheck className="h-4 w-4 animate-pulse" />Đang import...</> : <><Upload className="h-4 w-4" />Import {accountsToImport.length > 0 ? `${accountsToImport.length} tài khoản` : "ngay"}</>}</button>
          </div>
        </footer>
      </div>

      {/* Confirm Dialog cảnh báo khi bỏ tích Tự động bỏ qua UID trùng lặp */}
      <ConfirmDialog
        isOpen={showOverwriteConfirm}
        onClose={() => setShowOverwriteConfirm(false)}
        onConfirm={() => {
          setSkipDuplicates(false);
          setShowOverwriteConfirm(false);
          toast.warning(
            "Đã tắt bỏ qua trùng lặp: Nếu có UID trùng trong danh sách, thông tin cũ sẽ bị ghi đè khi bấm Import!",
            "CHẾ ĐỘ GHI ĐÈ"
          );
        }}
        title="Xác nhận ghi đè thông tin tài khoản cũ"
        description="Khi bỏ chọn tính năng này, nếu danh sách có UID đã tồn tại trong hệ thống thì toàn bộ thông tin cũ (Mật khẩu, Cookie, 2FA, Token, Proxy...) sẽ bị GHI ĐÈ bằng thông tin mới. Bạn có chắc chắn muốn cho phép ghi đè không?"
        confirmText="Đồng ý ghi đè"
        cancelText="Hủy bỏ (Giữ bỏ qua)"
        variant="warning"
      />
    </div>
  );

  return typeof document !== "undefined" ? createPortal(modalContent, document.body) : null;
}
