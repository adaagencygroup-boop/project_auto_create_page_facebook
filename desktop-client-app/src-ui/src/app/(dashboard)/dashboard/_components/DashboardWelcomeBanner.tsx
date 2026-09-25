"use client";

import React from "react";
import { PlusCircle, BookOpen } from "lucide-react";

export interface DashboardWelcomeBannerProps {
  username: string;
  onNavigateCreator: () => void;
  onGuideClick?: () => void;
}

export function DashboardWelcomeBanner({
  username,
  onNavigateCreator,
  onGuideClick,
}: DashboardWelcomeBannerProps) {
  return (
    /* Background+Shadow - Top Welcome Card */
    <div
      className="w-full rounded-[16px] p-[24px] relative overflow-hidden flex flex-col justify-between transition-all duration-300 hover:shadow-[0px_20px_30px_-5px_rgba(0,0,0,0.3)]"
      style={{
        background: "linear-gradient(90deg, #161C27 0%, #1A202B 50%, #242A36 100%)",
        boxShadow:
          "0px 20px 25px -5px rgba(0, 0, 0, 0.1), 0px 8px 10px -6px rgba(0, 0, 0, 0.1)",
      }}
    >
      {/* Overlay+Blur Decorative Circles */}
      <div
        className="absolute -right-[64px] -top-[64px] w-[320px] h-[320px] rounded-full pointer-events-none"
        style={{
          background: "rgba(173, 198, 255, 0.1)",
          filter: "blur(32px)",
        }}
      />
      <div
        className="absolute right-[128px] -bottom-[79.69px] w-[288px] h-[288px] rounded-full pointer-events-none"
        style={{
          background: "rgba(0, 166, 224, 0.1)",
          filter: "blur(20px)",
        }}
      />

      {/* Container */}
      <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-[24px] relative z-10 w-full">
        {/* Left Text Container */}
        <div className="flex flex-col max-w-[560px] pt-[2.75px] gap-[7.2px]">
          {/* Paragraph */}
          <div className="flex flex-row items-baseline gap-[4px] pt-[0.8px]">
            <h2
              className="text-[36px] font-bold text-[#DDE2F3] tracking-[-0.9px] leading-[44px]"
              style={{ fontFamily: "'Be Vietnam Pro', sans-serif" }}
            >
              Xin chào, {username}
            </h2>
          </div>

          {/* Description Container */}
          <div>
            <p
              className="text-[15px] font-normal text-[#C1C6D6] leading-[24px]"
              style={{ fontFamily: "'Be Vietnam Pro', sans-serif" }}
            >
              Chào mừng bạn quay trở lại! Động cơ vận hành đã ở trạng thái tối ưu. Hãy bắt đầu kích
              hoạt và tạo những Fanpage chuẩn hóa đầu tiên trong phiên làm việc hôm nay.
            </p>
          </div>
        </div>

        {/* Right Buttons Container */}
        <div className="flex flex-col sm:flex-row lg:flex-col justify-center items-stretch sm:items-center lg:items-end gap-[8px] shrink-0">
          {/* Link - Khởi tạo Fanpage mới */}
          <button
            type="button"
            onClick={onNavigateCreator}
            className="flex flex-row items-center justify-center px-[24px] py-[14px] gap-[8px] rounded-full cursor-pointer transition-all duration-200 hover:scale-[1.03] active:scale-[0.98] hover:shadow-[0px_10px_28px_rgba(24,119,242,0.55)] group"
            style={{
              background: "linear-gradient(90deg, #1877F2 0%, #0084FF 100%)",
              boxShadow: "0px 8px 24px -4px rgba(24, 119, 242, 0.45)",
            }}
          >
            <PlusCircle className="w-[15px] h-[15px] text-white shrink-0 group-hover:rotate-90 transition-transform duration-300" />
            <span
              className="text-[13px] font-semibold text-white tracking-[0.13px] leading-[18px]"
              style={{ fontFamily: "'Inter', sans-serif" }}
            >
              Khởi tạo Fanpage mới
            </span>
          </button>

          {/* Button - Tài liệu hướng dẫn (Đã bỏ popup theo yêu cầu) */}
          <button
            type="button"
            onClick={onGuideClick}
            className="flex flex-row items-center justify-center px-[20px] py-[12px] gap-[8px] rounded-full cursor-pointer transition-all duration-200 hover:scale-[1.02] active:scale-[0.98] hover:bg-white/15 hover:text-white border border-white/5 hover:border-white/15"
            style={{
              background: "rgba(47, 53, 65, 0.6)",
            }}
          >
            <BookOpen className="w-[16.5px] h-[12px] text-[#C1C6D6] group-hover:text-white shrink-0 transition-colors" />
            <span
              className="text-[13px] font-medium text-[#DDE2F3] tracking-[0.13px] leading-[18px] text-center"
              style={{ fontFamily: "'Inter', sans-serif" }}
            >
              Tài liệu hướng dẫn
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
