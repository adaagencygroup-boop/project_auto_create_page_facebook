"use client";

import React from "react";
import Pagination from "@/components/common/Pagination";

interface NotificationPaginationProps {
  currentPage: number;
  totalPages: number;
  currentCount: number;
  totalCount: number;
  onPageChange: (page: number) => void;
}

export default function NotificationPagination({
  currentPage,
  totalPages,
  currentCount,
  totalCount,
  onPageChange,
}: NotificationPaginationProps) {
  return (
    <div className="w-full flex flex-row justify-between items-center px-[4px] pt-[4px] select-none">
      {/* Left: Summary Text */}
      <span className="font-inter font-medium text-[12px] leading-[16px] tracking-[0.24px] text-[#8B90A0]">
        Hiển thị {currentCount} trên {totalCount} thông báo
      </span>

      {/* Right: Common Pagination Controls */}
      <Pagination
        currentPage={currentPage}
        totalPages={totalPages}
        onPageChange={onPageChange}
      />
    </div>
  );
}
