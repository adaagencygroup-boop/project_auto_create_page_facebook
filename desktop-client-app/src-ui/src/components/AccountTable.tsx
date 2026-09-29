"use client";

import React, { useMemo, useState } from "react";
import { Account } from "@/lib/api_client";
import AccountDetailPanel from "@/components/AccountDetailPanel";
import CustomSelect from "@/components/common/CustomSelect";
import { Copy, Edit3, Eye, Search, ShieldCheck, Trash2 } from "lucide-react";

interface Props {
  accounts: Account[];
  selectedUids: string[];
  onToggleSelect: (uid: string) => void;
  onSelectAll: () => void;
  onEditAccount: (uid: string) => void;
  onDeleteAccount: (uid: string) => void;
  onOpenBrowser: (uid: string) => void;
  onBulkDelete: () => void;
  onRefresh: () => void;
  isCheckingStatus: boolean;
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

function formatLastLogin(value?: string | null) {
  if (!value) return "--";
  const hasTimezone = /(?:Z|[+-]\d{2}:\d{2})$/i.test(value);
  const normalized = hasTimezone ? value : `${value.replace(" ", "T")}Z`;
  const date = new Date(normalized);
  if (Number.isNaN(date.getTime())) return "--";
  const time = date.toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "Asia/Ho_Chi_Minh" });
  const day = date.toLocaleDateString("vi-VN", { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "Asia/Ho_Chi_Minh" });
  return `${time} ${day}`;
}

export default function AccountTable({ accounts, selectedUids, onToggleSelect, onSelectAll, onEditAccount, onDeleteAccount, onOpenBrowser, onBulkDelete, onRefresh, isCheckingStatus }: Props) {
  const [searchTerm, setSearchTerm] = useState("");
  const [accountFilter, setAccountFilter] = useState("all");
  const [loginFilter, setLoginFilter] = useState("all");
  const [detailUid, setDetailUid] = useState<string | null>(null);

  const filteredAccounts = useMemo(() => {
    const search = searchTerm.trim().toLowerCase();
    return accounts.filter((account) => {
      const matchesSearch = !search || account.uid.toLowerCase().includes(search) || account.profile_name?.toLowerCase().includes(search) || account.email?.toLowerCase().includes(search);
      const normalizedStatus = account.status;
      const loginStatus = account.login_status || "not_logged_in";
      return matchesSearch && (accountFilter === "all" || normalizedStatus === accountFilter) && (loginFilter === "all" || loginStatus === loginFilter);
    });
  }, [accounts, searchTerm, accountFilter, loginFilter]);

  const isAllSelected = accounts.length > 0 && selectedUids.length === accounts.length;
  const accountBadge = (account: Account) => {
    if (account.status === "live") return { label: "Live", className: "bg-[#123E36] text-[#55E6B6]", dot: "bg-[#36D8A3]" };
    if (account.status === "die") return { label: "Die", className: "bg-[#481D27] text-[#FFAAA9]", dot: "bg-[#FF7B7B]" };
    return null;
  };
  const loginBadge = (account: Account) => {
    const status = account.login_status || "not_logged_in";
    if (status === "failed") return { label: "Đăng nhập lỗi", className: "bg-[#481D27] text-[#FFAAA9]", dot: "bg-[#FF7B7B]" };
    if (status === "logged_in") return { label: "Đã đăng nhập", className: "bg-[#123E36] text-[#55E6B6]", dot: "bg-[#36D8A3]" };
    return { label: "Chưa đăng nhập", className: "bg-[#303744] text-[#AEB6C7]", dot: "bg-[#8992A3]" };
  };

  return (
    <section className="rounded-xl bg-[#121926] shadow-[0_20px_40px_-15px_rgba(0,0,0,.5)]">
      <div className="flex flex-col gap-3 rounded-t-xl border-b border-[#253044] bg-[#171E2B] p-4 xl:flex-row xl:items-center">
        <div className="relative min-w-0 flex-1 xl:max-w-[390px]">
          <Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#B1BACB]" />
          <input value={searchTerm} onChange={(event) => setSearchTerm(event.target.value)} placeholder="Tìm kiếm theo UID, Tên tài khoản..." className="h-9 w-full rounded-xl border border-[#202A3B] bg-[#070E1A] pl-9 pr-3 text-[12px] text-[#DDE2F3] outline-none placeholder:text-[#778194] focus:border-[#4B8EFF]" />
        </div>
        <CustomSelect
          value={accountFilter}
          onChange={setAccountFilter}
          options={accountFilterOptions}
          size="sm"
          className="min-w-[158px]"
          buttonClassName="!h-9 !rounded-xl !border-[#343D4C] !bg-[#242C39]"
        />
        <CustomSelect
          value={loginFilter}
          onChange={setLoginFilter}
          options={loginFilterOptions}
          size="sm"
          className="min-w-[145px]"
          buttonClassName="!h-9 !rounded-xl !border-[#343D4C] !bg-[#242C39]"
        />
        <button type="button" onClick={onRefresh} disabled={isCheckingStatus || accounts.length === 0} className="flex h-9 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-[#176D5F] bg-[#263A3D] px-3 text-[12px] font-semibold text-[#52E1B2] transition hover:bg-[#2B4746] disabled:cursor-not-allowed disabled:opacity-50"><ShieldCheck className="h-3.5 w-3.5" /> {isCheckingStatus ? "Đang kiểm tra..." : "Check trạng thái"}</button>
        <button type="button" onClick={onBulkDelete} disabled={selectedUids.length === 0} className="flex h-9 items-center justify-center gap-1.5 rounded-xl border border-[#743A45] bg-[#351D28] px-3 text-[12px] font-semibold text-[#FFAAA9] transition hover:bg-[#48242F] disabled:cursor-not-allowed disabled:opacity-50"><Trash2 className="h-3.5 w-3.5" /> Xóa</button>
      </div>

      <div className="overflow-x-auto rounded-b-xl">
        <table className="w-full min-w-[910px] table-fixed text-left text-[11px] text-[#C5CDDC]">
          <thead className="h-14 bg-[#1A2230] text-[10px] uppercase tracking-[.09em] text-[#A9B2C3]">
            <tr><th className="w-[48px] px-4"><input type="checkbox" checked={isAllSelected} onChange={onSelectAll} className="h-4 w-4 accent-[#4B8EFF]" /></th><th className="w-[44px]">STT</th><th className="w-[155px]">UID</th><th className="w-[160px]">Tên tài khoản</th><th className="w-[138px]">Trạng thái tài<br />khoản</th><th className="w-[145px]">Trạng thái đăng<br />nhập</th><th className="w-[105px]">Last login</th><th className="w-[122px] text-center">Hành động</th></tr>
          </thead>
          <tbody className="divide-y divide-[#253044]">
            {filteredAccounts.length === 0 ? <tr><td colSpan={8} className="h-28 text-center text-[#727D90]">Không tìm thấy tài khoản phù hợp.</td></tr> : filteredAccounts.map((account, index) => {
              const accountState = accountBadge(account); const loginState = loginBadge(account); const initial = (account.profile_name || account.uid).trim().charAt(0).toUpperCase();
              return <React.Fragment key={account.uid}>
                <tr className={`h-[62px] transition hover:bg-[#1B2534] ${selectedUids.includes(account.uid) ? "bg-[#17243A]" : ""}`}>
                <td className="px-4"><input type="checkbox" checked={selectedUids.includes(account.uid)} onChange={() => onToggleSelect(account.uid)} className="h-4 w-4 accent-[#4B8EFF]" /></td><td className="text-[#AEB7C8]">{index + 1}</td>
                <td><div className="flex items-center gap-1.5 font-mono text-[#A9C9FF]"><span className="truncate">{account.uid}</span><button onClick={() => navigator.clipboard.writeText(account.uid)} title="Sao chép UID" className="text-[#697588] hover:text-white"><Copy className="h-3 w-3" /></button></div></td>
                <td><div className="flex items-center gap-2.5"><span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold text-white" style={{ backgroundColor: avatarColors[index % avatarColors.length] }}>{initial}</span><span className="truncate font-medium text-[#E0E5EF]">{account.profile_name || "Chưa cập nhật"}</span></div></td>
                <td>{accountState ? <span className={`inline-flex items-center gap-1.5 rounded-full px-2 py-1 font-medium ${accountState.className}`}><span className={`h-1.5 w-1.5 rounded-full ${accountState.dot}`} />{accountState.label}</span> : <span className="text-[#8992A3]">--</span>}</td>
                <td><span className={`inline-flex items-center gap-1.5 rounded-full px-2 py-1 font-medium ${loginState.className}`}><span className={`h-1.5 w-1.5 rounded-full ${loginState.dot}`} />{loginState.label}</span></td>
                <td className="leading-4 text-[#BCC4D3]">{formatLastLogin(account.last_login_at)}</td>
                <td><div className="flex h-[33px] items-start justify-center gap-0.5"><button type="button" onClick={() => setDetailUid((current) => current === account.uid ? null : account.uid)} aria-expanded={detailUid === account.uid} aria-label={`Xem chi tiết tài khoản ${account.uid}`} title="Xem chi tiết" className="flex h-[33px] w-[27px] shrink-0 items-start justify-center rounded-lg px-[6px] pb-[12px] pt-[6px] text-[#85B9FF] transition-colors hover:bg-white/[0.06] hover:text-white"><Eye className="h-[15px] w-[15px]" /></button><button onClick={() => onEditAccount(account.uid)} title="Chỉnh sửa" className="flex h-[33px] w-[27px] shrink-0 items-start justify-center rounded-lg px-[6px] pb-[12px] pt-[6px] text-[#9CC4E9] transition-colors hover:bg-white/[0.06] hover:text-white"><Edit3 className="h-[15px] w-[15px]" /></button><button onClick={() => onOpenBrowser(account.uid)} title="Mở trình duyệt Chrome" aria-label={`Mở trình duyệt Chrome cho ${account.uid}`} className="flex h-[33px] w-[27px] shrink-0 items-start justify-center rounded-lg px-[6px] pb-[12px] pt-[6px] transition-colors hover:bg-white/[0.06]"><svg width="15" height="15" viewBox="6 6 15 15" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><path d="M13.5094 21C12.4781 21 11.5062 20.8031 10.5938 20.4094C9.68125 20.0156 8.88438 19.4781 8.20312 18.7969C7.52188 18.1156 6.98438 17.3188 6.59062 16.4062C6.19687 15.4937 6 14.5219 6 13.4906C6 12.4594 6.19687 11.4906 6.59062 10.5844C6.98438 9.67812 7.52188 8.88438 8.20312 8.20312C8.88438 7.52188 9.68125 6.98438 10.5938 6.59062C11.5062 6.19687 12.4781 6 13.5094 6C14.5406 6 15.5094 6.19687 16.4156 6.59062C17.3219 6.98438 18.1156 7.52188 18.7969 8.20312C19.4781 8.88438 20.0156 9.67812 20.4094 10.5844C20.8031 11.4906 21 12.4594 21 13.4906C21 14.5219 20.8031 15.4937 20.4094 16.4062C20.0156 17.3188 19.4781 18.1156 18.7969 18.7969C18.1156 19.4781 17.3219 20.0156 16.4156 20.4094C15.5094 20.8031 14.5406 21 13.5094 21ZM13.5 19.4625C13.825 19.0125 14.1062 18.5437 14.3438 18.0562C14.5813 17.5687 14.775 17.05 14.925 16.5H12.075C12.225 17.05 12.4187 17.5687 12.6562 18.0562C12.8938 18.5437 13.175 19.0125 13.5 19.4625ZM11.55 19.1625C11.325 18.75 11.1281 18.3219 10.9594 17.8781C10.7906 17.4344 10.65 16.975 10.5375 16.5H8.325C8.6875 17.125 9.14062 17.6688 9.68438 18.1313C10.2281 18.5938 10.85 18.9375 11.55 19.1625ZM15.45 19.1625C16.15 18.9375 16.7719 18.5938 17.3156 18.1313C17.8594 17.6688 18.3125 17.125 18.675 16.5H16.4625C16.35 16.975 16.2094 17.4344 16.0406 17.8781C15.8719 18.3219 15.675 18.75 15.45 19.1625ZM7.6875 15H10.2375C10.2 14.75 10.1719 14.5031 10.1531 14.2594C10.1344 14.0156 10.125 13.7625 10.125 13.5C10.125 13.2375 10.1344 12.9844 10.1531 12.7406C10.1719 12.4969 10.2 12.25 10.2375 12H7.6875C7.625 12.25 7.57812 12.4969 7.54688 12.7406C7.51562 12.9844 7.5 13.2375 7.5 13.5C7.5 13.7625 7.51562 14.0156 7.54688 14.2594C7.57812 14.5031 7.625 14.75 7.6875 15ZM11.7375 15H15.2625C15.3 14.75 15.3281 14.5031 15.3469 14.2594C15.3656 14.0156 15.375 13.7625 15.375 13.5C15.375 13.2375 15.3656 12.9844 15.3469 12.7406C15.3281 12.4969 15.3 12.25 15.2625 12H11.7375C11.7 12.25 11.6719 12.4969 11.6531 12.7406C11.6344 12.9844 11.625 13.2375 11.625 13.5C11.625 13.7625 11.6344 14.0156 11.6531 14.2594C11.6719 14.5031 11.7 14.75 11.7375 15ZM16.7625 15H19.3125C19.375 14.75 19.4219 14.5031 19.4531 14.2594C19.4844 14.0156 19.5 13.7625 19.5 13.5C19.5 13.2375 19.4844 12.9844 19.4531 12.7406C19.4219 12.4969 19.375 12.25 19.3125 12H16.7625C16.8 12.25 16.8281 12.4969 16.8469 12.7406C16.8656 12.9844 16.875 13.2375 16.875 13.5C16.875 13.7625 16.8656 14.0156 16.8469 14.2594C16.8281 14.5031 16.8 14.75 16.7625 15ZM16.4625 10.5H18.675C18.3125 9.875 17.8594 9.33125 17.3156 8.86875C16.7719 8.40625 16.15 8.0625 15.45 7.8375C15.675 8.25 15.8719 8.67813 16.0406 9.12188C16.2094 9.56562 16.35 10.025 16.4625 10.5ZM12.075 10.5H14.925C14.775 9.95 14.5813 9.43125 14.3438 8.94375C14.1062 8.45625 13.825 7.9875 13.5 7.5375C13.175 7.9875 12.8938 8.45625 12.6562 8.94375C12.4187 9.43125 12.225 9.95 12.075 10.5ZM8.325 10.5H10.5375C10.65 10.025 10.7906 9.56562 10.9594 9.12188C11.1281 8.67813 11.325 8.25 11.55 7.8375C10.85 8.0625 10.2281 8.40625 9.68438 8.86875C9.14062 9.33125 8.6875 9.875 8.325 10.5Z" fill="#7BD0FF" /></svg></button><button onClick={() => onDeleteAccount(account.uid)} title="Xóa" className="flex h-[33px] w-[27px] shrink-0 items-start justify-center rounded-lg px-[6px] pb-[12px] pt-[6px] text-[#F29A98] transition-colors hover:bg-white/[0.06] hover:text-white"><Trash2 className="h-[15px] w-[15px]" /></button></div></td>
                </tr>
                {detailUid === account.uid && (
                  <tr className="bg-[#121926]">
                    <td colSpan={8} className="p-0">
                      <AccountDetailPanel uid={account.uid} onClose={() => setDetailUid(null)} />
                    </td>
                  </tr>
                )}
              </React.Fragment>;
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}
