"use client";

import React from "react";
import { Search, RotateCw, X } from "lucide-react";
import CustomSelect from "@/components/common/CustomSelect";

interface HistoryFilterBarProps {
  searchTerm: string;
  onSearchChange: (term: string) => void;
  statusFilter: string;
  onStatusChange: (status: string) => void;
  dateFilter: string;
  onDateChange: (date: string) => void;
  categoryFilter: string;
  onCategoryChange: (category: string) => void;
  uniqueCategories: string[];
  onResetAndRefresh: () => void;
  isRefreshing?: boolean;
  loading?: boolean;
  onResetFilters: () => void;
}

export default function HistoryFilterBar({
  searchTerm,
  onSearchChange,
  statusFilter,
  onStatusChange,
  dateFilter,
  onDateChange,
  categoryFilter,
  onCategoryChange,
  uniqueCategories,
  onResetAndRefresh,
  isRefreshing = false,
  loading = false,
  onResetFilters,
}: HistoryFilterBarProps) {
  return (
    <div className="w-full flex flex-col gap-[10px] p-[12px] rounded-[16px] bg-[#161C27] border border-[#C1C6D6]/10 shadow-[0px_1px_2px_rgba(0,0,0,0.05)] select-none">
      {/* Top Filter Controls Row */}
      <div className="flex flex-col sm:flex-row flex-wrap xl:flex-nowrap items-stretch sm:items-center gap-[12px] w-full">
        {/* Search Input */}
        <div className="relative flex-1 min-w-[220px] w-full sm:w-auto">
          <Search className="absolute left-[14px] top-1/2 -translate-y-1/2 w-[16px] h-[16px] text-[#8B90A0]" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Tìm theo tên Page, UID, liên kết..."
            className="w-full h-[44px] pl-[40px] pr-[14px] rounded-[12px] bg-[#1A202B] border border-[#C1C6D6]/15 text-[#DDE2F3] placeholder-[#8B90A0] text-[13px] font-inter focus:outline-none focus:border-[#4B8EFF] transition-colors"
          />
        </div>

        {/* Status Filter Dropdown */}
        <div className="w-full sm:w-[175px] xl:w-[185px] shrink-0">
          <CustomSelect
            value={statusFilter}
            onChange={onStatusChange}
            options={[
              { value: "ALL", label: "Tất cả trạng thái" },
              { value: "SUCCESS", label: "Thành công (SUCCESS)" },
              { value: "PARTIAL", label: "Bán phần (PARTIAL)" },
              { value: "FAILED", label: "Thất bại / Lỗi (FAILED)" },
            ]}
            className="w-full"
          />
        </div>

        {/* Date Filter Dropdown */}
        <div className="w-full sm:w-[155px] xl:w-[165px] shrink-0">
          <CustomSelect
            value={dateFilter}
            onChange={onDateChange}
            options={[
              { value: "ALL", label: "Tất cả thời gian" },
              { value: "TODAY", label: "Hôm nay" },
              { value: "7_DAYS", label: "7 ngày gần nhất" },
              { value: "30_DAYS", label: "30 ngày qua" },
            ]}
            className="w-full"
          />
        </div>

        {/* Category Filter Dropdown */}
        <div className="w-full sm:w-[155px] xl:w-[165px] shrink-0">
          <CustomSelect
            value={categoryFilter}
            onChange={onCategoryChange}
            options={[
              { value: "ALL", label: "Mọi ngành hàng" },
              ...uniqueCategories.map((cat) => ({ value: cat, label: cat })),
            ]}
            className="w-full"
          />
        </div>

        {/* Refresh & Reset Filters Button */}
        <button
          type="button"
          onClick={onResetAndRefresh}
          className="w-full sm:w-[44px] h-[44px] rounded-[12px] bg-[#1A202B] hover:bg-[#242A36] text-[#8B90A0] hover:text-[#DDE2F3] flex items-center justify-center transition-all shrink-0 cursor-pointer border border-[#C1C6D6]/10 active:scale-95"
          title="Xóa bộ lọc & Làm mới bảng lịch sử"
        >
          <RotateCw className={`w-[16px] h-[16px] ${isRefreshing || loading ? "animate-spin text-[#7BD0FF]" : ""}`} />
        </button>
      </div>

      {/* Active Quick Filters Row */}
      <div className="flex flex-row items-center gap-[8px] pt-[2px] flex-wrap text-[11px] font-inter">
        <span className="font-semibold text-[#8B90A0]">Bộ lọc nhanh:</span>

        {dateFilter !== "ALL" && (
          <span
            onClick={() => onDateChange("ALL")}
            className="flex items-center gap-1 px-[8px] py-[2px] rounded-full bg-[#242A36] text-[#DDE2F3] font-semibold cursor-pointer hover:bg-[#2E3646]"
          >
            {dateFilter === "7_DAYS"
              ? "7 ngày qua"
              : dateFilter === "TODAY"
              ? "Hôm nay"
              : "30 ngày qua"}
            <X className="w-3 h-3 text-[#8B90A0]" />
          </span>
        )}

        {statusFilter !== "ALL" && (
          <span
            onClick={() => onStatusChange("ALL")}
            className="flex items-center gap-1 px-[8px] py-[2px] rounded-full bg-[#242A36] text-[#DDE2F3] font-semibold cursor-pointer hover:bg-[#2E3646]"
          >
            {statusFilter === "SUCCESS"
              ? "Thành công (SUCCESS)"
              : statusFilter === "PARTIAL"
              ? "Bán phần (PARTIAL)"
              : "Thất bại (FAILED)"}
            <X className="w-3 h-3 text-[#8B90A0]" />
          </span>
        )}

        {categoryFilter !== "ALL" && (
          <span
            onClick={() => onCategoryChange("ALL")}
            className="flex items-center gap-1 px-[8px] py-[2px] rounded-full bg-[#242A36] text-[#DDE2F3] font-semibold cursor-pointer hover:bg-[#2E3646]"
          >
            {categoryFilter}
            <X className="w-3 h-3 text-[#8B90A0]" />
          </span>
        )}

        <button
          type="button"
          onClick={onResetFilters}
          className="text-[#7BD0FF] hover:underline font-semibold ml-1 cursor-pointer"
        >
          · Xóa lọc
        </button>
      </div>
    </div>
  );
}
