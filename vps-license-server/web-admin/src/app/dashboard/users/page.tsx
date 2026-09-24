"use client";

import React, { useState, useEffect } from "react";
import { useSearchParams } from "next/navigation";
import { api, User } from "@/lib/api";
import UserTable from "@/components/UserTable";
import AdminUserModal from "@/components/AdminUserModal";
import { RefreshCw, Filter, Search, UserPlus } from "lucide-react";

export default function UsersPage() {
  const searchParams = useSearchParams();
  const initialStatus = searchParams.get("status") || "all";

  const [users, setUsers] = useState<User[]>([]);
  const [filterStatus, setFilterStatus] = useState<string>(initialStatus);
  const [searchTerm, setSearchTerm] = useState<string>("");
  const [loading, setLoading] = useState<boolean>(true);
  const [isAddModalOpen, setIsAddModalOpen] = useState<boolean>(false);

  const loadUsers = async (showSpinner = true) => {
    if (showSpinner) setLoading(true);
    try {
      const data = await api.getUsers(filterStatus === "all" ? undefined : filterStatus);
      setUsers(data);
    } catch (e) {
      console.error(e);
    } finally {
      if (showSpinner) setLoading(false);
    }
  };

  useEffect(() => {
    loadUsers(true);

    // Listen for Realtime SSE updates from VPS
    const VPS_BASE = process.env.NEXT_PUBLIC_VPS_API_URL || "http://localhost:8000";
    const es = new EventSource(`${VPS_BASE}/api/v1/admin/notifications/stream`);

    es.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        if (data.type === "NEW_REGISTRATION" || data.type === "connected") {
          loadUsers(false);
        }
      } catch (e) {
        console.error("SSE parse error", e);
      }
    };

    return () => {
      es.close();
    };
  }, [filterStatus]);

  const filteredUsers = users.filter(
    (u) =>
      u.username.toLowerCase().includes(searchTerm.toLowerCase()) ||
      u.contact_info.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (u.hwid && u.hwid.toLowerCase().includes(searchTerm.toLowerCase()))
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-extrabold text-white tracking-tight">Quản Lý Người Dùng & Bản Quyền</h2>
          <p className="text-xs text-gray-400 mt-1">
            Thêm, sửa, xóa, duyệt, khóa/mở khóa tài khoản và gia hạn ngày sử dụng (Realtime)
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setIsAddModalOpen(true)}
            className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold shadow-lg shadow-blue-600/20 transition-all"
          >
            <UserPlus className="w-4 h-4" />
            <span>Thêm Người Dùng</span>
          </button>

          <button
            onClick={() => loadUsers(true)}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-gray-800 hover:bg-gray-700 text-gray-200 text-xs font-semibold border border-gray-700 transition-colors"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
            <span>Làm Mới</span>
          </button>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="flex flex-col md:flex-row items-center justify-between gap-4 bg-gray-900/60 p-3 rounded-2xl border border-gray-800">
        <div className="flex items-center gap-1.5 overflow-x-auto w-full md:w-auto pb-2 md:pb-0">
          <Filter className="w-4 h-4 text-gray-500 ml-2 mr-1 shrink-0" />
          {[
            { id: "all", label: "Tất Cả" },
            { id: "pending", label: "Chờ Duyệt" },
            { id: "approved", label: "Đã Duyệt" },
            { id: "banned", label: "Đã Khóa" },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setFilterStatus(tab.id)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-colors ${
                filterStatus === tab.id
                  ? "bg-blue-600 text-white shadow-md shadow-blue-600/20"
                  : "text-gray-400 hover:text-gray-200 hover:bg-gray-800/60"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="relative w-full md:w-72">
          <Search className="absolute left-3 top-2.5 w-4 h-4 text-gray-500" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Tìm theo username, liên hệ, HWID..."
            className="w-full bg-gray-950 border border-gray-800 rounded-xl pl-9 pr-3 py-2 text-xs text-white focus:outline-none focus:border-blue-500"
          />
        </div>
      </div>

      {/* User Table */}
      {loading ? (
        <div className="flex items-center justify-center py-16 text-gray-400 text-xs">
          Đang tải danh sách người dùng...
        </div>
      ) : (
        <UserTable users={filteredUsers} onRefresh={() => loadUsers(true)} />
      )}

      <AdminUserModal
        user={null}
        isOpen={isAddModalOpen}
        onClose={() => setIsAddModalOpen(false)}
        onSuccess={() => loadUsers(true)}
      />
    </div>
  );
}
