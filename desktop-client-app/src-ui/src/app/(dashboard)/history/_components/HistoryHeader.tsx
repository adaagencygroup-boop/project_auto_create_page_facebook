"use client";

import React from "react";
import { FileCode2, FileSpreadsheet } from "lucide-react";

interface HistoryHeaderProps {
  onExportJson: () => void;
  onExportExcel: () => void;
  isExporting?: boolean;
  filteredCount?: number;
  totalCount?: number;
}

export default function HistoryHeader({
  onExportJson,
  onExportExcel,
  isExporting = false,
  filteredCount,
  totalCount,
}: HistoryHeaderProps) {
  const isFiltered =
    filteredCount !== undefined && totalCount !== undefined && filteredCount < totalCount;
  return (
    <div className="w-full flex flex-col md:flex-row md:items-center justify-between gap-4 select-none">
      {/* Title & Subtitle */}
      <div>
        <h1 className="text-[28px] font-bold text-[#DDE2F3] tracking-[-0.9px] leading-[40px] font-vietnam">
          Lịch sử tạo Fanpage
        </h1>
        <p className="text-[14px] font-normal text-[#C1C6D6] mt-1 leading-[22px] font-vietnam">
          Danh sách và trạng thái chi tiết các Fanpage Facebook đã được khởi tạo tự động
        </p>
      </div>

      {/* Action Buttons */}
      <div className="flex flex-row items-center gap-[8px] shrink-0">
        {/* Backup JSON Button */}
        <button
          type="button"
          onClick={onExportJson}
          disabled={isExporting}
          className="flex flex-row items-center px-[14px] h-[38px] gap-[8px] rounded-[12px] bg-[#242A36] border border-[#242A36] hover:bg-[#2F3541] text-[#DDE2F3] hover:text-white transition-all shadow-[0px_1px_2px_rgba(0,0,0,0.05)] cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed group"
          title={
            isFiltered
              ? `Sao lưu ${filteredCount} dòng lịch sử theo bộ lọc dạng JSON`
              : "Sao lưu toàn bộ dữ liệu lịch sử dạng JSON"
          }
        >
          <FileCode2 className="w-[15px] h-[15px] text-[#DDE2F3] group-hover:scale-105 transition-transform" />
          <span className="font-inter font-semibold text-[13px] leading-[18px] tracking-[0.13px] text-center">
            Sao lưu JSON {isFiltered ? `(${filteredCount})` : ""}
          </span>
        </button>

        {/* Export Excel Button */}
        <button
          type="button"
          onClick={onExportExcel}
          disabled={isExporting}
          className="flex flex-row items-center px-[16px] h-[38px] gap-[8px] rounded-[12px] bg-[#002E69] border border-[#7BD0FF]/25 hover:bg-[#003B85] hover:border-[#7BD0FF]/40 text-[#ADC6FF] hover:text-white transition-all shadow-[0px_4px_6px_-1px_rgba(0,0,0,0.1),0px_2px_4px_-2px_rgba(0,0,0,0.1)] cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed group"
          title={
            isFiltered
              ? `Xuất ${filteredCount} dòng lịch sử theo bộ lọc dạng Excel (.csv)`
              : "Xuất bảng tính Excel (.xlsx / .csv)"
          }
        >
          <FileSpreadsheet className="w-[15px] h-[15px] text-[#ADC6FF] group-hover:scale-105 transition-transform" />
          <span className="font-inter font-semibold text-[13px] leading-[18px] tracking-[0.13px] text-center">
            Xuất Excel {isFiltered ? `(${filteredCount})` : "(.xlsx)"}
          </span>
        </button>
      </div>
    </div>
  );
}
