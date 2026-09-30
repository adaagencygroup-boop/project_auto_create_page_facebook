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
    <div className="w-full rounded-[16px] p-[24px] relative overflow-hidden flex flex-col justify-between transition-all duration-300 hover:shadow-[0px_20px_30px_-5px_rgba(0,0,0,0.3)] bg-welcome-banner">
      {/* Overlay+Blur Decorative Circles */}
      <div className="absolute -right-[64px] -top-[64px] w-[320px] h-[320px] rounded-full pointer-events-none bg-[#ADC6FF]/10 blur-[32px]" />
      <div className="absolute right-[128px] -bottom-[79.69px] w-[288px] h-[288px] rounded-full pointer-events-none bg-[#00A6E0]/10 blur-[20px]" />

      {/* Container */}
      <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-[24px] relative z-10 w-full">
        {/* Left Text Container */}
        <div className="flex flex-col max-w-[560px] pt-[2.75px] gap-[7.2px]">
          {/* Paragraph */}
          <div className="flex flex-row items-baseline gap-[4px] pt-[0.8px]">
            <h2 className="text-[36px] font-bold text-[#DDE2F3] tracking-[-0.9px] leading-[44px] font-vietnam">
              Xin chào, {username}
            </h2>
          </div>

          {/* Description Container */}
          <div>
            <p className="text-justify text-[14px] font-normal text-[#C1C6D6] leading-[24px] font-vietnam">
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
            className="flex flex-row items-center justify-center px-[20px] py-[10px] gap-[8px] rounded-[12px] cursor-pointer transition-all duration-200 hover:scale-[1.03] active:scale-[0.98] hover:shadow-[0px_10px_28px_rgba(24,119,242,0.55)] group btn-blue-gradient"
          >
            <PlusCircle className="w-[15px] h-[15px] text-white shrink-0 group-hover:rotate-90 transition-transform duration-300" />
            <span className="text-[13px] font-semibold text-white tracking-[0.13px] leading-[18px] font-inter">
              Khởi tạo Fanpage mới
            </span>
          </button>

          {/* Button - Tài liệu hướng dẫn */}
          <button
            type="button"
            onClick={onGuideClick}
            className="flex flex-row items-center justify-center px-[18px] py-[10px] gap-[8px] rounded-[12px] cursor-pointer transition-all duration-200 hover:scale-[1.02] active:scale-[0.98] hover:bg-white/15 hover:text-white border border-white/5 hover:border-white/15 bg-[#2F3541]/60"
          >
            <BookOpen className="w-[16px] h-[13px] text-[#C1C6D6] group-hover:text-white shrink-0 transition-colors" />
            <span className="text-[13px] font-semibold text-[#DDE2F3] tracking-[0.13px] leading-[18px] text-center font-inter">
              Tài liệu hướng dẫn
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
