"use client";

import React, { useEffect, useMemo, useState } from "react";
import { Account } from "@/lib/api_client";
import AccountDetailPanel from "@/components/AccountDetailPanel";
import CustomSelect from "@/components/common/CustomSelect";
import Pagination from "@/components/common/Pagination";
import { Check, Copy, Edit3, Eye, EyeOff, Globe, Loader2, Search, ShieldCheck, Trash2, X } from "lucide-react";
import { formatVietnamDateTime } from "@/lib/date-utils";

interface Props {
  accounts: Account[];
  selectedUids: string[];
  onToggleSelect: (uid: string) => void;
  onSelectAll: (filteredUids?: string[]) => void;
  onToggleSelectAllAccounts: () => void;
  onEditAccount: (uid: string) => void;
  onDeleteAccount: (uid: string) => void;
  onOpenBrowser: (uid: string) => void;
  onBulkDelete: () => void;
  onRefresh: () => void;
  isCheckingStatus: boolean;
  openingBrowserUids?: Set<string>;
}

const avatarColors = ["#38598A", "#16657D", "#7B2631", "#485160", "#087A62"];

const accountFilterOptions = [
  { value: "all", label: "Tất cả trạng thái TK" },
  { value: "live", label: "Live" },
  { value: "die", label: "Die" },
];

const loginFilterOptions = [
  { value: "all", label: "Tất cả đăng nhập" },
  { value: "logged_in", label: "Đã đăng nhập" },
  { value: "not_logged_in", label: "Chưa đăng nhập" },
  { value: "failed", label: "Đăng nhập lỗi" },
];

function DetailRow({
  account,
  isClosing,
  onClosed,
  onClose,
}: {
  account: Account;
  isClosing: boolean;
  onClosed: () => void;
  onClose: () => void;
}) {
  const [isOpen, setIsOpen] = useState(false);

  React.useEffect(() => {
    const raf = requestAnimationFrame(() => setIsOpen(true));
    return () => cancelAnimationFrame(raf);
  }, []);

  const show = isOpen && !isClosing;

  return (
    <tr className="bg-[#0B1321]">
      <td
        colSpan={8}
        className={`p-0 overflow-hidden transition-[border-color] ${
          show
            ? "border-b border-white/5 duration-[240ms]"
            : "border-b-0 border-transparent duration-[260ms]"
        }`}
        style={{ fontSize: 0, lineHeight: 0 }}
      >
        <div
          className={`grid transition-[grid-template-rows,opacity] ${
            show
              ? "grid-rows-[1fr] opacity-100 duration-[240ms] ease-[cubic-bezier(0.16,1,0.3,1)]"
              : "grid-rows-[0fr] opacity-0 duration-[260ms] ease-[cubic-bezier(0.25,1,0.5,1)]"
          }`}
          onTransitionEnd={(e) => {
            if (e.target === e.currentTarget && e.propertyName === "grid-template-rows" && isClosing) {
              onClosed();
            }
          }}
        >
          <div className="overflow-hidden min-h-0" style={{ fontSize: "14px", lineHeight: "normal" }}>
            <AccountDetailPanel uid={account.uid} initialAccount={account} onClose={onClose} />
          </div>
        </div>
      </td>
    </tr>
  );
}

export default function AccountTable({
  accounts,
  selectedUids,
  onToggleSelect,
  onSelectAll,
  onToggleSelectAllAccounts,
  onEditAccount,
  onDeleteAccount,
  onOpenBrowser,
  onBulkDelete,
  onRefresh,
  isCheckingStatus,
  openingBrowserUids,
}: Props) {
  const [searchTerm, setSearchTerm] = useState("");
  const [accountFilter, setAccountFilter] = useState("all");
  const [loginFilter, setLoginFilter] = useState("all");
  const [expandedUids, setExpandedUids] = useState<Set<string>>(new Set());
  const [closingUids, setClosingUids] = useState<Set<string>>(new Set());

  const handleDetailClosed = (uid: string) => {
    setExpandedUids((prev) => {
      if (!prev.has(uid)) return prev;
      const next = new Set(prev);
      next.delete(uid);
      return next;
    });
    setClosingUids((prev) => {
      if (!prev.has(uid)) return prev;
      const next = new Set(prev);
      next.delete(uid);
      return next;
    });
  };

  const toggleDetail = (uid: string) => {
    if (closingUids.has(uid)) return;
    if (expandedUids.has(uid)) {
      setClosingUids((prev) => new Set(prev).add(uid));
      setTimeout(() => {
        handleDetailClosed(uid);
      }, 320);
    } else {
      setExpandedUids((prev) => new Set(prev).add(uid));
    }
  };
  const [copiedUid, setCopiedUid] = useState<string | null>(null);

  const handleCopyUid = (uid: string) => {
    navigator.clipboard.writeText(uid);
    setCopiedUid(uid);
    setTimeout(() => setCopiedUid(null), 1500);
  };

  const filteredAccounts = useMemo(() => {
    const search = searchTerm.trim().toLowerCase();
    return accounts.filter((account) => {
      const matchesSearch =
        !search ||
        account.uid.toLowerCase().includes(search) ||
        account.profile_name?.toLowerCase().includes(search) ||
        account.email?.toLowerCase().includes(search);
      const normalizedStatus = account.status;
      const loginStatus = account.login_status || "not_logged_in";
      return (
        matchesSearch &&
        (accountFilter === "all" || normalizedStatus === accountFilter) &&
        (loginFilter === "all" || loginStatus === loginFilter)
      );
    });
  }, [accounts, searchTerm, accountFilter, loginFilter]);

  // Pagination State
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [pageSize, setPageSize] = useState<number>(10);

  // Reset page to 1 when filters or pageSize change
  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm, accountFilter, loginFilter, pageSize]);

  const totalItems = filteredAccounts.length;
  const totalPages = Math.ceil(totalItems / pageSize) || 1;

  // Clamping currentPage if out of range
  useEffect(() => {
    if (currentPage > totalPages) {
      setCurrentPage(totalPages);
    }
  }, [currentPage, totalPages]);

  const startIndex = (currentPage - 1) * pageSize;
  const currentAccounts = filteredAccounts.slice(startIndex, startIndex + pageSize);

  const isAllSelected =
    currentAccounts.length > 0 &&
    currentAccounts.every((account) => selectedUids.includes(account.uid));
  const areAllAccountsSelected =
    accounts.length > 0 &&
    accounts.every((account) => selectedUids.includes(account.uid));

  return (
    <section className="w-full flex flex-col gap-4 sm:gap-5 p-4 sm:p-5 md:p-6 rounded-[16px] bg-[#161C27]/90 border border-white/5 backdrop-blur-[12px] shadow-[0px_20px_25px_-5px_rgba(0,0,0,0.1),0px_8px_10px_-6px_rgba(0,0,0,0.1)] select-none">
      {/* 1. Filter Bar */}
      <div className="flex flex-col sm:flex-row flex-wrap xl:flex-nowrap items-stretch sm:items-center gap-2.5 sm:gap-3 w-full">
        {/* Search Input */}
        <div className="relative flex-1 min-w-[180px] sm:min-w-[220px] w-full sm:w-auto">
          <Search className="absolute left-[14px] top-1/2 -translate-y-1/2 w-[16px] h-[16px] text-[#8B90A0]" />
          <input
            type="text"
            value={searchTerm}
            onChange={(event) => setSearchTerm(event.target.value)}
            placeholder="Tìm kiếm theo UID, Tên tài khoản..."
            className="w-full h-[42px] sm:h-[44px] pl-[40px] pr-[14px] rounded-[12px] bg-[#1A202B] border border-[#C1C6D6]/15 text-[#DDE2F3] placeholder-[#8B90A0] text-xs sm:text-[13px] font-inter focus:outline-none focus:border-[#4B8EFF] transition-colors"
          />
        </div>

        {/* Account Status Filter Dropdown */}
        <div className="w-full sm:w-[170px] xl:w-[185px] shrink-0">
          <CustomSelect
            value={accountFilter}
            onChange={setAccountFilter}
            options={accountFilterOptions}
            className="w-full"
          />
        </div>

        {/* Login Status Filter Dropdown */}
        <div className="w-full sm:w-[170px] xl:w-[185px] shrink-0">
          <CustomSelect
            value={loginFilter}
            onChange={setLoginFilter}
            options={loginFilterOptions}
            className="w-full"
          />
        </div>

        {/* Action Buttons */}
        <div className="flex flex-wrap items-center gap-2 sm:gap-2.5 w-full sm:w-auto shrink-0">
          {/* Select All Accounts Button */}
          {/* <button
            type="button"
            onClick={onToggleSelectAllAccounts}
            disabled={accounts.length === 0}
            className={`flex-1 sm:flex-initial flex h-[42px] sm:h-[44px] items-center justify-center gap-[8px] whitespace-nowrap rounded-[12px] border px-3 sm:px-[16px] text-xs sm:text-[13px] font-semibold transition disabled:cursor-not-allowed disabled:opacity-50 font-inter cursor-pointer active:scale-95 shadow-sm ${areAllAccountsSelected ? "border-[#743A45] bg-[#481D27]/40 hover:bg-[#481D27]/70 text-[#FFB4AB]" : "border-[#4B8EFF] bg-[#1A2E4A]/50 hover:bg-[#1A2E4A]/80 text-[#9AC8FF]"}`}
            title={areAllAccountsSelected ? "Bỏ chọn tất cả tài khoản" : "Chọn tất cả tài khoản đã lưu"}
          >
            {areAllAccountsSelected ? <X className="w-[15px] h-[15px] sm:w-[16px] sm:h-[16px]" /> : <Check className="w-[15px] h-[15px] sm:w-[16px] sm:h-[16px]" />}
            <span>{areAllAccountsSelected ? "Bỏ chọn tất cả" : "Chọn tất cả"}</span>
          </button> */}

          {/* Check Status Button */}
          <button
            type="button"
            onClick={onRefresh}
            disabled={isCheckingStatus || selectedUids.length === 0}
            className="flex-1 sm:flex-initial flex h-[42px] sm:h-[44px] items-center justify-center gap-[8px] whitespace-nowrap rounded-[12px] border border-[#176D5F] bg-[#123E36]/40 hover:bg-[#123E36]/70 px-3 sm:px-[16px] text-xs sm:text-[13px] font-semibold text-[#4EDEA3] transition disabled:cursor-not-allowed disabled:opacity-50 font-inter cursor-pointer active:scale-95 shadow-sm"
            title="Kiểm tra trạng thái Live/Die của các tài khoản"
          >
            <ShieldCheck className={`w-[15px] h-[15px] sm:w-[16px] sm:h-[16px] ${isCheckingStatus ? "animate-spin" : ""}`} />
            <span>{isCheckingStatus ? "Đang kiểm tra..." : "Check trạng thái"}{selectedUids.length > 0 ? ` (${selectedUids.length})` : ""}</span>
          </button>

          {/* Bulk Delete Button */}
          <button
            type="button"
            onClick={onBulkDelete}
            disabled={selectedUids.length === 0}
            className="flex-1 sm:flex-initial flex h-[42px] sm:h-[44px] items-center justify-center gap-[8px] whitespace-nowrap rounded-[12px] border border-[#743A45] bg-[#481D27]/40 hover:bg-[#481D27]/70 px-3 sm:px-[16px] text-xs sm:text-[13px] font-semibold text-[#FFB4AB] transition disabled:cursor-not-allowed disabled:opacity-50 font-inter cursor-pointer active:scale-95 shadow-sm"
            title="Xóa các tài khoản đã chọn"
          >
            <Trash2 className="w-[15px] h-[15px] sm:w-[16px] sm:h-[16px]" />
            <span>Xóa {selectedUids.length > 0 ? `(${selectedUids.length})` : ""}</span>
          </button>
        </div>
      </div>

      {/* 2. Table Area */}
      <div className="w-full rounded-[12px] bg-[#080E19]/80 border border-white/5 shadow-inner backdrop-blur-[6px] overflow-hidden">
        <div className="w-full overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[800px] xl:min-w-[860px]">
            {/* Table Header */}
            <thead>
              <tr className="h-[50px] sm:h-[52px] bg-[#1A202B]/60 border-b border-white/5">
                <th className="w-[38px] px-[10px] py-[12px] sm:py-[14px] text-center">
                  <input
                    type="checkbox"
                    checked={isAllSelected}
                    onChange={() => onSelectAll(currentAccounts.map((a) => a.uid))}
                    className="h-4 w-4 rounded accent-[#4B8EFF] cursor-pointer"
                  />
                </th>
                <th className="w-[48px] px-[8px] py-[12px] sm:py-[14px] font-inter font-semibold text-[12px] leading-[16px] tracking-[0.55px] uppercase text-[#C1C6D6]">
                  STT
                </th>
                <th className="w-[145px] px-[10px] py-[12px] sm:py-[14px] font-inter font-semibold text-[12px] leading-[16px] tracking-[0.55px] uppercase text-[#C1C6D6]">
                  UID
                </th>
                <th className="px-[12px] py-[12px] sm:py-[14px] font-inter font-semibold text-[12px] leading-[16px] tracking-[0.55px] uppercase text-[#C1C6D6]">
                  TÊN TÀI KHOẢN
                </th>
                <th className="w-[140px] px-[10px] py-[12px] sm:py-[14px] font-inter font-semibold text-[12px] leading-[16px] tracking-[0.55px] uppercase text-[#C1C6D6] text-center whitespace-nowrap">
                  TRẠNG THÁI TÀI KHOẢN
                </th>
                <th className="w-[145px] px-[10px] py-[12px] sm:py-[14px] font-inter font-semibold text-[12px] leading-[16px] tracking-[0.55px] uppercase text-[#C1C6D6] text-center whitespace-nowrap">
                  TRẠNG THÁI ĐĂNG NHẬP
                </th>
                <th className="w-[115px] px-[10px] py-[12px] sm:py-[14px] font-inter font-semibold text-[12px] leading-[16px] tracking-[0.55px] uppercase text-[#C1C6D6]">
                  LAST LOGIN
                </th>
                <th className="w-[136px] px-[10px] py-[12px] sm:py-[14px] font-inter font-semibold text-[12px] leading-[16px] tracking-[0.55px] uppercase text-[#C1C6D6] text-center">
                  HÀNH ĐỘNG
                </th>
              </tr>
            </thead>

            {/* Table Body */}
            <tbody className="divide-y divide-white/5 font-inter">
              {filteredAccounts.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-10 sm:py-14 text-center text-[#8B90A0] text-xs sm:text-[13px] font-inter">
                    <div className="flex flex-col items-center justify-center gap-2.5 max-w-sm mx-auto py-2">
                      <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center text-[#8B90A0] shadow-sm">
                        <Search className="w-5 h-5 text-gray-400" />
                      </div>
                      <p className="text-gray-200 font-semibold text-xs sm:text-sm">
                        {accounts.length === 0 ? "Chưa có tài khoản Facebook nào" : "Không tìm thấy tài khoản phù hợp"}
                      </p>
                      <p className="text-[11px] sm:text-xs text-gray-400 leading-relaxed">
                        {accounts.length === 0
                          ? "Vui lòng bấm 'Thêm một tài khoản' hoặc 'Thêm nhiều tài khoản' để lưu tài khoản vào máy."
                          : "Vui lòng thử tìm kiếm bằng từ khóa khác hoặc điều chỉnh lại bộ lọc trạng thái."}
                      </p>
                    </div>
                  </td>
                </tr>
              ) : (
                currentAccounts.map((account, index) => {
                  const initial = (account.profile_name || account.uid).trim().charAt(0).toUpperCase();

                  return (
                    <React.Fragment key={account.uid}>
                      <tr
                        className={`h-[60px] hover:bg-white/[0.02] transition-colors group ${
                          selectedUids.includes(account.uid) ? "bg-[#17243A]/60" : ""
                        }`}
                      >
                        {/* 1. Checkbox */}
                        <td className="px-[10px] py-[8px] text-center">
                          <input
                            type="checkbox"
                            checked={selectedUids.includes(account.uid)}
                            onChange={() => onToggleSelect(account.uid)}
                            className="h-4 w-4 rounded accent-[#4B8EFF] cursor-pointer"
                          />
                        </td>

                        {/* 2. STT */}
                        <td className="px-[8px] py-[8px] font-mono text-[12px] font-medium text-[#8B90A0]">
                          {startIndex + index + 1}
                        </td>

                        {/* 3. UID */}
                        <td className="px-[10px] py-[8px]">
                          <div className="flex flex-row items-center gap-[4px] max-w-[140px]">
                            <span
                              className="font-medium text-[12px] leading-[16px] text-[#7BD0FF] truncate font-mono"
                              title={account.uid}
                            >
                              {account.uid}
                            </span>
                            <button
                              type="button"
                              onClick={() => handleCopyUid(account.uid)}
                              className="p-1 rounded hover:bg-white/10 text-[#8B90A0] hover:text-[#DDE2F3] transition-colors cursor-pointer shrink-0"
                              title="Sao chép UID"
                            >
                              {copiedUid === account.uid ? (
                                <Check className="w-3.5 h-3.5 text-[#4EDEA3]" />
                              ) : (
                                <Copy className="w-3.5 h-3.5" />
                              )}
                            </button>
                          </div>
                        </td>

                        {/* 4. Tên tài khoản */}
                        <td className="px-[12px] py-[8px]">
                          <div className="flex items-center gap-[8px]">
                            <span
                              className="w-[30px] h-[30px] rounded-full flex items-center justify-center shrink-0 font-semibold text-[12px] text-white shadow-sm"
                              style={{ backgroundColor: avatarColors[index % avatarColors.length] }}
                            >
                              {initial}
                            </span>
                            <div className="flex flex-col justify-center min-w-0">
                              <span
                                className="font-semibold text-[13px] leading-[17px] text-[#DDE2F3] truncate max-w-[220px]"
                                title={account.profile_name || "Chưa cập nhật"}
                              >
                                {account.profile_name || "Chưa cập nhật"}
                              </span>
                              {account.email && (
                                <span
                                  className="font-medium text-[11px] leading-[15px] text-[#8B90A0] truncate max-w-[220px]"
                                  title={account.email}
                                >
                                  {account.email}
                                </span>
                              )}
                            </div>
                          </div>
                        </td>

                        {/* 5. Trạng thái tài khoản */}
                        <td className="px-[10px] py-[8px] text-center whitespace-nowrap">
                          {account.status === "live" ? (
                            <span className="inline-flex items-center gap-[5px] px-[9px] py-[3px] rounded-full bg-[#4EDEA3]/15 text-[#4EDEA3] font-semibold text-[11px] tracking-[0.2px] whitespace-nowrap">
                              <span className="w-[5px] h-[5px] rounded-full bg-[#4EDEA3] shadow-[0px_0px_8px_rgba(78,222,163,0.9)] shrink-0" />
                              Live
                            </span>
                          ) : account.status === "die" ? (
                            <span className="inline-flex items-center gap-[5px] px-[9px] py-[3px] rounded-full bg-[#FFB4AB]/15 text-[#FFB4AB] font-semibold text-[11px] tracking-[0.2px] whitespace-nowrap">
                              <span className="w-[5px] h-[5px] rounded-full bg-[#FFB4AB] shadow-[0px_0px_8px_rgba(255,180,171,0.9)] shrink-0" />
                              Die
                            </span>
                          ) : (
                            <span className="text-[#8B90A0] text-[12px] font-medium">--</span>
                          )}
                        </td>

                        {/* 6. Trạng thái đăng nhập */}
                        <td className="px-[10px] py-[8px] text-center whitespace-nowrap">
                          {account.login_status === "logged_in" ? (
                            <span className="inline-flex items-center gap-[5px] px-[9px] py-[3px] rounded-full bg-[#4EDEA3]/15 text-[#4EDEA3] font-semibold text-[11px] tracking-[0.2px] whitespace-nowrap">
                              <span className="w-[5px] h-[5px] rounded-full bg-[#4EDEA3] shadow-[0px_0px_8px_rgba(78,222,163,0.9)] shrink-0" />
                              Đã đăng nhập
                            </span>
                          ) : account.login_status === "failed" ? (
                            <span className="inline-flex items-center gap-[5px] px-[9px] py-[3px] rounded-full bg-[#FFB4AB]/15 text-[#FFB4AB] font-semibold text-[11px] tracking-[0.2px] whitespace-nowrap">
                              <span className="w-[5px] h-[5px] rounded-full bg-[#FFB4AB] shadow-[0px_0px_8px_rgba(255,180,171,0.9)] shrink-0" />
                              Đăng nhập lỗi
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-[5px] px-[9px] py-[3px] rounded-full bg-[#303744]/60 text-[#AEB6C7] font-semibold text-[11px] tracking-[0.2px] whitespace-nowrap">
                              <span className="w-[5px] h-[5px] rounded-full bg-[#8992A3] shrink-0" />
                              Chưa đăng nhập
                            </span>
                          )}
                        </td>

                        {/* 7. Last login */}
                        <td className="px-[10px] py-[8px]">
                          {account.last_login_at ? (
                            (() => {
                              const { time, date } = formatVietnamDateTime(account.last_login_at);
                              if (time === "--:--") return <span className="text-[#8B90A0] text-[12px] font-medium">--</span>;
                              return (
                                <div className="flex flex-col">
                                  <span className="font-semibold text-[12px] leading-[16px] text-[#DDE2F3] font-mono tracking-tight">
                                    {time}
                                  </span>
                                  <span className="font-medium text-[11px] leading-[15px] text-[#8B90A0]">
                                    {date}
                                  </span>
                                </div>
                              );
                            })()
                          ) : (
                            <span className="text-[#8B90A0] text-[12px] font-medium">--</span>
                          )}
                        </td>

                        {/* 8. Hành động */}
                        <td className="px-[10px] py-[8px] text-center">
                          <div className="flex items-center justify-center gap-[4px]">
                            <button
                              type="button"
                              onClick={() => toggleDetail(account.uid)}
                              aria-expanded={expandedUids.has(account.uid) && !closingUids.has(account.uid)}
                              aria-label={expandedUids.has(account.uid) && !closingUids.has(account.uid) ? `Đóng chi tiết tài khoản ${account.uid}` : `Xem chi tiết tài khoản ${account.uid}`}
                              title={expandedUids.has(account.uid) && !closingUids.has(account.uid) ? "Đóng chi tiết" : "Xem chi tiết"}
                              className={`flex items-center justify-center w-[30px] h-[30px] rounded-[8px] transition-colors border cursor-pointer ${
                                expandedUids.has(account.uid) && !closingUids.has(account.uid)
                                  ? "bg-[#4B8EFF]/20 border-[#4B8EFF]/40 text-[#7BD0FF] hover:bg-[#4B8EFF]/30 shadow-sm"
                                  : "bg-[#1A202B] hover:bg-[#242A36] text-[#7BD0FF] hover:text-white border-white/5"
                              }`}
                            >
                              {expandedUids.has(account.uid) && !closingUids.has(account.uid) ? (
                                <EyeOff className="w-[13px] h-[13px]" />
                              ) : (
                                <Eye className="w-[13px] h-[13px]" />
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={() => onEditAccount(account.uid)}
                              title="Chỉnh sửa"
                              className="flex items-center justify-center w-[30px] h-[30px] rounded-[8px] bg-[#1A202B] hover:bg-[#242A36] text-[#ADC6FF] hover:text-white transition-colors border border-white/5 cursor-pointer"
                            >
                              <Edit3 className="w-[13px] h-[13px]" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onOpenBrowser(account.uid)}
                              disabled={openingBrowserUids?.has(account.uid)}
                              title={openingBrowserUids?.has(account.uid) ? "Đang mở Chrome..." : "Mở trình duyệt Chrome"}
                              aria-label={`Mở trình duyệt Chrome cho ${account.uid}`}
                              className={`flex items-center justify-center w-[30px] h-[30px] rounded-[8px] bg-[#1A202B] hover:bg-[#242A36] text-[#4EDEA3] hover:text-white transition-colors border border-white/5 ${openingBrowserUids?.has(account.uid) ? 'opacity-70 cursor-not-allowed' : 'cursor-pointer'}`}
                            >
                              {openingBrowserUids?.has(account.uid) ? (
                                <Loader2 className="w-[13px] h-[13px] animate-spin text-[#4EDEA3]" />
                              ) : (
                                <Globe className="w-[13px] h-[13px]" />
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={() => onDeleteAccount(account.uid)}
                              title="Xóa tài khoản"
                              className="flex items-center justify-center w-[30px] h-[30px] rounded-[8px] bg-[#FFB4AB]/15 hover:bg-[#FFB4AB]/25 text-[#FFB4AB] transition-colors border border-white/5 cursor-pointer"
                            >
                              <Trash2 className="w-[13px] h-[13px]" />
                            </button>
                          </div>
                        </td>
                      </tr>

                      {/* Detail Panel Expand with Smooth CSS Grid Accordion */}
                      {expandedUids.has(account.uid) && (
                        <DetailRow
                          account={account}
                          isClosing={closingUids.has(account.uid)}
                          onClose={() => toggleDetail(account.uid)}
                          onClosed={() => handleDetailClosed(account.uid)}
                        />
                      )}
                    </React.Fragment>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Accent Blue Line under table */}
        <div className="w-full px-[16px] py-[4px]">
          <div className="w-full h-[3px] bg-[#4B8EFF] rounded-full opacity-80" />
        </div>
      </div>
      {/* 3. Table Footer & Pagination */}
      <div className="w-full flex flex-col md:flex-row justify-between items-center gap-3.5 pt-1 select-none">
        {/* Left: Summary & Page Size selector */}
        <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2 text-xs sm:text-[13px] font-inter text-[#8B90A0]">
          <span>
            Đang hiển thị{" "}
            <strong className="text-[#DDE2F3]">
              {totalItems > 0 ? startIndex + 1 : 0}-{Math.min(startIndex + pageSize, totalItems)}
            </strong>{" "}
            trong số <strong className="text-[#DDE2F3]">{totalItems}</strong> kết quả
          </span>
          <span>· Xem:</span>
          <CustomSelect
            size="sm"
            direction="up"
            value={pageSize}
            onChange={(val) => {
              setPageSize(Number(val));
              setCurrentPage(1);
            }}
            options={[
              { value: 10, label: "10 / trang" },
              { value: 20, label: "20 / trang" },
              { value: 50, label: "50 / trang" },
              { value: 100, label: "100 / trang" },
            ]}
            className="w-[115px]"
          />
        </div>

        {/* Right: Pagination Navigation buttons */}
        <div className="flex items-center justify-center overflow-x-auto max-w-full pb-1 sm:pb-0">
          <Pagination
            currentPage={currentPage}
            totalPages={totalPages}
            onPageChange={setCurrentPage}
          />
        </div>
      </div>
    </section>
  );
}
