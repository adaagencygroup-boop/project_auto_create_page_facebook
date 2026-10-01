"use client";

import React from "react";
import { UserX } from "lucide-react";

export function RejectedStatusHeader() {
  return (
    <div className="w-full flex flex-col items-center text-center">
      {/* Circular Rejected Badge */}
      <div className="w-18 h-18 sm:w-20 sm:h-20 rounded-full bg-[#1F2636] border-2 border-[#3C475D] flex items-center justify-center shadow-[0_0_25px_rgba(0,0,0,0.5)] relative flex-shrink-0">
        <div className="absolute inset-0 rounded-full border border-dashed border-[#506385]/40 animate-[spin_16s_linear_infinite]" />
        <UserX className="w-8 h-8 sm:w-9 sm:h-9 text-[#FF6578]" />
      </div>

      {/* Status Badge Pill (Red Rejected Theme) */}
      <div className="mt-4 sm:mt-5 inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-[#2A0E13] border border-[#5A1C25] text-xs font-bold tracking-wider text-[#FF6578] shadow-inner">
        <span className="w-2 h-2 rounded-full bg-[#FF4D61] animate-pulse" />
        <span className="font-grotesk tracking-wider uppercase text-[11px] sm:text-xs">
          TRẠNG THÁI: BỊ TỪ CHỐI
        </span>
      </div>

      {/* Header Title & Description */}
      <h1 className="font-grotesk font-bold text-2xl sm:text-3xl lg:text-[34px] text-white tracking-tight mt-3 sm:mt-4">
        Tài khoản của bạn đã bị từ chối
      </h1>

      <p className="text-slate-200 text-xs sm:text-[13px] leading-relaxed max-w-2xl mt-2.5 sm:mt-3 font-normal px-2 font-vietnam">
        Yêu cầu đăng ký tài khoản của bạn đã bị Quản trị viên từ chối phê duyệt. Vui lòng liên hệ trực tiếp với bộ phận chăm sóc khách hàng qua Zalo hoặc Telegram bên dưới để được kiểm tra thông tin và hỗ trợ kích hoạt lại.
      </p>
    </div>
  );
}
