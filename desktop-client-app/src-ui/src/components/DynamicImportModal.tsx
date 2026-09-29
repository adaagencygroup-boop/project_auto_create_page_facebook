"use client";

import React, { useEffect, useMemo, useState } from "react";
import { Account } from "@/lib/api_client";
import {
  Braces, Check, ChevronDown, CircleCheck, Eye, Info, ListFilter,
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

const PREVIEW_COLUMNS: Array<keyof Account> = ["uid", "password", "two_fa", "cookie", "token", "email"];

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

  samplesByColumn.forEach((samples, index) => {
    if (!samples.length) return;
    if (allMatch(samples, /^\d{5,20}$/)) mapping[index] = "uid";
    else if (allMatch(samples, /^EAAA/i)) mapping[index] = "token";
    else if (samples.every((value) => /(?:^|;)\s*c_user=\d+/i.test(value) && /(?:^|;)\s*xs=/i.test(value))) mapping[index] = "cookie";
    else if (allMatch(samples, /^[^\s@]+@[^\s@]+\.[^\s@]+$/i)) mapping[index] = "email";
    else if (allMatch(samples, /^[A-Z2-7]{16,64}$/)) mapping[index] = "two_fa";
    else if (samples.every((value) => /^(?:[\w.-]+):\d{2,5}(?::[^:|]+){0,2}$/.test(value))) mapping[index] = "proxy";
  });

  const uidIndex = mapping.indexOf("uid");
  if (uidIndex >= 0 && mapping[uidIndex + 1] === "ignore") mapping[uidIndex + 1] = "password";
  const emailIndex = mapping.indexOf("email");
  if (emailIndex >= 0 && mapping[emailIndex + 1] === "ignore") mapping[emailIndex + 1] = "pass_mail";

  const usedFields = new Set<AccountField>(mapping.filter((field) => field !== "ignore"));
  mapping.forEach((field, index) => {
    const fallback = DEFAULT_MAPPING[index];
    if (field === "ignore" && fallback && !usedFields.has(fallback)) {
      mapping[index] = fallback;
      usedFields.add(fallback);
    }
  });
  return mapping;
}

function truncateValue(value: unknown, visible = 16) {
  const text = String(value || "");
  if (!text) return "—";
  return text.length > visible ? `${text.slice(0, visible)}...` : text;
}

export default function DynamicImportModal({ isOpen, onClose, onImport, existingAccounts = [] }: Props) {
  const [rawText, setRawText] = useState("");
  const [delimiter, setDelimiter] = useState("|");
  const [columnMap, setColumnMap] = useState<AccountField[]>(DEFAULT_MAPPING);
  const [skipDuplicates, setSkipDuplicates] = useState(true);
  const [checkAfterImport, setCheckAfterImport] = useState(true);
  const [isImporting, setIsImporting] = useState(false);
  const [showPreview, setShowPreview] = useState(false);
  const [mappingManuallyEdited, setMappingManuallyEdited] = useState(false);

  const lines = useMemo(
    () => rawText.split(/\r?\n/).map((line) => line.trim()).filter(Boolean).slice(0, 10000),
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
  const hasDuplicateMappings = activeMappings.some((field, index) => activeMappings.indexOf(field) !== index);
  const canImport = accountsToImport.length > 0 && hasUidMapping && !hasDuplicateMappings && !isImporting;

  useEffect(() => {
    if (isOpen) setShowPreview(false);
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

  if (!isOpen) return null;

  const handleImport = async () => {
    if (!canImport) return;
    setIsImporting(true);
    try {
      if (await onImport(accountsToImport, checkAfterImport)) onClose();
    } finally {
      setIsImporting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 p-3 backdrop-blur-[3px] sm:p-5" role="dialog" aria-modal="true" aria-labelledby="bulk-import-title">
      <div className="flex max-h-[90vh] w-full max-w-[1180px] flex-col overflow-hidden rounded-[20px] border border-[#293448] bg-[#151D2A] shadow-[0_28px_100px_rgba(0,0,0,.7)] font-inter animate-scaleUp">
        <div className="h-1 shrink-0 bg-gradient-to-r from-[#04BFF3] via-[#4B8EFF] to-[#7ED8F5]" />

        <header className="flex shrink-0 items-center justify-between border-b border-[#182232] px-5 py-4 sm:px-8 sm:py-5">
          <div className="flex min-w-0 items-center gap-4">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#202B40] text-[#8EB7FF] shadow-[0_6px_24px_rgba(28,83,175,.18)]"><UserRoundPlus className="h-6 w-6" /></div>
            <div className="min-w-0">
              <h2 id="bulk-import-title" className="truncate text-xl font-bold tracking-[-.4px] text-[#E3E8F7] sm:text-[24px] sm:leading-8">Nhập tài khoản Facebook</h2>
              <p className="mt-1 hidden text-[13px] text-[#ADB6C7] sm:block">Nhập danh sách tài khoản theo định dạng phân tách để tự động giải mã và lưu trữ an toàn</p>
            </div>
          </div>
          <button type="button" onClick={onClose} disabled={isImporting} aria-label="Đóng" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#202936] text-[#B9C2D2] transition hover:bg-[#293547] hover:text-white disabled:opacity-50"><X className="h-5 w-5" /></button>
        </header>

        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4 sm:px-8 sm:py-5">
          <div className="grid gap-0 overflow-hidden rounded-[20px] border border-[#2B3547] bg-[#101824] xl:grid-cols-[1.17fr_.83fr]">
            <section className="flex min-h-[450px] flex-col border-b border-[#2B3547] p-4 sm:p-5 xl:border-b-0 xl:border-r">
              <div className="mb-4 flex items-center justify-between gap-3">
                <h3 className="flex items-center gap-3 text-[16px] font-semibold text-[#E0E6F3]"><Braces className="h-5 w-5 text-[#18B9F5]" />Dữ liệu tài khoản</h3>
                <span className="rounded-full border border-[#2A4059] bg-[#18283A] px-3 py-1 text-[12px] font-medium tracking-[.08em] text-[#2CB9F2]">{lines.length.toLocaleString("vi-VN")} / 10,000 dòng</span>
              </div>

              <div className="grid min-h-[300px] flex-1 grid-cols-[44px_1fr] overflow-hidden rounded-xl border border-[#293447] bg-[#080F1C] focus-within:border-[#3E75C5]">
                <div aria-hidden="true" className="overflow-hidden border-r border-[#273143] bg-[#0C1421] py-4 text-right font-mono text-[12px] leading-[26px] text-[#626D80]">
                  {Array.from({ length: Math.max(14, rawText.split(/\r?\n/).length) }, (_, index) => <div key={index} className="pr-3">{String(index + 1).padStart(2, "0")}</div>)}
                </div>
                <textarea value={rawText} onChange={(event) => setRawText(event.target.value)} spellCheck={false} aria-label="Danh sách tài khoản" placeholder={"100084920491823|AdminPass#992|JBSWY3DPEHPK3PXP|c_user=...|EAAAAUaZA...|user@gmail.com|MailPass@2024|recovery@mail.com|hot_tok_99182a|CID_4819204|103.142.12.88:8080:user:pass"} className="min-h-[300px] w-full resize-none overflow-auto bg-transparent p-4 font-mono text-[12px] leading-[26px] text-[#16C8A2] outline-none placeholder:text-[#536477]" />
              </div>

              <div className="mt-4 flex flex-col gap-3 border-t border-[#263143] pt-3 sm:flex-row sm:items-center sm:justify-between">
                <label className="flex min-w-0 items-center gap-3 text-[13px] text-[#A9B2C2]">
                  <span className="shrink-0">Ký tự phân cách:</span>
                  <span className="relative min-w-0">
                    <select value={delimiter} onChange={(event) => { setDelimiter(event.target.value); setMappingManuallyEdited(false); }} className="h-10 max-w-full appearance-none rounded-lg border border-[#2B374A] bg-[#151E2C] py-0 pl-3 pr-9 text-[13px] text-[#CDD4E1] outline-none focus:border-[#3F84DB]">{DELIMITERS.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}</select>
                    <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8592A6]" />
                  </span>
                </label>
                <div className="flex gap-2">
                  <button type="button" onClick={() => { setRawText(""); setColumnMap(DEFAULT_MAPPING); setMappingManuallyEdited(false); setShowPreview(false); }} disabled={!rawText} className="flex h-10 items-center gap-2 rounded-lg border border-[#2B374A] px-4 text-[13px] font-medium text-[#AEB7C8] transition hover:bg-white/[.04] disabled:opacity-40"><Trash2 className="h-4 w-4" />Xóa trắng</button>
                  <button type="button" onClick={() => setShowPreview(true)} className="flex h-10 items-center gap-2 rounded-lg border border-[#176994] bg-[#11304A] px-4 text-[13px] font-medium text-[#27B8F4] transition hover:bg-[#173C59]"><Eye className="h-4 w-4" />Xem trước</button>
                </div>
              </div>
            </section>

            <section className="min-h-[450px] p-4 sm:p-5">
              {/* button tu dong nhan dang */}
              <div className="mb-4 flex items-center justify-between gap-3">
                <h3 className="flex items-center gap-3 text-[16px] font-medium text-[#E0E6F3]"><ListFilter className="h-5 w-5 text-[#28B9F5]" />Field Mapping</h3>
                <button type="button" onClick={() => { setColumnMap(suggestedColumnMap); setMappingManuallyEdited(false); }} disabled={!lines.length} className="flex items-center gap-1.5 rounded-lg border border-[#28537B] bg-[#142A40] px-2.5 py-1.5 text-[11px] font-medium text-[#59BDF1] transition hover:bg-[#193650] disabled:opacity-40"><Sparkles className="h-3.5 w-3.5" />Tự nhận dạng</button>
              </div>
              <div className="max-h-[405px] space-y-2 overflow-y-auto pr-2">
                {/* mapping thu cong */}
                {Array.from({ length: visibleColumnCount }, (_, index) => (
                  <div key={index} className="flex h-[52px] items-center gap-3 rounded-xl border border-[#263143] bg-[#151E2B] px-3">
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-[#2868B2] bg-[#17355D] text-[13px] font-semibold text-[#65A7FF]">{index + 1}</span>
                    <span className="min-w-[64px] flex-1 text-[13px] text-[#C9D0DE]">Cột {index + 1}</span>
                    <span className="relative w-[58%] min-w-0">
                      <select value={columnMap[index] || "ignore"} onChange={(event) => {
                        const next = [...columnMap];
                        next[index] = event.target.value as AccountField; //gan truong moi cho cot 
                        setColumnMap(next);//cap nhat mapping 
                        setMappingManuallyEdited(true); //danh dau da chon cot thu cong, ngan chan tu dong nhan dang ghi de
                      }}
                        className="h-10 w-full appearance-none truncate rounded-lg border border-[#2B374A] bg-[#0E1623] py-0 pl-3 pr-8 text-[13px] text-[#BEC7D7] outline-none focus:border-[#3F84DB]">{FIELD_OPTIONS.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}</select>
                      <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8592A6]" />
                    </span>
                  </div>
                ))}
              </div>
              {hasDuplicateMappings && <p className="mt-3 text-[12px] text-[#F7A69E]">Mỗi trường chỉ được gán cho một cột.</p>}
            </section>
          </div>

          <section className="mt-5">
              <div className={`${showPreview ? "mb-3" : ""} flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between`}>
                <h3 className="flex items-center gap-2 text-[15px] font-semibold text-[#DDE4F3]"><Eye className="h-5 w-5 text-[#43C3F3]" />Xem trước cấu trúc (2 dòng đầu tiên)</h3>
                <div className="flex items-center gap-3 text-[12px]">
                  <span className="rounded-lg border border-[#455064] bg-[#1B2331] px-3 py-2 font-semibold text-[#D4DAE7]">Nhận dạng: {parsedAccounts.length.toLocaleString("vi-VN")} tài khoản</span>
                  <span className={skippedExistingCount > 0 ? "text-[#F6BE6C]" : "text-[#778398]"}>{skippedExistingCount} UID đã có sẽ bỏ qua</span>
                  <span className={`flex items-center gap-2 ${hasUidMapping && !hasDuplicateMappings ? "text-[#3AD9A0]" : "text-[#F6A89F]"}`}><span className={`h-2 w-2 rounded-full ${hasUidMapping && !hasDuplicateMappings ? "bg-[#45E2A9] shadow-[0_0_8px_#45E2A9]" : "bg-[#F08B83]"}`} />{hasDuplicateMappings ? "Trùng trường mapping" : `Đã khớp hợp lệ ${mappedFieldCount}/${DEFAULT_MAPPING.length} trường`}</span>
                </div>
              </div>
              {showPreview && (
              <div className="overflow-x-auto rounded-xl border border-[#273245] bg-[#080F1B]">
                <table className="w-full min-w-[980px] table-fixed text-left">
                  <thead className="border-b border-[#273245] bg-[#0E1727] text-[11px] tracking-[.04em] text-[#8E99AD]"><tr><th className="w-14 px-5 py-3 text-center">#</th>{PREVIEW_COLUMNS.map((field) => <th key={field} className="px-3 py-3">{FIELD_OPTIONS.find((option) => option.value === field)?.shortLabel}</th>)}</tr></thead>
                  <tbody className="font-mono text-[12px] text-[#AEB8CA]">
                    {parsedAccounts.slice(0, 2).map((account, index) => <tr key={`${account.uid}-${index}`} className="border-b border-[#202A3B] last:border-0"><td className="px-5 py-4 text-center text-[#536074]">{index + 1}</td>{PREVIEW_COLUMNS.map((field) => <td key={field} className={`truncate px-3 py-4 ${field === "uid" ? "font-semibold text-[#DCE2ED]" : field === "two_fa" || field === "token" ? "text-[#22BBDC]" : ""}`}>{field === "password" && account[field] ? "••••••••••••" : truncateValue(account[field], field === "email" ? 28 : 14)}</td>)}</tr>)}
                    {!parsedAccounts.length && <tr><td colSpan={7} className="h-[98px] text-center font-sans text-[13px] text-[#677387]">Dán dữ liệu tài khoản để xem trước cấu trúc</td></tr>}
                  </tbody>
                </table>
              </div>
              )}
            </section>

          <div className="mt-5 flex flex-col gap-3 rounded-xl bg-[#171F2C] px-4 py-3 text-[12px] text-[#BCC5D5] lg:flex-row lg:items-center lg:justify-between">
            <label className="flex cursor-pointer items-center gap-2.5"><input type="checkbox" checked={skipDuplicates} onChange={(event) => setSkipDuplicates(event.target.checked)} className="peer sr-only" /><span className={`flex h-5 w-5 items-center justify-center rounded border border-[#3B83E9] text-white peer-focus:ring-2 peer-focus:ring-[#4B8EFF]/30 ${skipDuplicates ? "bg-[#387FE8]" : "bg-transparent"}`}><Check className={`h-3.5 w-3.5 ${skipDuplicates ? "opacity-100" : "opacity-0"}`} /></span>Tự động bỏ qua UID trùng lặp trong hệ thống</label>
            <label className="flex cursor-pointer items-center gap-2.5"><input type="checkbox" checked={checkAfterImport} onChange={(event) => setCheckAfterImport(event.target.checked)} className="peer sr-only" /><span className={`flex h-5 w-5 items-center justify-center rounded border border-[#3B83E9] text-white peer-focus:ring-2 peer-focus:ring-[#4B8EFF]/30 ${checkAfterImport ? "bg-[#387FE8]" : "bg-transparent"}`}><Check className={`h-3.5 w-3.5 ${checkAfterImport ? "opacity-100" : "opacity-0"}`} /></span>Đánh dấu kiểm tra Live/Die sau khi import</label>
            <span className="flex items-center gap-2 text-[#73D8B5]"><ShieldCheck className="h-5 w-5" />Mã hóa AES-256 an toàn</span>
          </div>
        </div>

        <footer className="flex shrink-0 flex-col gap-3 border-t border-[#182232] bg-[#171F2A] px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-8">
          <p className="flex items-center gap-2 text-[13px] text-[#AAB4C5]"><Info className="h-5 w-5 text-[#8EB7FF]" />Dung lượng hỗ trợ tối đa 10,000 tài khoản mỗi lượt nhập</p>
          <div className="flex items-center justify-end gap-5">
            <button type="button" onClick={onClose} disabled={isImporting} className="px-3 py-2 text-[14px] font-medium text-[#BEC6D4] transition hover:text-white disabled:opacity-50">Hủy</button>
            <button type="button" onClick={handleImport} disabled={!canImport} className="btn-blue-gradient flex h-10 min-w-[175px] items-center justify-center gap-2 rounded-xl px-5 text-[14px] font-semibold text-white transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-45">{isImporting ? <><CircleCheck className="h-4 w-4 animate-pulse" />Đang import...</> : <><Upload className="h-4 w-4" />Import {accountsToImport.length > 0 ? `${accountsToImport.length} tài khoản` : "ngay"}</>}</button>
          </div>
        </footer>
      </div>
    </div>
  );
}
