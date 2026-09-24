"use client";

import React, { useState } from "react";
import { User, api } from "@/lib/api";
import { CheckCircle, Clock, Ban, RefreshCw, Smartphone, Mail, ShieldAlert, Edit3, Trash2, Unlock } from "lucide-react";
import ApprovalModal from "./ApprovalModal";
import ExtendModal from "./ExtendModal";
import AdminUserModal from "./AdminUserModal";

interface Props {
  users: User[];
  onRefresh: () => void;
}

export default function UserTable({ users, onRefresh }: Props) {
  const [selectedUserForApprove, setSelectedUserForApprove] = useState<User | null>(null);
  const [selectedUserForExtend, setSelectedUserForExtend] = useState<User | null>(null);
  const [selectedUserForEdit, setSelectedUserForEdit] = useState<User | null>(null);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [actionLoading, setActionLoading] = useState<number | null>(null);

  const handleBan = async (user: User) => {
    if (!confirm(`Bạn có chắc chắn muốn KHÓA tài khoản ${user.username}?`)) return;
    setActionLoading(user.id);
    try {
      await api.banUser(user.id);
      onRefresh();
    } catch (e: any) {
      alert(e.message || "Lỗi khi khóa tài khoản");
    } finally {
      setActionLoading(null);
    }
  };

  const handleUnban = async (user: User) => {
    if (!confirm(`Xác nhận MỞ KHÓA tài khoản ${user.username}?`)) return;
    setActionLoading(user.id);
    try {
      await api.unbanUser(user.id);
      onRefresh();
    } catch (e: any) {
      alert(e.message || "Lỗi khi mở khóa tài khoản");
    } finally {
      setActionLoading(null);
    }
  };

  const handleDelete = async (user: User) => {
    if (!confirm(`CẢNH BÁO: XÓA VĨNH VIỄN tài khoản ${user.username}? Hành động không thể hoàn tác.`)) return;
    setActionLoading(user.id);
    try {
      await api.deleteUser(user.id);
      onRefresh();
    } catch (e: any) {
      alert(e.message || "Lỗi khi xóa tài khoản");
    } finally {
      setActionLoading(null);
    }
  };

  const handleResetHwid = async (user: User) => {
    if (!confirm(`Reset HWID của ${user.username}? Thiết bị hiện tại sẽ bị hủy liên kết.`)) return;
    setActionLoading(user.id);
    try {
      await api.resetHwid(user.id);
      onRefresh();
    } catch (e: any) {
      alert(e.message || "Lỗi khi reset HWID");
    } finally {
      setActionLoading(null);
    }
  };

  const getStatusBadge = (status: string, daysRemaining: number | null) => {
    if (status === "pending") {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-amber-500/10 text-amber-400 border border-amber-500/20">
          <Clock className="w-3 h-3" /> Chờ Duyệt
        </span>
      );
    }
    if (status === "banned") {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-red-500/10 text-red-400 border border-red-500/20">
          <Ban className="w-3 h-3" /> Đã Khóa
        </span>
      );
    }
    if (daysRemaining !== null && daysRemaining <= 0) {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-rose-500/10 text-rose-400 border border-rose-500/20">
          <ShieldAlert className="w-3 h-3" /> Hết Hạn
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
        <CheckCircle className="w-3 h-3" /> Hoạt Động
      </span>
    );
  };

  return (
    <>
      <div className="bg-gray-900 border border-gray-800 rounded-2xl overflow-hidden shadow-xl">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-gray-950/80 text-gray-400 border-b border-gray-800 uppercase tracking-wider font-semibold">
              <tr>
                <th className="px-5 py-4">ID / Username</th>
                <th className="px-5 py-4">Liên Hệ</th>
                <th className="px-5 py-4">Khóa Máy (HWID)</th>
                <th className="px-5 py-4">Trạng Thái</th>
                <th className="px-5 py-4">Thời Hạn</th>
                <th className="px-5 py-4 text-right">Thao Tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-800/60 font-medium">
              {users.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-5 py-8 text-center text-gray-500 text-sm">
                    Không tìm thấy người dùng nào
                  </td>
                </tr>
              ) : (
                users.map((u) => (
                  <tr key={u.id} className="hover:bg-gray-800/40 transition-colors">
                    <td className="px-5 py-4">
                      <div className="font-bold text-gray-200 text-sm">{u.username}</div>
                      <div className="text-[10px] text-gray-500 font-mono">ID: #{u.id} • {new Date(u.created_at).toLocaleDateString("vi-VN")}</div>
                    </td>
                    <td className="px-5 py-4 text-gray-300">
                      <div className="flex items-center gap-1.5">
                        <Mail className="w-3.5 h-3.5 text-blue-400 shrink-0" />
                        <span>{u.contact_info}</span>
                      </div>
                    </td>
                    <td className="px-5 py-4 font-mono text-[11px]">
                      {u.hwid ? (
                        <div className="flex items-center gap-1 text-emerald-400 bg-emerald-950/30 px-2 py-1 rounded border border-emerald-800/40 w-max">
                          <Smartphone className="w-3 h-3 shrink-0" />
                          <span className="truncate max-w-[120px]">{u.hwid}</span>
                        </div>
                      ) : (
                        <span className="text-gray-500 italic">Chưa liên kết</span>
                      )}
                    </td>
                    <td className="px-5 py-4">{getStatusBadge(u.status, u.days_remaining)}</td>
                    <td className="px-5 py-4">
                      {u.expired_at ? (
                        <div>
                          <div className="text-gray-200 font-semibold">{new Date(u.expired_at).toLocaleDateString("vi-VN")}</div>
                          <div className={`text-[10px] ${u.days_remaining && u.days_remaining <= 3 ? "text-red-400 font-bold" : "text-gray-400"}`}>
                            {u.days_remaining !== null ? `Còn ${u.days_remaining} ngày` : "-"}
                          </div>
                        </div>
                      ) : (
                        <span className="text-gray-500">-</span>
                      )}
                    </td>
                    <td className="px-5 py-4 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        {u.status === "pending" && (
                          <button
                            onClick={() => setSelectedUserForApprove(u)}
                            className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs transition-colors shadow-lg shadow-emerald-600/20"
                          >
                            Duyệt Kích Hoạt
                          </button>
                        )}

                        {/* Edit User Button */}
                        <button
                          onClick={() => {
                            setSelectedUserForEdit(u);
                            setIsEditModalOpen(true);
                          }}
                          className="p-1.5 rounded-lg bg-gray-800 hover:bg-gray-700 text-gray-300 border border-gray-700 transition-colors"
                          title="Sửa thông tin user"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>

                        {/* Extend Button */}
                        <button
                          onClick={() => setSelectedUserForExtend(u)}
                          className="p-1.5 rounded-lg bg-blue-600/20 hover:bg-blue-600/40 text-blue-400 border border-blue-500/30 transition-colors"
                          title="Gia hạn ngày"
                        >
                          <Clock className="w-4 h-4" />
                        </button>

                        {/* Reset HWID */}
                        {u.hwid && (
                          <button
                            onClick={() => handleResetHwid(u)}
                            disabled={actionLoading === u.id}
                            className="p-1.5 rounded-lg bg-amber-600/20 hover:bg-amber-600/40 text-amber-400 border border-amber-500/30 transition-colors"
                            title="Reset HWID (Đổi máy)"
                          >
                            <RefreshCw className="w-4 h-4" />
                          </button>
                        )}

                        {/* Ban / Unban Toggle */}
                        {u.status === "banned" ? (
                          <button
                            onClick={() => handleUnban(u)}
                            disabled={actionLoading === u.id}
                            className="p-1.5 rounded-lg bg-emerald-600/20 hover:bg-emerald-600/40 text-emerald-400 border border-emerald-500/30 transition-colors"
                            title="Mở khóa tài khoản"
                          >
                            <Unlock className="w-4 h-4" />
                          </button>
                        ) : (
                          <button
                            onClick={() => handleBan(u)}
                            disabled={actionLoading === u.id}
                            className="p-1.5 rounded-lg bg-red-600/20 hover:bg-red-600/40 text-red-400 border border-red-500/30 transition-colors"
                            title="Khóa tài khoản"
                          >
                            <Ban className="w-4 h-4" />
                          </button>
                        )}

                        {/* Delete User */}
                        <button
                          onClick={() => handleDelete(u)}
                          disabled={actionLoading === u.id}
                          className="p-1.5 rounded-lg bg-red-950/40 hover:bg-red-900/60 text-red-400 border border-red-800/40 transition-colors"
                          title="Xóa user vĩnh viễn"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <ApprovalModal
        user={selectedUserForApprove}
        onClose={() => setSelectedUserForApprove(null)}
        onSuccess={onRefresh}
      />

      <ExtendModal
        user={selectedUserForExtend}
        onClose={() => setSelectedUserForExtend(null)}
        onSuccess={onRefresh}
      />

      <AdminUserModal
        user={selectedUserForEdit}
        isOpen={isEditModalOpen}
        onClose={() => {
          setIsEditModalOpen(false);
          setSelectedUserForEdit(null);
        }}
        onSuccess={onRefresh}
      />
    </>
  );
}
