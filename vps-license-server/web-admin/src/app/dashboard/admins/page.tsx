"use client";

import React, { useState, useEffect, useMemo } from "react";
import { api, User } from "@/lib/api";
import "./admins.css";

import { IconPlus } from "./components/AdminIcons";
import { AdminMetrics } from "./components/AdminMetrics";
import { AdminToolbar } from "./components/AdminToolbar";
import { AdminTable } from "./components/AdminTable";
import { AdminModal } from "./components/AdminModal";
import { AdminDetailDrawer } from "./components/AdminDetailDrawer";
import { Toast, ToastState } from "./components/Toast";
import { fmtDateTime } from "./utils";

const PAGE_SIZE = 8;

export default function AdminsPage() {
  const [allAdmins, setAllAdmins] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [filterStatus, setFilterStatus] = useState("all");
  const [sortOrder, setSortOrder] = useState<"newest" | "oldest">("newest");
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [page, setPage] = useState(1);
  const [toast, setToast] = useState<ToastState>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<User | null>(null);
  const [detailTarget, setDetailTarget] = useState<User | null>(null);

  const showToast = (msg: string, type: "success" | "error" = "success") => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3000);
  };

  const loadAdmins = async (spinner = true) => {
    if (spinner) setLoading(true);
    try {
      let data: User[] = [];
      try {
        data = await api.getAdmins();
      } catch (err) {
        const all = await api.getUsers();
        data = all.filter((u) => u.role === "admin" || u.role === "superadmin");
      }
      setAllAdmins(data);
    } catch (e: any) {
      console.error(e);
      showToast(e.message || "Lỗi khi tải danh sách admin", "error");
    } finally {
      if (spinner) setLoading(false);
    }
  };

  useEffect(() => {
    loadAdmins();
  }, []);

  /* ── Derived stats ── */
  const totalAdmins = allAdmins.length;
  const activeAdmins = allAdmins.filter((u) => u.status === "approved").length;
  const lockedAdmins = allAdmins.filter((u) => u.status === "banned").length;
  const activePct =
    totalAdmins > 0 ? Math.round((activeAdmins / totalAdmins) * 100) : 0;

  /* ── Filter + search + sort ── */
  const filtered = useMemo(() => {
    const list = allAdmins.filter((u) => {
      const matchStatus =
        filterStatus === "all" ||
        (filterStatus === "active" && u.status === "approved") ||
        (filterStatus === "locked" && u.status === "banned");
      const q = search.toLowerCase();
      const matchSearch =
        !q ||
        u.username.toLowerCase().includes(q) ||
        u.contact_info.toLowerCase().includes(q) ||
        String(u.id).includes(q);
      return matchStatus && matchSearch;
    });

    list.sort((a, b) => {
      const da = new Date(a.created_at).getTime();
      const db = new Date(b.created_at).getTime();
      return sortOrder === "newest" ? db - da : da - db;
    });

    return list;
  }, [allAdmins, filterStatus, search, sortOrder]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageItems = filtered.slice(
    (safePage - 1) * PAGE_SIZE,
    safePage * PAGE_SIZE
  );
  const rangeStart = filtered.length === 0 ? 0 : (safePage - 1) * PAGE_SIZE + 1;
  const rangeEnd = Math.min(safePage * PAGE_SIZE, filtered.length);

  /* ── Selection ── */
  const allSelected =
    pageItems.length > 0 && pageItems.every((u) => selectedIds.includes(u.id));

  const toggleAll = () => {
    if (allSelected) {
      setSelectedIds(
        selectedIds.filter((id) => !pageItems.some((u) => u.id === id))
      );
    } else {
      setSelectedIds([
        ...new Set([...selectedIds, ...pageItems.map((u) => u.id)]),
      ]);
    }
  };

  const toggleOne = (id: number) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  /* ── Actions ── */
  const handleBan = async (user: User) => {
    if (!confirm(`Khóa tài khoản Admin ${user.username}?`)) return;
    try {
      await api.banUser(user.id);
      showToast(`Đã khóa Admin ${user.username}`);
      setDetailTarget((prev) =>
        prev?.id === user.id ? { ...prev, status: "banned" } : prev
      );
      loadAdmins(false);
    } catch (e: any) {
      showToast(e.message || "Lỗi khi khóa", "error");
    }
  };

  const handleUnban = async (user: User) => {
    if (!confirm(`Mở khóa Admin ${user.username}?`)) return;
    try {
      await api.unbanUser(user.id);
      showToast(`Đã mở khóa Admin ${user.username}`);
      setDetailTarget((prev) =>
        prev?.id === user.id ? { ...prev, status: "approved" } : prev
      );
      loadAdmins(false);
    } catch (e: any) {
      showToast(e.message || "Lỗi khi mở khóa", "error");
    }
  };

  const handleDelete = async (user: User) => {
    if (
      !confirm(
        `Bạn có chắc chắn muốn xoá vĩnh viễn tài khoản Admin ${user.username}?\nThao tác này không thể hoàn tác!`
      )
    ) {
      return;
    }
    try {
      await api.deleteUser(user.id);
      showToast(`Đã xoá tài khoản Admin ${user.username}`);
      setDetailTarget(null);
      loadAdmins(false);
    } catch (e: any) {
      showToast(e.message || "Lỗi khi xoá tài khoản", "error");
    }
  };

  const handleExportCSV = () => {
    if (allAdmins.length === 0) {
      showToast("Không có dữ liệu để xuất", "error");
      return;
    }
    const headers = [
      "ID",
      "Username",
      "Liên hệ",
      "Vai trò",
      "Trạng thái",
      "Ngày tạo",
    ];
    const rows = filtered.map((u) => [
      `#ADM-${String(u.id).padStart(3, "0")}`,
      u.username,
      `"${(u.contact_info || "").replace(/"/g, '""')}"`,
      u.role,
      u.status === "approved" ? "Hoạt động" : "Đã khóa",
      fmtDateTime(u.created_at),
    ]);
    const csvContent =
      "data:text/csv;charset=utf-8,\uFEFF" +
      [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute(
      "download",
      `admins_export_${new Date().toISOString().slice(0, 10)}.csv`
    );
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showToast(`Đã xuất ${filtered.length} admin ra CSV`);
  };

  return (
    <div className="adm-page">
      {/* ── Page Header ── */}
      <div className="adm-header">
        <div className="adm-header-text">
          <h1 className="adm-title">Quản lý Admin</h1>
          <p className="adm-subtitle">
            Quản lý tài khoản quản trị hệ thống và trạng thái truy cập.
          </p>
        </div>
        <button
          type="button"
          className="adm-btn-primary"
          onClick={() => {
            setEditTarget(null);
            setModalOpen(true);
          }}
        >
          <IconPlus />
          Thêm Admin
        </button>
      </div>

      {/* ── Summary Cards ── */}
      <AdminMetrics
        totalAdmins={totalAdmins}
        activeAdmins={activeAdmins}
        lockedAdmins={lockedAdmins}
        activePct={activePct}
      />

      {/* ── Filter / Search Toolbar ── */}
      <AdminToolbar
        search={search}
        setSearch={setSearch}
        filterStatus={filterStatus}
        setFilterStatus={setFilterStatus}
        sortOrder={sortOrder}
        setSortOrder={setSortOrder}
        onResetPage={() => setPage(1)}
        onExportCSV={handleExportCSV}
      />

      {/* ── Table & Pagination ── */}
      <AdminTable
        loading={loading}
        pageItems={pageItems}
        allSelected={allSelected}
        selectedIds={selectedIds}
        safePage={safePage}
        pageSize={PAGE_SIZE}
        totalPages={totalPages}
        rangeStart={rangeStart}
        rangeEnd={rangeEnd}
        totalFiltered={filtered.length}
        toggleAll={toggleAll}
        toggleOne={toggleOne}
        setPage={setPage}
        onView={(u) => setDetailTarget(u)}
        onEdit={(u) => {
          setEditTarget(u);
          setModalOpen(true);
        }}
        onBan={handleBan}
        onUnban={handleUnban}
      />

      {/* ── Detail Drawer (Figma 1:1) ── */}
      <AdminDetailDrawer
        isOpen={Boolean(detailTarget)}
        admin={detailTarget}
        onClose={() => setDetailTarget(null)}
        onEdit={(u) => {
          setDetailTarget(null);
          setEditTarget(u);
          setModalOpen(true);
        }}
        onBan={handleBan}
        onUnban={handleUnban}
        onDelete={handleDelete}
      />

      {/* ── Add / Edit Modal ── */}
      <AdminModal
        isOpen={modalOpen}
        editTarget={editTarget}
        onClose={() => {
          setModalOpen(false);
          setEditTarget(null);
        }}
        onSuccess={(msg) => {
          showToast(msg);
          loadAdmins(false);
        }}
        onDelete={handleDelete}
      />

      {/* ── Toast Alert ── */}
      <Toast toast={toast} />
    </div>
  );
}
