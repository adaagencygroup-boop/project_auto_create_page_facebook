"use client";

import React, { useState, useEffect, useCallback, useMemo } from "react";
import { localApi } from "@/lib/api_client";
import { PageHistoryItem, HistoryStats } from "@/types/history";
import { useToast } from "@/components/common/Alert";
import HistoryHeader from "./_components/HistoryHeader";
import HistoryStatCards from "./_components/HistoryStatCards";
import HistoryTable, { formatStandardFbUid, getVietnameseErrorMessage } from "./_components/HistoryTable";

export default function HistoryPage() {
  const toast = useToast();
  const [history, setHistory] = useState<PageHistoryItem[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [isExporting, setIsExporting] = useState<boolean>(false);

  // Filter States
  const [searchTerm, setSearchTerm] = useState<string>("");
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [dateFilter, setDateFilter] = useState<string>("ALL");
  const [categoryFilter, setCategoryFilter] = useState<string>("ALL");

  // Fetch real history data from Local Engine Backend API (127.0.0.1:28129/pages/history)
  const fetchHistory = useCallback(async (showRefreshAnim: boolean = false) => {
    if (showRefreshAnim) setIsRefreshing(true);
    try {
      const data = await localApi.getHistory();
      if (Array.isArray(data)) {
        setHistory(data);
      } else {
        setHistory([]);
      }
    } catch (e) {
      console.error("Could not fetch history from Local Engine:", e);
      setHistory([]);
    } finally {
      setLoading(false);
      if (showRefreshAnim) {
        setTimeout(() => setIsRefreshing(false), 400);
      }
    }
  }, []);

  useEffect(() => {
    fetchHistory();
  }, [fetchHistory]);

  // Reset Filters
  const handleResetFilters = useCallback(() => {
    setSearchTerm("");
    setStatusFilter("ALL");
    setDateFilter("ALL");
    setCategoryFilter("ALL");
  }, []);

  // Reset Filters & Refresh Data
  const handleResetAndRefresh = useCallback(() => {
    handleResetFilters();
    fetchHistory(true);
  }, [handleResetFilters, fetchHistory]);

  // Unique Categories for dropdown
  const uniqueCategories = useMemo(() => {
    return Array.from(
      new Set(history.map((h) => h.page_category).filter(Boolean))
    ) as string[];
  }, [history]);

  // Filtered History Data based on active filters
  const filteredHistory = useMemo(() => {
    return history.filter((item) => {
      // 1. Search term (matches page name, creator UID, admin UID, URL)
      if (searchTerm.trim()) {
        const q = searchTerm.toLowerCase();
        const matchName = item.page_name?.toLowerCase().includes(q);
        const creatorUidFormatted = formatStandardFbUid(item.creator_fb_uid);
        const adminUidFormatted = formatStandardFbUid(item.shared_admin_uid);
        const matchCreator = item.creator_fb_uid?.includes(q) || creatorUidFormatted.includes(q);
        const matchAdmin = item.shared_admin_uid?.includes(q) || adminUidFormatted.includes(q);
        const matchUrl = item.page_url?.toLowerCase().includes(q);
        if (!matchName && !matchCreator && !matchAdmin && !matchUrl) return false;
      }

      // 2. Status Filter
      if (statusFilter !== "ALL") {
        if (statusFilter === "SUCCESS" && item.status !== "SUCCESS") return false;
        if (statusFilter === "PARTIAL" && item.status !== "PARTIAL") return false;
        if (statusFilter === "FAILED" && item.status !== "FAILED") return false;
      }

      // 3. Category Filter
      if (categoryFilter !== "ALL") {
        if (item.page_category !== categoryFilter) return false;
      }

      // 4. Date Filter (Relative checking)
      if (dateFilter !== "ALL" && item.created_at) {
        const itemTime = new Date(item.created_at).getTime();
        const now = new Date();
        if (dateFilter === "TODAY") {
          const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
          if (itemTime < startOfToday) return false;
        } else if (dateFilter === "7_DAYS") {
          const sevenDaysAgo = now.getTime() - 7 * 24 * 3600 * 1000;
          if (itemTime < sevenDaysAgo) return false;
        } else if (dateFilter === "30_DAYS") {
          const thirtyDaysAgo = now.getTime() - 30 * 24 * 3600 * 1000;
          if (itemTime < thirtyDaysAgo) return false;
        }
      }

      return true;
    });
  }, [history, searchTerm, statusFilter, dateFilter, categoryFilter]);

  // Compute real statistics directly from fetched backend data (đếm cả FAILED và PARTIAL vào mục Thất bại / Lỗi)
  const stats: HistoryStats = useMemo(() => {
    const total = history.length;
    const success = history.filter((h) => h.status === "SUCCESS").length;
    const partial = history.filter((h) => h.status === "PARTIAL").length;
    const failed = history.filter((h) => h.status === "FAILED" || h.status === "PARTIAL").length;
    const uniqueCreators = new Set(history.map((h) => h.creator_fb_uid).filter(Boolean));
    const creators_count = uniqueCreators.size;

    return {
      total,
      success,
      failed,
      partial,
      creators_count,
    };
  }, [history]);

  // Export JSON Handler (Exports filtered items)
  const handleExportJson = () => {
    if (filteredHistory.length === 0) {
      toast.warning(
        "Không có dữ liệu phù hợp với bộ lọc hiện tại để xuất JSON.",
        "XUẤT DỮ LIỆU THẤT BẠI"
      );
      return;
    }
    setIsExporting(true);
    try {
      const isFiltered =
        searchTerm.trim() !== "" ||
        statusFilter !== "ALL" ||
        dateFilter !== "ALL" ||
        categoryFilter !== "ALL";
      const fileNameSuffix = isFiltered ? "loc" : "tat_ca";
      const dataStr =
        "data:text/json;charset=utf-8," +
        encodeURIComponent(JSON.stringify(filteredHistory, null, 2));
      const downloadAnchor = document.createElement("a");
      downloadAnchor.setAttribute("href", dataStr);
      downloadAnchor.setAttribute(
        "download",
        `fanpage_history_${fileNameSuffix}_${new Date().toISOString().slice(0, 10)}.json`
      );
      document.body.appendChild(downloadAnchor);
      downloadAnchor.click();
      downloadAnchor.remove();
      toast.success(
        `Đã xuất thành công ${filteredHistory.length} bản ghi lịch sử dạng JSON!`,
        "XUẤT FILE THÀNH CÔNG"
      );
    } catch (e: any) {
      toast.error(
        e?.message || "Có lỗi xảy ra khi xuất file JSON.",
        "LỖI XUẤT DỮ LIỆU"
      );
    } finally {
      setIsExporting(false);
    }
  };

  // Export Excel/CSV Handler (Exports filtered items)
  const handleExportExcel = () => {
    if (filteredHistory.length === 0) {
      toast.warning(
        "Không có dữ liệu phù hợp với bộ lọc hiện tại để xuất Excel.",
        "XUẤT DỮ LIỆU THẤT BẠI"
      );
      return;
    }
    setIsExporting(true);
    try {
      const isFiltered =
        searchTerm.trim() !== "" ||
        statusFilter !== "ALL" ||
        dateFilter !== "ALL" ||
        categoryFilter !== "ALL";
      const fileNameSuffix = isFiltered ? "loc" : "tat_ca";
      const headers = [
        "STT",
        "Tên Fanpage",
        "Ngành Hàng / Danh Mục",
        "UID Tạo Page (Creator)",
        "UID Quản Trị Viên (Admin)",
        "Trạng Thái",
        "Liên Kết Page (URL)",
        "Thông Báo / Chi Tiết Lỗi",
        "Thời Gian Tạo",
      ];

      const rows = filteredHistory.map((h, idx) => [
        idx + 1,
        `"${(h.page_name || "").replace(/"/g, '""')}"`,
        `"${(h.page_category || "").replace(/"/g, '""')}"`,
        `"\t${formatStandardFbUid(h.creator_fb_uid)}"`,
        `"\t${formatStandardFbUid(h.shared_admin_uid)}"`,
        `"${h.status === "SUCCESS" ? "Thành công (SUCCESS)" : h.status === "PARTIAL" ? "Bán phần (PARTIAL)" : "Thất bại (FAILED)"}"`,
        `"${(h.page_url || "").replace(/"/g, '""')}"`,
        `"${(h.status === "FAILED" || h.status === "PARTIAL" ? getVietnameseErrorMessage(h.log_detail) : (h.log_detail || "Hoàn tất tạo trang")).replace(/"/g, '""')}"`,
        `"${h.created_at ? new Date(h.created_at).toLocaleString("vi-VN") : ""}"`,
      ]);

      const csvContent =
        "data:text/csv;charset=utf-8,\uFEFF" +
        [headers.join(","), ...rows.map((e) => e.join(","))].join("\n");
      const encodedUri = encodeURI(csvContent);
      const link = document.createElement("a");
      link.setAttribute("href", encodedUri);
      link.setAttribute(
        "download",
        `fanpage_history_${fileNameSuffix}_${new Date().toISOString().slice(0, 10)}.csv`
      );
      document.body.appendChild(link);
      link.click();
      link.remove();
      toast.success(
        `Đã xuất thành công ${filteredHistory.length} bản ghi lịch sử dạng Excel!`,
        "XUẤT FILE THÀNH CÔNG"
      );
    } catch (e: any) {
      toast.error(
        e?.message || "Có lỗi xảy ra khi xuất file Excel.",
        "LỖI XUẤT DỮ LIỆU"
      );
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <div className="w-full space-y-6 select-none animate-fadeIn">
      {/* 1. Header & Export Actions */}
      <HistoryHeader
        onExportJson={handleExportJson}
        onExportExcel={handleExportExcel}
        isExporting={isExporting}
        filteredCount={filteredHistory.length}
        totalCount={history.length}
      />

      {/* 2. Real Metrics Stat Cards */}
      <HistoryStatCards stats={stats} />

      {/* 3. Filter Bar & Real History Data Table */}
      <HistoryTable
        history={history}
        filteredHistory={filteredHistory}
        loading={loading}
        onRefresh={() => fetchHistory(true)}
        isRefreshing={isRefreshing}
        searchTerm={searchTerm}
        onSearchChange={setSearchTerm}
        statusFilter={statusFilter}
        onStatusChange={setStatusFilter}
        dateFilter={dateFilter}
        onDateChange={setDateFilter}
        categoryFilter={categoryFilter}
        onCategoryChange={setCategoryFilter}
        uniqueCategories={uniqueCategories}
        onResetFilters={handleResetFilters}
        onResetAndRefresh={handleResetAndRefresh}
      />
    </div>
  );
}
