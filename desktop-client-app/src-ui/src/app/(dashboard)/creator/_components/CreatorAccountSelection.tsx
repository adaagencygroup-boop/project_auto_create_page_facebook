"use client";




import { Search } from "lucide-react";

import { useCreatorPage } from "../_hooks/useCreatorPage";
import { getAccountBadge, getAvatarInfo, getLoginBadge } from "../_lib/creatorUtils";

type CreatorState = ReturnType<typeof useCreatorPage>;

export function CreatorAccountSelection({ creator }: { creator: CreatorState }) {
  return (
    <>
      {/* ── Section 1: Facebook Accounts Selection Table ── */}
      <div className="bg-[#121926]/90 border border-[#1e293b] rounded-2xl shadow-xl overflow-hidden backdrop-blur-sm">
        {/* Table Card Header */}
        <div className="p-4 sm:p-5 border-b border-[#1e293b] flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-[10px] bg-[#14233D]/70 border border-[#1E3A66]/70 flex items-center justify-center shrink-0 shadow-inner">
              <svg width="17" height="17" viewBox="0 0 17 17" fill="none" xmlns="http://www.w3.org/2000/svg">
                <path d="M10 7.5C10.6944 7.5 11.2847 7.25694 11.7708 6.77083C12.2569 6.28472 12.5 5.69444 12.5 5C12.5 4.30556 12.2569 3.71528 11.7708 3.22917C11.2847 2.74306 10.6944 2.5 10 2.5C9.30556 2.5 8.71528 2.74306 8.22917 3.22917C7.74306 3.71528 7.5 4.30556 7.5 5C7.5 5.69444 7.74306 6.28472 8.22917 6.77083C8.71528 7.25694 9.30556 7.5 10 7.5ZM5 11.4583C5.625 10.7222 6.375 10.1562 7.25 9.76042C8.125 9.36458 9.04167 9.16667 10 9.16667C10.9583 9.16667 11.875 9.36458 12.75 9.76042C13.625 10.1562 14.375 10.7222 15 11.4583V1.66667H5V11.4583ZM5 13.3333C4.54167 13.3333 4.14931 13.1701 3.82292 12.8438C3.49653 12.5174 3.33333 12.125 3.33333 11.6667V1.66667C3.33333 1.20833 3.49653 0.815972 3.82292 0.489583C4.14931 0.163194 4.54167 0 5 0H15C15.4583 0 15.8507 0.163194 16.1771 0.489583C16.5035 0.815972 16.6667 1.20833 16.6667 1.66667V11.6667C16.6667 12.125 16.5035 12.5174 16.1771 12.8438C15.8507 13.1701 15.4583 13.3333 15 13.3333H5ZM1.66667 16.6667C1.20833 16.6667 0.815972 16.5035 0.489583 16.1771C0.163194 15.8507 0 15.4583 0 15V3.33333H1.66667V15H13.3333V16.6667H1.66667ZM10 5.83333C9.76389 5.83333 9.56597 5.75347 9.40625 5.59375C9.24653 5.43403 9.16667 5.23611 9.16667 5C9.16667 4.76389 9.24653 4.56597 9.40625 4.40625C9.56597 4.24653 9.76389 4.16667 10 4.16667C10.2361 4.16667 10.434 4.24653 10.5938 4.40625C10.7535 4.56597 10.8333 4.76389 10.8333 5C10.8333 5.23611 10.7535 5.43403 10.5938 5.59375C10.434 5.75347 10.2361 5.83333 10 5.83333ZM7.25 11.6667H12.75C12.3472 11.3889 11.9097 11.1806 11.4375 11.0417C10.9653 10.9028 10.4861 10.8333 10 10.8333C9.51389 10.8333 9.03472 10.9028 8.5625 11.0417C8.09028 11.1806 7.65278 11.3889 7.25 11.6667Z" fill="#7BD0FF"/>
              </svg>
            </div>
            <div>
              <h2 className="text-sm font-bold text-white tracking-wide">
                Tài Khoản Facebook Tạo Page
              </h2>
              <p className="text-xs text-gray-400 mt-0.5">
                Chọn danh sách nick clone/via đủ độ trust để thực thi khởi tạo
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {/* Search Input */}
            <div className="relative w-full sm:w-64">
              <Search className="absolute left-3 top-2.5 w-3.5 h-3.5 text-gray-500" />
              <input
                type="text"
                value={creator.searchTerm}
                onChange={(e) => creator.setSearchTerm(e.target.value)}
                placeholder="Tìm UID / Tên nick..."
                className="w-full bg-[#0b111a] border border-[#223147] rounded-xl pl-9 pr-3 py-1.5 text-xs text-white placeholder-gray-500 focus:outline-none focus:border-blue-500 transition"
              />
            </div>

            {/* Selected Count Pill */}
            <div className="px-3 py-1.5 rounded-xl bg-blue-950/70 border border-blue-800/60 text-blue-400 text-xs font-bold whitespace-nowrap flex items-center gap-1.5 shadow-sm">
              <span className="w-2 h-2 rounded-full bg-blue-400 animate-pulse" />
              <span>{creator.selectedUids.length} tài khoản đã chọn</span>
            </div>
          </div>
        </div>

        {/* Table Filter Toolbar */}
        <div className="px-4 py-2.5 bg-[#0e1520] border-b border-[#1e293b] flex items-center justify-between gap-3 flex-wrap text-xs">
          {/* Status Filter Tabs */}
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="text-gray-400 font-medium mr-1 text-[11px]">Lọc theo:</span>
            <button
              type="button"
              onClick={() => creator.setAccountStatusFilter("all")}
              className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition ${
                creator.accountStatusFilter === "all"
                  ? "bg-[#1E3A66] text-[#7BD0FF] border border-[#2B548F]"
                  : "bg-[#141b26] text-gray-400 hover:text-white border border-white/5"
              }`}
            >
              Tất cả ({creator.accounts.length})
            </button>
            <button
              type="button"
              onClick={() => creator.setAccountStatusFilter("logged_in")}
              className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition flex items-center gap-1.5 ${
                creator.accountStatusFilter === "logged_in"
                  ? "bg-emerald-950/60 text-emerald-300 border border-emerald-700/60"
                  : "bg-[#141b26] text-gray-400 hover:text-emerald-400 border border-white/5"
              }`}
            >
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
              Đã đăng nhập ({creator.accounts.filter((a) => a.login_status === "logged_in").length})
            </button>
            <button
              type="button"
              onClick={() => creator.setAccountStatusFilter("not_logged_in")}
              className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition flex items-center gap-1.5 ${
                creator.accountStatusFilter === "not_logged_in"
                  ? "bg-amber-950/60 text-amber-300 border border-amber-700/60"
                  : "bg-[#141b26] text-gray-400 hover:text-amber-400 border border-white/5"
              }`}
            >
              <span className="w-1.5 h-1.5 rounded-full bg-amber-400" />
              Chưa đăng nhập ({creator.accounts.filter((a) => a.login_status !== "logged_in").length})
            </button>
            <button
              type="button"
              onClick={() => creator.setAccountStatusFilter("live")}
              className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition flex items-center gap-1.5 ${
                creator.accountStatusFilter === "live"
                  ? "bg-sky-950/60 text-sky-300 border border-sky-700/60"
                  : "bg-[#141b26] text-gray-400 hover:text-sky-400 border border-white/5"
              }`}
            >
              <span className="w-1.5 h-1.5 rounded-full bg-sky-400" />
              Sống ({creator.accounts.filter((a) => a.status === "live" || (a as any).account_status === "live").length})
            </button>
            <button
              type="button"
              onClick={() => creator.setAccountStatusFilter("die")}
              className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition flex items-center gap-1.5 ${
                creator.accountStatusFilter === "die"
                  ? "bg-rose-950/60 text-rose-300 border border-rose-700/60"
                  : "bg-[#141b26] text-gray-400 hover:text-rose-400 border border-white/5"
              }`}
            >
              <span className="w-1.5 h-1.5 rounded-full bg-rose-400" />
              Die ({creator.accounts.filter((a) => a.status === "die" || (a as any).account_status === "die").length})
            </button>
          </div>

          {/* Quick Select Actions */}
          <div className="flex items-center gap-2 ml-auto">
            <button
              type="button"
              onClick={() => {
                const targetUids = creator.filteredAccounts.map((a) => a.uid);
                creator.setSelectedUids((prev) => Array.from(new Set([...prev, ...targetUids])));
              }}
              className="text-[11px] text-sky-400 hover:text-sky-300 hover:underline font-semibold cursor-pointer"
            >
              Chọn tất cả đang lọc ({creator.filteredAccounts.length})
            </button>
            {creator.selectedUids.length > 0 && (
              <>
                <span className="text-gray-600">|</span>
                <button
                  type="button"
                  onClick={() => creator.setSelectedUids([])}
                  className="text-[11px] text-gray-400 hover:text-rose-400 hover:underline font-semibold cursor-pointer"
                >
                  Bỏ chọn tất cả
                </button>
              </>
            )}
          </div>
        </div>

        {/* Table Contents */}
        <div className="overflow-x-auto max-h-72 divide-y divide-white/5">
          <table className="w-full text-left border-collapse">
            <thead className="bg-[#1A202B]/90 sticky top-0 z-10 border-b border-white/5">
              <tr className="h-[48px]">
                <th className="px-[16px] py-[12px] w-12 text-center">
                  <input
                    type="checkbox"
                    checked={creator.isAllSelected}
                    onChange={creator.handleToggleSelectAll}
                    className="w-4 h-4 rounded accent-[#4B8EFF] cursor-pointer"
                  />
                </th>
                <th className="px-[12px] py-[12px] w-16 text-center font-inter font-semibold text-[12px] leading-[16px] tracking-[0.55px] uppercase text-[#C1C6D6]">
                  STT
                </th>
                <th className="px-[16px] py-[12px] w-40 font-inter font-semibold text-[12px] leading-[16px] tracking-[0.55px] uppercase text-[#C1C6D6]">
                  UID FACEBOOK
                </th>
                <th className="px-[16px] py-[12px] font-inter font-semibold text-[12px] leading-[16px] tracking-[0.55px] uppercase text-[#C1C6D6]">
                  HỌ & TÊN TÀI KHOẢN
                </th>
                <th className="px-[16px] py-[12px] font-inter font-semibold text-[12px] leading-[16px] tracking-[0.55px] uppercase text-[#C1C6D6]">
                  TRẠNG THÁI KẾT NỐI
                </th>
                <th className="px-[16px] py-[12px] font-inter font-semibold text-[12px] leading-[16px] tracking-[0.55px] uppercase text-[#C1C6D6]">
                  TRẠNG THÁI TK
                </th>
                <th className="px-[16px] py-[12px] font-inter font-semibold text-[12px] leading-[16px] tracking-[0.55px] uppercase text-[#C1C6D6]">
                  PROXY
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5 font-inter">
              {creator.filteredAccounts.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-[#8B90A0] text-[13px] font-inter">
                    Không tìm thấy tài khoản Facebook nào phù hợp. Hãy thêm tài khoản ở mục Quản Lý Nick.
                  </td>
                </tr>
              ) : (
                creator.paginatedAccounts.map((acc, idx) => {
                  const globalIdx = (creator.accountCurrentPage - 1) * creator.accountPageSize + idx;
                  const isChecked = creator.selectedUids.includes(acc.uid);
                  const avatar = getAvatarInfo(acc.profile_name, acc.uid);
                  const loginState = getLoginBadge(acc);
                  const accountState = getAccountBadge(acc);
                  const displayName = acc.profile_name?.trim() || `Nick ${acc.uid.slice(-4)}`;

                  return (
                    <tr
                      key={acc.uid}
                      onClick={() =>
                        creator.setSelectedUids((prev) =>
                          prev.includes(acc.uid)
                            ? prev.filter((id) => id !== acc.uid)
                            : [...prev, acc.uid]
                        )
                      }
                      className={`h-[56px] cursor-pointer transition-colors ${
                        isChecked ? "bg-[#17243A]/60 hover:bg-[#1f304d]/70" : "hover:bg-white/[0.02]"
                      }`}
                    >
                      <td className="px-[16px] py-[10px] text-center" onClick={(e) => e.stopPropagation()}>
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={() =>
                            creator.setSelectedUids((prev) =>
                              prev.includes(acc.uid)
                                ? prev.filter((id) => id !== acc.uid)
                                : [...prev, acc.uid]
                            )
                          }
                          className="w-4 h-4 rounded accent-[#4B8EFF] cursor-pointer"
                        />
                      </td>
                      <td className="px-[12px] py-[10px] text-center text-[#8B90A0] font-mono text-[12px] font-medium">
                        {String(globalIdx + 1).padStart(2, "0")}
                      </td>
                      <td className="px-[16px] py-[10px]">
                        <span className="font-mono font-medium text-[12px] leading-[16px] text-[#7BD0FF] hover:underline">
                          {acc.uid}
                        </span>
                      </td>
                      <td className="px-[16px] py-[10px]">
                        <div className="flex items-center gap-[10px]">
                          <div
                            className={`w-[28px] h-[28px] rounded-full flex items-center justify-center font-semibold text-[11px] text-white ${avatar.colorClass} shadow-sm shrink-0`}
                          >
                            {avatar.initials}
                          </div>
                          <span className="font-semibold text-[13px] leading-[18px] text-[#DDE2F3] truncate max-w-[180px]">
                            {displayName}
                          </span>
                        </div>
                      </td>
                      <td className="px-[16px] py-[10px]">
                        <span
                          className={`inline-flex items-center gap-[6px] px-[10px] py-[3px] rounded-full text-[12px] font-semibold tracking-[0.3px] ${loginState.className}`}
                        >
                          <span className={`w-[6px] h-[6px] rounded-full ${loginState.dot}`} />
                          {loginState.label}
                        </span>
                      </td>
                      <td className="px-[16px] py-[10px]">
                        <span
                          className={`inline-flex items-center gap-[6px] px-[10px] py-[3px] rounded-full text-[12px] font-semibold tracking-[0.3px] ${accountState.className}`}
                        >
                          <span className={`w-[6px] h-[6px] rounded-full ${accountState.dot}`} />
                          {accountState.label}
                        </span>
                      </td>
                      <td className="px-[16px] py-[10px] font-mono font-medium text-[12px] text-[#C1C6D6]">
                        {acc.proxy ? (
                          <span className="truncate max-w-[180px] inline-block" title={acc.proxy}>
                            {acc.proxy}
                          </span>
                        ) : (
                          <span className="text-[#8B90A0]">--</span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Bar for Accounts */}
        <div className="flex items-center justify-between px-4 py-3 bg-[#0b111a] border-t border-[#1e293b] text-xs text-gray-400 flex-wrap gap-2">
          <div className="flex items-center gap-2">
            <span>
              Hiển thị <span className="font-semibold text-white">{creator.filteredAccounts.length === 0 ? 0 : (creator.accountCurrentPage - 1) * creator.accountPageSize + 1}</span> - <span className="font-semibold text-white">{Math.min(creator.accountCurrentPage * creator.accountPageSize, creator.filteredAccounts.length)}</span> trên tổng <span className="font-semibold text-white">{creator.filteredAccounts.length}</span> tài khoản
            </span>
            {creator.selectedUids.length > 0 && (
              <span className="text-sky-400 font-semibold">
                (Đã chọn {creator.selectedUids.length} nick)
              </span>
            )}
          </div>

          <div className="flex items-center gap-3 ml-auto">
            <div className="flex items-center gap-1.5">
              <span className="text-[11px] text-gray-500">Mỗi trang:</span>
              <select
                value={creator.accountPageSize}
                onChange={(e) => {
                  creator.setAccountPageSize(Number(e.target.value));
                  creator.setAccountCurrentPage(1);
                }}
                className="bg-[#121926] border border-[#223147] rounded-lg px-2 py-1 text-xs text-gray-300 focus:outline-none focus:border-blue-500 cursor-pointer"
              >
                <option value={10}>10</option>
                <option value={20}>20</option>
                <option value={50}>50</option>
              </select>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => creator.setAccountCurrentPage((p) => Math.max(1, p - 1))}
                disabled={creator.accountCurrentPage <= 1}
                className="px-2.5 py-1 rounded-lg bg-[#14233D] hover:bg-[#1E3A66] disabled:opacity-40 disabled:cursor-not-allowed text-sky-400 text-xs font-semibold transition cursor-pointer"
              >
                Trước
              </button>
              <span className="px-2 py-1 text-xs text-gray-300 font-mono font-medium">
                {creator.accountCurrentPage} / {creator.totalAccountPages}
              </span>
              <button
                type="button"
                onClick={() => creator.setAccountCurrentPage((p) => Math.min(creator.totalAccountPages, p + 1))}
                disabled={creator.accountCurrentPage >= creator.totalAccountPages}
                className="px-2.5 py-1 rounded-lg bg-[#14233D] hover:bg-[#1E3A66] disabled:opacity-40 disabled:cursor-not-allowed text-sky-400 text-xs font-semibold transition cursor-pointer"
              >
                Sau
              </button>
            </div>
          </div>
        </div>
      </div>

    </>
  );
}
