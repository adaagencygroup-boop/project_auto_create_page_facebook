"use client";

import React from "react";
import { CheckCheck, RotateCw } from "lucide-react";

interface NotificationHeaderProps {
  unreadCount: number;
  onMarkAllRead: () => void;
  onRefresh: () => void;
  isRefreshing?: boolean;
}

export default function NotificationHeader({
  unreadCount,
  onMarkAllRead,
  onRefresh,
  isRefreshing = false,
}: NotificationHeaderProps) {
  return (
    <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center pb-1 gap-3.5 sm:gap-4 w-full">
      {/* Left: Title, Badge, Subtitle */}
      <div className="min-w-0">
        {/* Title + Unread Badge Row */}
        <div className="flex flex-wrap items-center gap-2 sm:gap-2.5">
          <h1 className="text-2xl sm:text-[28px] font-bold text-[#DDE2F3] tracking-[-0.9px] leading-tight sm:leading-[40px] font-vietnam">
            Thông báo
          </h1>

          {unreadCount > 0 && (
            <div className="flex flex-row items-center px-[8px] py-[2px] gap-[6px] rounded-full bg-[#ADC6FF]/15">
              <span className="w-[6px] h-[6px] rounded-full bg-[#ADC6FF]" />
              <span className="font-inter font-semibold text-[11px] sm:text-[12px] leading-[16px] tracking-[0.24px] text-[#ADC6FF]">
                {unreadCount} chưa đọc
              </span>
            </div>
          )}
        </div>

        {/* Subtitle */}
        <p className="text-xs sm:text-[14px] font-normal text-[#C1C6D6] mt-1 leading-relaxed sm:leading-[22px] font-vietnam">
          Cập nhật tiến trình chiến dịch, trạng thái tài khoản và thông báo hệ thống.
        </p>
      </div>

      {/* Right: Action Buttons */}
      <div className="flex flex-wrap items-center gap-2 sm:gap-1.5 shrink-0 w-full sm:w-auto">
        {/* Mark All Read Button */}
        <button
          type="button"
          onClick={onMarkAllRead}
          className="flex-1 sm:flex-initial flex flex-row items-center justify-center px-3 sm:px-[14px] py-[8px] gap-[8px] h-[36px] rounded-[12px] bg-[#242A36] hover:bg-[#2B3547] transition-all shadow-[0px_1px_2px_rgba(0,0,0,0.05)] cursor-pointer text-[#DDE2F3] hover:text-white group"
          title="Đánh dấu tất cả là đã đọc"
        >
          <CheckCheck className="w-[15px] h-[15px] sm:w-[16px] sm:h-[16px] text-[#7BD0FF] group-hover:brightness-110 shrink-0" />
          <span className="font-inter font-semibold text-xs sm:text-[13px] leading-[18px] tracking-[0.13px] whitespace-nowrap">
            Đánh dấu đã đọc
          </span>
        </button>

        {/* Refresh Button */}
        <button
          type="button"
          onClick={onRefresh}
          className="w-[36px] h-[36px] flex items-center justify-center rounded-[12px] bg-[#242A36] hover:bg-[#2B3547] text-[#8B90A0] hover:text-[#DDE2F3] transition-all shadow-[0px_1px_2px_rgba(0,0,0,0.05)] cursor-pointer shrink-0"
          title="Làm mới danh sách"
        >
          <RotateCw className={`w-[14px] h-[14px] ${isRefreshing ? "animate-spin text-[#7BD0FF]" : ""}`} />
        </button>
      </div>
    </div>
  );
}
