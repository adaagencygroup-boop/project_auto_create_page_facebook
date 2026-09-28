"use client";

import React, { useState, useEffect, useMemo, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { api, User, Stats } from "@/lib/api";
import UserTable from "@/components/UserTable";
import AdminUserModal from "@/components/AdminUserModal";
import "./users.css";

function UsersPageContent() {
  const searchParams = useSearchParams();
  const initialStatus = searchParams.get("status") || "all";

  const [users, setUsers] = useState<User[]>([]);
  const [stats, setStats] = useState<Stats | null>(null);
  const [filterStatus, setFilterStatus] = useState<string>(initialStatus);
  const [searchTerm, setSearchTerm] = useState<string>("");
  const [loading, setLoading] = useState<boolean>(true);
  const [isAddModalOpen, setIsAddModalOpen] = useState<boolean>(false);
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const loadUsers = async (showSpinner = true) => {
    if (showSpinner) setLoading(true);
    try {
      const [data, s] = await Promise.all([
        api.getUsers(filterStatus === "all" ? undefined : filterStatus),
        api.getStats().catch(() => null),
      ]);
      const regularUsers = (data || []).filter(
        (u) => u.role !== "admin" && u.role !== "superadmin"
      );
      setUsers(regularUsers);
      if (s) setStats(s);
    } catch (e) {
      console.error(e);
    } finally {
      if (showSpinner) setLoading(false);
    }
  };

  useEffect(() => {
    loadUsers(true);
    setPage(1);
    setSelectedIds([]);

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
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filterStatus]);

  const filteredUsers = useMemo(
    () =>
      users.filter(
        (u) =>
          u.username.toLowerCase().includes(searchTerm.toLowerCase()) ||
          u.contact_info.toLowerCase().includes(searchTerm.toLowerCase()) ||
          (u.hwid && u.hwid.toLowerCase().includes(searchTerm.toLowerCase())) ||
          String(u.id).includes(searchTerm)
      ),
    [users, searchTerm]
  );

  const totalPages = Math.max(1, Math.ceil(filteredUsers.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pageUsers = filteredUsers.slice((safePage - 1) * pageSize, safePage * pageSize);
  const rangeStart = filteredUsers.length === 0 ? 0 : (safePage - 1) * pageSize + 1;
  const rangeEnd = Math.min(safePage * pageSize, filteredUsers.length);

  const handleBulkBan = async () => {
    if (selectedIds.length === 0) {
      alert("Chọn ít nhất một người dùng để khóa.");
      return;
    }
    if (!confirm(`Khóa ${selectedIds.length} tài khoản đã chọn?`)) return;
    for (const id of selectedIds) {
      try {
        await api.banUser(id);
      } catch (e) {
        console.error(e);
      }
    }
    setSelectedIds([]);
    loadUsers(true);
  };

  const handleBulkDelete = async () => {
    if (selectedIds.length === 0) {
      alert("Chọn ít nhất một người dùng để xóa.");
      return;
    }
    if (!confirm(`XÓA VĨNH VIỄN ${selectedIds.length} tài khoản? Không thể hoàn tác.`)) return;
    for (const id of selectedIds) {
      try {
        await api.deleteUser(id);
      } catch (e) {
        console.error(e);
      }
    }
    setSelectedIds([]);
    loadUsers(true);
  };

  const total = stats?.total_users ?? users.length;
  const active = stats?.approved ?? users.filter((u) => u.status === "approved").length;
  const pending = stats?.pending ?? users.filter((u) => u.status === "pending").length;

  return (
    <div className="users-page">
      <div className="users-page-header">
        <div className="users-page-header-text">
          <h1 className="users-page-title">Quản lý người dùng</h1>
          <p className="users-page-subtitle">
            Danh sách người dùng đăng ký, trạng thái phê duyệt và quản lý license phần mềm.
          </p>
        </div>
        <button type="button" onClick={() => setIsAddModalOpen(true)} className="users-btn-primary">
          <img src="/icons/users-user-plus.svg" alt="" />
          Thêm người dùng
        </button>
      </div>

      <div className="users-metrics">
        <div className="users-metric-card users-metric-card--total">
          <div className="users-metric-icon users-metric-icon--total">
            <img src="/icons/users-stat-users.svg" alt="" width={25} height={20} />
          </div>
          <div className="users-metric-body">
            <span className="users-metric-label">TỔNG SỐ</span>
            <span className="users-metric-value users-metric-value--total">
              {total.toLocaleString("en-US")}
            </span>
          </div>
        </div>

        <div className="users-metric-card users-metric-card--active">
          <div className="users-metric-icon users-metric-icon--active">
            <img src="/icons/users-stat-shield.svg" alt="" width={20} height={20} />
          </div>
          <div className="users-metric-body">
            <span className="users-metric-label">ĐANG HOẠT ĐỘNG</span>
            <span className="users-metric-value users-metric-value--active">
              {active.toLocaleString("en-US")}
            </span>
          </div>
        </div>

        <div className="users-metric-card users-metric-card--pending">
          <div className="users-metric-icon users-metric-icon--pending">
            <img src="/icons/users-stat-pending.svg" alt="" width={20} height={18} />
          </div>
          <div className="users-metric-body">
            <span className="users-metric-label">CHỜ DUYỆT</span>
            <span className="users-metric-value users-metric-value--pending">{pending}</span>
          </div>
        </div>
      </div>

      <div className="users-toolbar">
        <div className="users-toolbar-left">
          <div className="users-search">
            <span className="users-search-icon">
              <img src="/icons/users-search.svg" alt="" width={16} height={16} />
            </span>
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => {
                setSearchTerm(e.target.value);
                setPage(1);
              }}
              placeholder="Tìm kiếm username, email, SĐT, HWID..."
              className="users-search-input"
            />
          </div>

          <div className="users-select-wrap">
            <select
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value)}
              className="users-select"
            >
              <option value="all">Tất cả trạng thái</option>
              <option value="pending">Chờ duyệt</option>
              <option value="approved">Đã duyệt</option>
              <option value="banned">Đã khoá</option>
            </select>
            <img
              src="/icons/users-select-chevron.svg"
              alt=""
              className="users-select-chevron"
            />
          </div>

          <button type="button" className="users-tool-btn" title="Lọc theo thời gian">
            <img src="/icons/users-calendar.svg" alt="" width={16} height={16} />
            Thời gian
          </button>

          <button
            type="button"
            onClick={() => loadUsers(true)}
            className="users-tool-btn users-tool-btn--icon"
            title="Xuất / làm mới"
          >
            <img src="/icons/users-download.svg" alt="" width={16} height={16} />
          </button>

          <button type="button" className="users-tool-btn users-tool-btn--icon" title="Tuỳ chỉnh cột">
            <img src="/icons/users-sliders.svg" alt="" width={16} height={16} />
          </button>
        </div>

        <div className="users-toolbar-right">
          <button type="button" onClick={handleBulkBan} className="users-btn-lock">
            <img src="/icons/users-lock.svg" alt="" width={14} height={14} />
            Khóa tài khoản
          </button>
          <button type="button" onClick={handleBulkDelete} className="users-btn-delete">
            <img src="/icons/users-trash.png" alt="" width={14} height={14} />
            Xóa người dùng
          </button>
        </div>
      </div>

      {loading ? (
        <div className="users-loading">Đang tải danh sách người dùng...</div>
      ) : (
        <UserTable
          users={pageUsers}
          allFilteredCount={filteredUsers.length}
          selectedIds={selectedIds}
          onSelectionChange={setSelectedIds}
          onRefresh={() => loadUsers(true)}
          pagination={{
            page: safePage,
            pageSize,
            total: filteredUsers.length,
            rangeStart,
            rangeEnd,
            totalPages,
            onPageChange: setPage,
            onPageSizeChange: (n) => {
              setPageSize(n);
              setPage(1);
            },
          }}
        />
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

export default function UsersPage() {
  return (
    <Suspense fallback={<div className="users-loading">Đang tải...</div>}>
      <UsersPageContent />
    </Suspense>
  );
}
