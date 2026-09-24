"use client";

import React, { useState } from "react";
import { Account } from "@/lib/api_client";
import { Key, FileCheck, Wifi, Edit3, Trash2, Chrome, Search, Filter, Eye, EyeOff, Copy, Mail, Code, Lock } from "lucide-react";

interface Props {
  accounts: Account[];
  selectedUids: string[];
  onToggleSelect: (uid: string) => void;
  onSelectAll: () => void;
  onEditAccount: (uid: string) => void;
  onDeleteAccount: (uid: string) => void;
  onOpenBrowser: (uid: string) => void;
}

export default function AccountTable({
  accounts,
  selectedUids,
  onToggleSelect,
  onSelectAll,
  onEditAccount,
  onDeleteAccount,
  onOpenBrowser,
}: Props) {
  const [searchTerm, setSearchTerm] = useState("");
  const [filterStatus, setFilterStatus] = useState("all");
  const [expandedUid, setExpandedUid] = useState<string | null>(null);
  const [expandAll, setExpandAll] = useState<boolean>(false);

  const isAllSelected = accounts.length > 0 && selectedUids.length === accounts.length;

  const filteredAccounts = accounts.filter((acc) => {
    const matchesSearch =
      acc.uid.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (acc.email && acc.email.toLowerCase().includes(searchTerm.toLowerCase())) ||
      (acc.proxy && acc.proxy.toLowerCase().includes(searchTerm.toLowerCase()));

    if (!matchesSearch) return false;

    if (filterStatus === "has_cookie") return Boolean(acc.cookie);
    if (filterStatus === "has_email") return Boolean(acc.email);
    if (filterStatus === "selected") return selectedUids.includes(acc.uid);

    return true;
  });

  const copyToClipboard = (text: string, label: string) => {
    if (!text) return;
    navigator.clipboard.writeText(text);
    alert(`Đã chép ${label}: ${text.substring(0, 30)}...`);
  };

  return (
    <div className="space-y-3">
      {/* Search and Filter bar */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-3 bg-[#161b22] p-2.5 rounded-2xl border border-[#21262d]">
        <div className="flex items-center gap-2 w-full sm:w-auto">
          <div className="relative w-full sm:w-80">
            <Search className="absolute left-3 top-2.5 w-4 h-4 text-gray-500" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Tìm theo UID, Email, Proxy..."
              className="w-full bg-[#0d1117] border border-[#30363d] rounded-xl pl-9 pr-3 py-1.5 text-xs text-white focus:outline-none focus:border-blue-500"
            />
          </div>

          <button
            onClick={() => setExpandAll(!expandAll)}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap transition-colors border ${
              expandAll
                ? "bg-purple-600/30 text-purple-300 border-purple-500/50"
                : "bg-gray-800 text-gray-300 hover:bg-gray-700 border-gray-700"
            }`}
            title="Mở rộng / Thu gọn 10 trường cho tất cả tài khoản"
          >
            {expandAll ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
            <span>{expandAll ? "Thu gọn 10 trường" : "Mở hết 10 trường"}</span>
          </button>
        </div>

        <div className="flex items-center gap-1 overflow-x-auto w-full sm:w-auto">
          <Filter className="w-3.5 h-3.5 text-gray-500 ml-1 mr-1 shrink-0" />
          {[
            { id: "all", label: `Tất Cả (${accounts.length})` },
            { id: "selected", label: `Đã Chọn (${selectedUids.length})` },
            { id: "has_cookie", label: "Có Cookie" },
            { id: "has_email", label: "Có Email" },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setFilterStatus(tab.id)}
              className={`px-3 py-1 rounded-xl text-xs font-semibold whitespace-nowrap transition-colors ${
                filterStatus === tab.id
                  ? "bg-blue-600 text-white shadow-md shadow-blue-600/20"
                  : "text-gray-400 hover:text-gray-200 hover:bg-[#1f242c]"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Account Table */}
      <div className="bg-[#161b22] border border-[#21262d] rounded-2xl overflow-hidden shadow-xl">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#0d1117] text-gray-400 border-b border-[#21262d] uppercase tracking-wider font-semibold">
              <tr>
                <th className="px-4 py-3.5 w-10">
                  <input
                    type="checkbox"
                    checked={isAllSelected}
                    onChange={onSelectAll}
                    className="rounded border-gray-700 bg-gray-900 text-blue-600 focus:ring-0 cursor-pointer"
                  />
                </th>
                <th className="px-4 py-3.5">UID (Tài khoản)</th>
                <th className="px-4 py-3.5">Email / Pass Mail</th>
                <th className="px-4 py-3.5">2FA / Cookie Status</th>
                <th className="px-4 py-3.5">Proxy</th>
                <th className="px-4 py-3.5 text-center">Page Đã Tạo</th>
                <th className="px-4 py-3.5 text-right">Thao Tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#21262d]">
              {filteredAccounts.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-gray-500">
                    Không tìm thấy tài khoản nào khớp với bộ lọc.
                  </td>
                </tr>
              ) : (
                filteredAccounts.map((acc) => {
                  const isSelected = selectedUids.includes(acc.uid);
                  const isExpanded = expandAll || expandedUid === acc.uid;
                  const twoFaKey = acc.twofa_secret || acc.two_fa || "";
                  const mailPass = acc.pass_mail || acc.passmail || "";

                  return (
                    <React.Fragment key={acc.uid}>
                      <tr
                        className={`hover:bg-[#1f242c] transition-colors ${
                          isSelected ? "bg-blue-950/20" : ""
                        }`}
                      >
                        <td className="px-4 py-3.5">
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={() => onToggleSelect(acc.uid)}
                            className="rounded border-gray-700 bg-gray-900 text-blue-600 focus:ring-0 cursor-pointer"
                          />
                        </td>

                        <td className="px-4 py-3.5">
                          <div className="font-bold font-mono text-gray-200">{acc.uid}</div>
                          {acc.password && (
                            <div className="text-[10px] text-emerald-400 font-mono font-semibold">
                              Pass: {acc.password}
                            </div>
                          )}
                          {acc.profile_name && (
                            <div className="text-[10px] text-gray-400">{acc.profile_name}</div>
                          )}
                        </td>

                        <td className="px-4 py-3.5">
                          {acc.email ? (
                            <div>
                              <div className="text-gray-200 font-mono text-[11px] truncate max-w-[150px]">
                                {acc.email}
                              </div>
                              {mailPass && (
                                <div className="text-[10px] text-emerald-400 font-mono">
                                  PassMail: {mailPass}
                                </div>
                              )}
                              {acc.mail_recovery && (
                                <div className="text-[10px] text-gray-500 font-mono">
                                  KP: {acc.mail_recovery}
                                </div>
                              )}
                            </div>
                          ) : (
                            <span className="text-gray-600 italic">Không có Email</span>
                          )}
                        </td>

                        <td className="px-4 py-3.5">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            {acc.cookie ? (
                              <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                                <FileCheck className="w-3 h-3" /> Cookie OK
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 text-[11px] px-2 py-0.5 rounded bg-amber-500/10 text-amber-400 border border-amber-500/20">
                                Cần Password
                              </span>
                            )}
                            {twoFaKey && (
                              <span
                                onClick={() => copyToClipboard(twoFaKey, "2FA Key")}
                                className="inline-flex items-center gap-1 text-[10px] font-mono px-1.5 py-0.5 rounded bg-blue-500/10 text-blue-400 border border-blue-500/20 cursor-pointer hover:bg-blue-500/20"
                                title={`Copy 2FA Key: ${twoFaKey}`}
                              >
                                <Key className="w-3 h-3" /> {twoFaKey}
                              </span>
                            )}
                          </div>
                        </td>

                        <td className="px-4 py-3.5 font-mono text-[11px] text-gray-400">
                          {acc.proxy ? (
                            <span className="flex items-center gap-1 text-blue-400">
                              <Wifi className="w-3 h-3" /> {acc.proxy}
                            </span>
                          ) : (
                            <span className="text-gray-600">IP Gốc</span>
                          )}
                        </td>

                        <td className="px-4 py-3.5 text-center font-extrabold text-blue-400 text-sm">
                          {acc.created_pages_count ?? 0}
                        </td>

                        <td className="px-4 py-3.5 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            {/* Toggle 10 fields detail view */}
                            <button
                              onClick={() => setExpandedUid(isExpanded ? null : acc.uid)}
                              className={`p-1.5 rounded-lg border transition-colors ${
                                isExpanded
                                  ? "bg-purple-600/30 text-purple-300 border-purple-500/50"
                                  : "bg-gray-800 text-gray-400 hover:text-gray-200 border-gray-700"
                              }`}
                              title="Xem chi tiết 10 trường dữ liệu"
                            >
                              {isExpanded ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                            </button>

                            {/* Auto-login button */}
                            <button
                              onClick={() => onOpenBrowser(acc.uid)}
                              className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-600/20 hover:bg-emerald-600/40 text-emerald-400 border border-emerald-500/30 transition-colors font-semibold text-[11px]"
                              title="Auto-login mở Chrome cho nick này"
                            >
                              <Chrome className="w-3.5 h-3.5" />
                              <span>Auto-login / Mở Browser</span>
                            </button>

                            {/* Edit button */}
                            <button
                              onClick={() => onEditAccount(acc.uid)}
                              className="p-1.5 rounded-lg bg-blue-600/20 hover:bg-blue-600/40 text-blue-400 border border-blue-500/30 transition-colors"
                              title="Chỉnh sửa nick"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>

                            {/* Delete button */}
                            <button
                              onClick={() => onDeleteAccount(acc.uid)}
                              className="p-1.5 rounded-lg bg-red-600/20 hover:bg-red-600/40 text-red-400 border border-red-500/30 transition-colors"
                              title="Xóa nick"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>

                      {/* Expandable 10 Full Fields Panel */}
                      {isExpanded && (
                        <tr className="bg-[#0f141c]">
                          <td colSpan={7} className="p-4 border-b border-[#21262d]">
                            <div className="space-y-3">
                              <div className="flex items-center justify-between border-b border-gray-800 pb-2">
                                <h4 className="font-bold text-xs text-purple-300 uppercase tracking-wider flex items-center gap-1.5">
                                  <Eye className="w-4 h-4 text-purple-400" /> Bảng Chi Tiết 10 Trường Dữ Liệu ({acc.uid})
                                </h4>
                                <span className="text-[10px] text-gray-500 font-mono">Bấm biểu tượng để sao chép nhanh</span>
                              </div>

                              <div className="grid grid-cols-2 md:grid-cols-5 gap-3 text-[11px] font-mono">
                                <div className="p-2.5 bg-[#161b22] border border-[#21262d] rounded-xl space-y-1 relative group">
                                  <span className="text-[9px] text-gray-400 uppercase font-semibold block">1. UID</span>
                                  <div className="text-white truncate font-bold">{acc.uid}</div>
                                  <button onClick={() => copyToClipboard(acc.uid, "UID")} className="absolute top-2 right-2 text-gray-500 hover:text-white" title="Sao chép UID">
                                    <Copy className="w-3 h-3" />
                                  </button>
                                </div>

                                <div className="p-2.5 bg-[#161b22] border border-[#21262d] rounded-xl space-y-1 relative group">
                                  <span className="text-[9px] text-gray-400 uppercase font-semibold block">2. Pass FB</span>
                                  <div className="text-emerald-400 truncate font-bold">{acc.password || "-"}</div>
                                  {acc.password && (
                                    <button onClick={() => copyToClipboard(acc.password!, "Pass FB")} className="absolute top-2 right-2 text-gray-500 hover:text-white" title="Sao chép Pass FB">
                                      <Copy className="w-3 h-3" />
                                    </button>
                                  )}
                                </div>

                                <div className="p-2.5 bg-[#161b22] border border-[#21262d] rounded-xl space-y-1 relative group">
                                  <span className="text-[9px] text-gray-400 uppercase font-semibold block">3. 2FA Key</span>
                                  <div className="text-amber-400 truncate font-bold">{twoFaKey || "-"}</div>
                                  {twoFaKey && (
                                    <button onClick={() => copyToClipboard(twoFaKey, "2FA Key")} className="absolute top-2 right-2 text-gray-500 hover:text-white" title="Sao chép 2FA Key">
                                      <Copy className="w-3 h-3" />
                                    </button>
                                  )}
                                </div>

                                <div className="p-2.5 bg-[#161b22] border border-[#21262d] rounded-xl space-y-1 relative group">
                                  <span className="text-[9px] text-gray-400 uppercase font-semibold block">4. Cookie</span>
                                  <div className="text-gray-300 truncate" title={acc.cookie}>{acc.cookie ? `${acc.cookie.substring(0, 18)}...` : "-"}</div>
                                  {acc.cookie && (
                                    <button onClick={() => copyToClipboard(acc.cookie!, "Cookie")} className="absolute top-2 right-2 text-gray-500 hover:text-white" title="Sao chép Cookie">
                                      <Copy className="w-3 h-3" />
                                    </button>
                                  )}
                                </div>

                                <div className="p-2.5 bg-[#161b22] border border-[#21262d] rounded-xl space-y-1 relative group">
                                  <span className="text-[9px] text-gray-400 uppercase font-semibold block">5. Token FB</span>
                                  <div className="text-blue-400 truncate" title={acc.token}>{acc.token ? `${acc.token.substring(0, 18)}...` : "-"}</div>
                                  {acc.token && (
                                    <button onClick={() => copyToClipboard(acc.token!, "Token FB")} className="absolute top-2 right-2 text-gray-500 hover:text-white" title="Sao chép Token FB">
                                      <Copy className="w-3 h-3" />
                                    </button>
                                  )}
                                </div>

                                <div className="p-2.5 bg-[#161b22] border border-[#21262d] rounded-xl space-y-1 relative group">
                                  <span className="text-[9px] text-gray-400 uppercase font-semibold block">6. Email</span>
                                  <div className="text-white truncate">{acc.email || "-"}</div>
                                  {acc.email && (
                                    <button onClick={() => copyToClipboard(acc.email!, "Email")} className="absolute top-2 right-2 text-gray-500 hover:text-white" title="Sao chép Email">
                                      <Copy className="w-3 h-3" />
                                    </button>
                                  )}
                                </div>

                                <div className="p-2.5 bg-[#161b22] border border-[#21262d] rounded-xl space-y-1 relative group">
                                  <span className="text-[9px] text-gray-400 uppercase font-semibold block">7. Pass Mail</span>
                                  <div className="text-emerald-400 truncate font-bold">{mailPass || "-"}</div>
                                  {mailPass && (
                                    <button onClick={() => copyToClipboard(mailPass, "Pass Mail")} className="absolute top-2 right-2 text-gray-500 hover:text-white" title="Sao chép Pass Mail">
                                      <Copy className="w-3 h-3" />
                                    </button>
                                  )}
                                </div>

                                <div className="p-2.5 bg-[#161b22] border border-[#21262d] rounded-xl space-y-1 relative group">
                                  <span className="text-[9px] text-gray-400 uppercase font-semibold block">8. Mail Khôi Phục</span>
                                  <div className="text-cyan-400 truncate">{acc.mail_recovery || "-"}</div>
                                  {acc.mail_recovery && (
                                    <button onClick={() => copyToClipboard(acc.mail_recovery!, "Mail Khôi Phục")} className="absolute top-2 right-2 text-gray-500 hover:text-white" title="Sao chép Mail Khôi Phục">
                                      <Copy className="w-3 h-3" />
                                    </button>
                                  )}
                                </div>

                                <div className="p-2.5 bg-[#161b22] border border-[#21262d] rounded-xl space-y-1 relative group">
                                  <span className="text-[9px] text-gray-400 uppercase font-semibold block">9. Token Hotmail</span>
                                  <div className="text-gray-300 truncate" title={acc.token_hotmail}>{acc.token_hotmail ? `${acc.token_hotmail.substring(0, 18)}...` : "-"}</div>
                                  {acc.token_hotmail && (
                                    <button onClick={() => copyToClipboard(acc.token_hotmail!, "Token Hotmail")} className="absolute top-2 right-2 text-gray-500 hover:text-white" title="Sao chép Token Hotmail">
                                      <Copy className="w-3 h-3" />
                                    </button>
                                  )}
                                </div>

                                <div className="p-2.5 bg-[#161b22] border border-[#21262d] rounded-xl space-y-1 relative group">
                                  <span className="text-[9px] text-gray-400 uppercase font-semibold block">10. Client ID</span>
                                  <div className="text-[#f0f6fc] truncate">{acc.client_id || "-"}</div>
                                  {acc.client_id && (
                                    <button onClick={() => copyToClipboard(acc.client_id!, "Client ID")} className="absolute top-2 right-2 text-gray-500 hover:text-white" title="Sao chép Client ID">
                                      <Copy className="w-3 h-3" />
                                    </button>
                                  )}
                                </div>
                              </div>
                            </div>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
