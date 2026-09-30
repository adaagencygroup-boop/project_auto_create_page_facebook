"use client";

import React from "react";

interface NotificationTabsProps {
  activeTab: "all" | "unread";
  onChangeTab: (tab: "all" | "unread") => void;
  totalCount: number;
  unreadCount: number;
}

export default function NotificationTabs({
  activeTab,
  onChangeTab,
  totalCount,
  unreadCount,
}: NotificationTabsProps) {
  return (
    <div className="w-full flex flex-row items-center gap-[6px] pb-[4px] border-b border-[#2F3541]/40 overflow-x-auto select-none">
      {/* Tab: Tất cả */}
      <button
        type="button"
        onClick={() => onChangeTab("all")}
        className={`flex flex-row items-center px-[16px] py-[6px] gap-[8px] h-[34px] rounded-full transition-all cursor-pointer ${
          activeTab === "all"
            ? "bg-[#ADC6FF] text-[#002E69] shadow-[0px_1px_2px_rgba(0,0,0,0.05)]"
            : "bg-[#1A202B] text-[#C1C6D6] hover:text-white hover:bg-[#222A38]"
        }`}
      >
        <span className="font-inter font-semibold text-[13px] leading-[18px] tracking-[0.13px]">
          Tất cả
        </span>
        <span
          className={`font-inter font-semibold text-[12px] leading-[16px] tracking-[0.24px] px-[6px] rounded-full flex items-center justify-center ${
            activeTab === "all"
              ? "bg-[#002E69]/20 text-[#002E69]"
              : "bg-[#ADC6FF]/20 text-[#ADC6FF]"
          }`}
        >
          {totalCount}
        </span>
      </button>

      {/* Tab: Chưa đọc */}
      <button
        type="button"
        onClick={() => onChangeTab("unread")}
        className={`flex flex-row items-center px-[16px] py-[6px] gap-[8px] h-[34px] rounded-full transition-all cursor-pointer ${
          activeTab === "unread"
            ? "bg-[#ADC6FF] text-[#002E69] shadow-[0px_1px_2px_rgba(0,0,0,0.05)]"
            : "bg-[#1A202B] text-[#C1C6D6] hover:text-white hover:bg-[#222A38]"
        }`}
      >
        <span
          className={`w-[6px] h-[6px] rounded-full shrink-0 ${
            activeTab === "unread" ? "bg-[#002E69]" : "bg-[#ADC6FF]"
          }`}
        />
        <span className="font-inter font-semibold text-[13px] leading-[18px] tracking-[0.13px]">
          Chưa đọc
        </span>
        <span
          className={`font-inter font-semibold text-[12px] leading-[16px] tracking-[0.24px] px-[6px] rounded-full flex items-center justify-center ${
            activeTab === "unread"
              ? "bg-[#002E69]/20 text-[#002E69]"
              : "bg-[#ADC6FF]/20 text-[#ADC6FF]"
          }`}
        >
          {unreadCount}
        </span>
      </button>
    </div>
  );
}
