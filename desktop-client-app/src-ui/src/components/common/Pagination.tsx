"use client";

import React from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

export interface PaginationProps {
  currentPage: number;
  totalPages: number;
  onPageChange: (page: number) => void;
  className?: string;
  siblingCount?: number;
}

export default function Pagination({
  currentPage,
  totalPages,
  onPageChange,
  className = "",
  siblingCount = 1,
}: PaginationProps) {
  if (totalPages <= 0) return null;

  // Generate page list with ellipsis
  const getPageItems = (): (number | string)[] => {
    if (totalPages <= 7) {
      return Array.from({ length: totalPages }, (_, i) => i + 1);
    }

    const leftSiblingIndex = Math.max(currentPage - siblingCount, 1);
    const rightSiblingIndex = Math.min(currentPage + siblingCount, totalPages);

    const shouldShowLeftDots = leftSiblingIndex > 2;
    const shouldShowRightDots = rightSiblingIndex < totalPages - 2;

    // Case 1: No left dots, but right dots to be shown (e.g. 1 2 3 ... 8)
    if (!shouldShowLeftDots && shouldShowRightDots) {
      const leftRangeLength = Math.max(3, rightSiblingIndex);
      const leftRange = Array.from({ length: leftRangeLength }, (_, i) => i + 1);
      return [...leftRange, "...", totalPages];
    }

    // Case 2: No right dots, but left dots to be shown (e.g. 1 ... 6 7 8)
    if (shouldShowLeftDots && !shouldShowRightDots) {
      const rightRangeLength = Math.max(3, totalPages - leftSiblingIndex + 1);
      const rightRange = Array.from(
        { length: rightRangeLength },
        (_, i) => totalPages - rightRangeLength + i + 1
      );
      return [1, "...", ...rightRange];
    }

    // Case 3: Both left and right dots to be shown (e.g. 1 ... 4 5 6 ... 10)
    if (shouldShowLeftDots && shouldShowRightDots) {
      const middleRange = Array.from(
        { length: rightSiblingIndex - leftSiblingIndex + 1 },
        (_, i) => leftSiblingIndex + i
      );
      return [1, "...", ...middleRange, "...", totalPages];
    }

    return Array.from({ length: totalPages }, (_, i) => i + 1);
  };

  const pageItems = getPageItems();

  return (
    <div className={`flex flex-row items-center gap-[6px] select-none ${className}`}>
      {/* Previous Button */}
      <button
        type="button"
        disabled={currentPage <= 1}
        onClick={() => onPageChange(currentPage - 1)}
        className="w-[32px] h-[32px] rounded-[8px] bg-[#242A36] hover:bg-[#2F3541] text-[#DDE2F3] disabled:opacity-30 disabled:hover:bg-[#242A36] disabled:cursor-not-allowed flex items-center justify-center transition-colors cursor-pointer shrink-0"
        title="Trang trước"
      >
        <ChevronLeft className="w-[14px] h-[14px]" />
      </button>

      {/* Page Buttons / Ellipsis */}
      {pageItems.map((item, idx) => {
        if (item === "...") {
          return (
            <span
              key={`ellipsis-${idx}`}
              className="w-[32px] h-[32px] flex items-center justify-center text-[#8B90A0] font-inter font-semibold text-[13px]"
            >
              ...
            </span>
          );
        }

        const pageNum = Number(item);
        const isActive = pageNum === currentPage;

        return (
          <button
            key={`page-${pageNum}`}
            type="button"
            onClick={() => onPageChange(pageNum)}
            className={`w-[32px] h-[32px] rounded-[8px] flex items-center justify-center font-inter font-semibold text-[13px] transition-all cursor-pointer ${
              isActive
                ? "bg-[#002E69] border border-[#7BD0FF] text-[#DDE2F3] shadow-[0px_1px_2px_rgba(0,0,0,0.05)]"
                : "bg-[#242A36] hover:bg-[#2F3541] text-[#DDE2F3] hover:text-white"
            }`}
          >
            {pageNum}
          </button>
        );
      })}

      {/* Next Button */}
      <button
        type="button"
        disabled={currentPage >= totalPages}
        onClick={() => onPageChange(currentPage + 1)}
        className="w-[32px] h-[32px] rounded-[8px] bg-[#242A36] hover:bg-[#2F3541] text-[#DDE2F3] disabled:opacity-30 disabled:hover:bg-[#242A36] disabled:cursor-not-allowed flex items-center justify-center transition-colors cursor-pointer shrink-0"
        title="Trang kế tiếp"
      >
        <ChevronRight className="w-[14px] h-[14px]" />
      </button>
    </div>
  );
}
