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
    <div className="flex flex-row justify-between items-center pb-[4px] gap-4 w-full">
      {/* Left: Title, Badge, Subtitle */}
      <div className="flex flex-col items-start gap-[2px]">
        {/* Title + Unread Badge Row */}
        <div className="flex flex-row items-center gap-[8px]">
          <h1 className="font-vietnam font-bold text-[22px] leading-[30px] tracking-[-0.55px] text-[#DDE2F3]">
            Thông báo
          </h1>

          {unreadCount > 0 && (
            <div className="flex flex-row items-center px-[8px] py-[2px] gap-[6px] rounded-full bg-[#ADC6FF]/15">
              <span className="w-[6px] h-[6px] rounded-full bg-[#ADC6FF]" />
              <span className="font-inter font-semibold text-[12px] leading-[16px] tracking-[0.24px] text-[#ADC6FF]">
                {unreadCount} chưa đọc
              </span>
            </div>
          )}
        </div>

        {/* Subtitle */}
        <p className="font-vietnam font-normal text-[12px] leading-[18px] text-[#C1C6D6]">
          Cập nhật tiến trình chiến dịch, trạng thái tài khoản và thông báo hệ thống.
        </p>
      </div>

      {/* Right: Action Buttons */}
      <div className="flex flex-row items-center gap-[4px] shrink-0">
        {/* Mark All Read Button */}
        <button
          type="button"
          onClick={onMarkAllRead}
          className="flex flex-row items-center px-[12px] py-[6px] gap-[6px] h-[30px] rounded-[12px] bg-[#242A36] hover:bg-[#2B3547] transition-all shadow-[0px_1px_2px_rgba(0,0,0,0.05)] cursor-pointer text-[#DDE2F3] hover:text-white group"
          title="Đánh dấu tất cả là đã đọc"
        >
          <CheckCheck className="w-[16.5px] h-[16.5px] text-[#7BD0FF] group-hover:brightness-110 shrink-0" />
          <span className="font-inter font-medium text-[13px] leading-[18px] tracking-[0.13px] whitespace-nowrap">
            Đánh dấu đã đọc
          </span>
        </button>

        {/* Refresh Button */}
        <button
          type="button"
          onClick={onRefresh}
          className="w-[32px] h-[32px] flex items-center justify-center rounded-[12px] bg-[#242A36] hover:bg-[#2B3547] text-[#8B90A0] hover:text-[#DDE2F3] transition-all shadow-[0px_1px_2px_rgba(0,0,0,0.05)] cursor-pointer"
          title="Làm mới danh sách"
        >
          <RotateCw className={`w-[14px] h-[14px] ${isRefreshing ? "animate-spin text-[#7BD0FF]" : ""}`} />
        </button>
      </div>
    </div>
  );
}
