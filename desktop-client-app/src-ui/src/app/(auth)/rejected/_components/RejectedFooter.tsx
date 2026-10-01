"use client";

import React from "react";
import Link from "next/link";
import { ArrowLeft, RefreshCw } from "lucide-react";

export interface RejectedFooterProps {
  refreshing: boolean;
  onRefresh: () => void;
}

export function RejectedFooter({ refreshing, onRefresh }: RejectedFooterProps) {
  return (
    <footer className="h-14 sm:h-16 bg-[#161D2B] px-4 sm:px-8 border-t border-[#29354A] flex flex-col sm:flex-row items-center justify-between gap-3 flex-shrink-0 z-20 sticky bottom-0 w-full shadow-lg">
      {/* System Status Indicator */}
      <div className="flex items-center gap-2.5 text-xs text-[#7E8C9F]">
        <span className="w-2.5 h-2.5 rounded-full bg-[#FF4D61] shadow-[0_0_10px_rgba(255,77,97,0.8)] flex-shrink-0" />
        <span className="text-[#E2C4C8] font-medium text-xs">
          Hệ thống phát hiện tài khoản đã bị từ chối phê duyệt bởi quản trị viên
        </span>
      </div>

      {/* Action Buttons */}
      <div className="flex items-center gap-3">
        {/* Back to Login Pill Button */}
        <Link
          href="/login"
          className="group/footer-btn h-10 px-5 rounded-full bg-[#121824] hover:bg-[#1A2232] text-white border border-[#2B3850] hover:border-[#384A68] text-xs font-semibold tracking-wide transition-all flex items-center gap-2 active:scale-[0.98] shadow-sm cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5 text-slate-200 group-hover/footer-btn:-translate-x-1 transition-transform duration-200" />
          <span>Quay lại đăng nhập</span>
        </Link>

        {/* Refresh Status Pill Button with Vibrant Cyan/Blue Gradient */}
        <button
          type="button"
          onClick={onRefresh}
          disabled={refreshing}
          className="group/footer-btn h-10 px-5 rounded-full bg-gradient-to-r from-[#2F80ED] to-[#00D2FF] hover:brightness-110 active:scale-[0.98] text-slate-950 font-bold text-xs tracking-wide transition-all shadow-[0_0_22px_rgba(0,210,255,0.45)] flex items-center gap-2 disabled:opacity-60 cursor-pointer"
        >
          <RefreshCw
            className={`w-3.5 h-3.5 text-slate-950 transition-transform duration-500 ease-in-out group-hover/footer-btn:rotate-180 ${
              refreshing ? "animate-spin" : ""
            }`}
          />
          <span>Làm mới trạng thái</span>
        </button>
      </div>
    </footer>
  );
}
