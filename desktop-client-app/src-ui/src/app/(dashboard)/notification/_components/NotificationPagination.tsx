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
    <div className="w-full flex flex-col sm:flex-row justify-between items-center gap-3 px-1 pt-2 select-none">
      {/* Left: Summary Text */}
      <span className="font-inter font-medium text-xs leading-[16px] tracking-[0.24px] text-[#8B90A0] text-center sm:text-left">
        Hiển thị {currentCount} trên {totalCount} thông báo
      </span>

      {/* Right: Common Pagination Controls */}
      <div className="flex items-center justify-center overflow-x-auto max-w-full">
        <Pagination
          currentPage={currentPage}
          totalPages={totalPages}
          onPageChange={onPageChange}
        />
      </div>
    </div>
  );
}
