"use client";

import React from "react";
import { Hourglass } from "lucide-react";

export function PendingStatusHeader() {
  return (
    <div className="w-full flex flex-col items-center text-center">
      {/* Circular Hourglass Badge */}
      <div className="w-18 h-18 sm:w-20 sm:h-20 rounded-full bg-[#1F2636] border-2 border-[#3C475D] flex items-center justify-center shadow-[0_0_25px_rgba(0,0,0,0.5)] relative flex-shrink-0">
        <div className="absolute inset-0 rounded-full border border-dashed border-[#506385]/40 animate-[spin_16s_linear_infinite]" />
        <Hourglass className="w-8 h-8 sm:w-9 sm:h-9 text-[#A5F3FC]" />
      </div>

      {/* Status Badge Pill */}
      <div className="mt-4 sm:mt-5 inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-[#162133] border border-[#233A5E] text-xs font-bold tracking-wider text-[#67E8F9] shadow-inner">
        <span className="w-2 h-2 rounded-full bg-[#00E5FF] animate-pulse" />
        <span className="font-['Space_Grotesk',sans-serif] tracking-wider uppercase text-[11px] sm:text-xs">
          TRẠNG THÁI: CHỜ PHÊ DUYỆT
        </span>
      </div>

      {/* Header Title & Description */}
      <h1 className="font-['Space_Grotesk',sans-serif] font-bold text-2xl sm:text-3xl lg:text-[34px] text-white tracking-tight mt-3 sm:mt-4">
        Tài khoản đang chờ duyệt
      </h1>

      <p className="text-slate-200 text-xs sm:text-[13px] leading-relaxed max-w-2xl mt-2.5 sm:mt-3 font-normal px-2">
        Tài khoản của bạn đã được đăng ký thành công trên thiết bị này và đang chờ Quản trị viên kích hoạt giấy phép. Quý khách vui lòng quét mã QR hoặc bấm nút liên hệ hỗ trợ trực tiếp bên dưới để kích hoạt nhanh chóng.
      </p>
    </div>
  );
}
