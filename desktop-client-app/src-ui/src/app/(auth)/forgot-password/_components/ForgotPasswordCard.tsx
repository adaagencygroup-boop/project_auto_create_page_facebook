"use client";

import React from "react";
import { MessageSquare, Send, X } from "lucide-react";
import { SupportChannelItem } from "./SupportChannelItem";

export interface ForgotPasswordCardProps {
  onClose?: () => void;
  showCloseButton?: boolean;
}

export function ForgotPasswordCard({
  onClose,
  showCloseButton = false,
}: ForgotPasswordCardProps) {
  return (
    <div className="relative w-full max-w-[480px] rounded-2xl bg-[#141A26] border border-[#263248] shadow-[0_20px_60px_rgba(0,0,0,0.8),0_0_25px_rgba(0,0,0,0.5)] p-5 sm:p-6 overflow-hidden flex flex-col gap-4 font-['Plus_Jakarta_Sans',sans-serif]">
      {/* Optional Close Button for Modal */}
      {showCloseButton && onClose && (
        <button
          type="button"
          onClick={onClose}
          title="Đóng popup"
          className="absolute top-4 right-4 text-slate-400 hover:text-white transition-colors p-1.5 rounded-xl hover:bg-white/10 cursor-pointer z-10"
        >
          <X className="w-4 h-4" />
        </button>
      )}

      {/* Header Bar / Title (Exact Match) */}
      <div className="text-center pt-1 px-4">
        <h3 className="font-['Plus_Jakarta_Sans',sans-serif] font-bold text-sm sm:text-[15px] text-white tracking-wide">
          Vui lòng liên hệ với admin để lấy lại mật khẩu!
        </h3>
      </div>

      {/* Support Channels List */}
      <div className="flex flex-col gap-3">
        {/* Zalo CSKH Card */}
        <SupportChannelItem
          href="https://zalo.me"
          icon={
            <MessageSquare className="w-5 h-5 text-[#8EB2DF] group-hover:text-[#60A5FA] transition-colors" />
          }
          title="Hỗ trợ Zalo CSKH"
          description="Quét mã QR / Nhắn tin Zalo trực tiếp"
        />

        {/* Telegram Support Card */}
        <SupportChannelItem
          href="https://t.me"
          icon={
            <Send className="w-5 h-5 text-[#38BDF8] group-hover:text-[#67E8F9] transition-colors" />
          }
          title="Kỹ thuật viên Telegram"
          description="Nhắn tin @admin_support (24/7)"
        />
      </div>

      {/* Footer Note (Exact Match) */}
      <div className="pt-0.5 px-1">
        <span className="text-[#7E8D9F] text-xs font-normal">
          Thời gian duyệt: 8:00 - 23:00
        </span>
      </div>
    </div>
  );
}
