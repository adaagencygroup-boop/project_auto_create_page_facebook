"use client";

import React from "react";
import { Zap, ShieldCheck } from "lucide-react";

export function RegisterHeroBanner() {
  return (
    <section className="w-full lg:w-[46%] xl:w-[48%] border-b lg:border-b-0 lg:border-r border-[#2A3449]/70 flex flex-col justify-between p-6 sm:p-8 lg:p-10 xl:p-12 relative overflow-hidden flex-shrink-0">
      {/* Ambient Background Glows */}
      <div className="absolute -top-12 -left-12 w-64 h-64 bg-sky-500/10 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute bottom-10 left-10 w-72 h-72 bg-blue-600/10 rounded-full blur-3xl pointer-events-none" />

      {/* Main Branding Content */}
      <div className="flex flex-col justify-center flex-1 z-10 my-auto">
        {/* Tagline Pill */}
        <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-sky-500/10 border border-sky-400/20 w-fit mb-3 sm:mb-4">
          <span className="w-1.5 h-1.5 rounded-full bg-[#1B8DFD]"></span>
          <span className="text-[#7DD3FC] text-[11px] font-semibold tracking-wider uppercase">
            TỰ ĐỘNG HÓA CHUYÊN NGHIỆP
          </span>
        </div>

        {/* Bold Headline */}
        <h1 className="font-['Space_Grotesk',sans-serif] font-extrabold text-2xl sm:text-3xl lg:text-4xl xl:text-[38px] leading-tight xl:leading-[44px] text-white tracking-tight mb-3">
          Tự động hóa tạo <br />
          <span className="text-[#1B8DFD]">Fanpage Facebook</span>
        </h1>

        {/* Description */}
        <p className="text-[#CBD5E1] text-xs sm:text-sm leading-relaxed max-w-md font-normal mb-5 sm:mb-6">
          Nhanh chóng – An toàn – Hiệu quả. Tối ưu hóa quy trình quản trị,
          tiết kiệm hàng giờ vận hành thủ công mỗi ngày.
        </p>

        {/* Interactive Action Buttons */}
        <div className="flex flex-wrap items-center gap-3 mb-6 lg:mb-7">
          <button
            type="button"
            className="h-9 px-5 rounded-full bg-[#1B8DFD] text-slate-950 font-semibold text-xs flex items-center gap-1.5 shadow-[0_4px_20px_-2px_rgba(14,165,233,0.55),0_0_10px_rgba(56,189,248,0.4)] hover:brightness-110 active:scale-95 transition-all cursor-pointer"
          >
            <span>Khám phá ngay</span>
          </button>

          <button
            type="button"
            className="h-9 px-5 rounded-full bg-[#14233E]/90 border border-[#3C4864] text-slate-200 font-medium text-xs hover:bg-[#192C4E]/90 active:scale-95 transition-all cursor-pointer"
          >
            Tài liệu hướng dẫn
          </button>
        </div>

        {/* Key Features Highlights (2 pill tiles) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-w-lg mb-6 lg:mb-0">
          {/* Feature 1 */}
          <div className="flex items-center gap-3 p-3 rounded-2xl bg-[#14233E]/80 border border-[#2B354B]">
            <div className="w-9 h-9 rounded-xl bg-sky-500/10 border border-sky-500/20 flex items-center justify-center flex-shrink-0">
              <Zap className="w-4 h-4 text-[#1B8DFD] fill-[#1B8DFD]" />
            </div>
            <div className="flex flex-col">
              <span className="text-white font-semibold text-xs leading-4">
                Tiết kiệm thời gian
              </span>
              <span className="text-slate-400 text-[11px] leading-4">
                Tối ưu hiệu suất
              </span>
            </div>
          </div>

          {/* Feature 2 */}
          <div className="flex items-center gap-3 p-3 rounded-2xl bg-[#14233E]/80 border border-[#2B354B]">
            <div className="w-9 h-9 rounded-xl bg-sky-500/10 border border-sky-500/20 flex items-center justify-center flex-shrink-0">
              <ShieldCheck className="w-4 h-4 text-[#1B8DFD]" />
            </div>
            <div className="flex flex-col">
              <span className="text-white font-semibold text-xs leading-4">
                Bảo mật & Riêng tư
              </span>
              <span className="text-slate-400 text-[11px] leading-4">
                An toàn dữ liệu
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Software Version Info Footer */}
      <div className="pt-4 border-t border-[#293246]/60 flex items-center justify-between text-slate-400 text-[11px] z-10 mt-4 lg:mt-0">
        <div className="flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-emerald-400"></span>
          <span>Hệ thống đang trực tuyến</span>
        </div>
        <div className="font-mono text-slate-400 text-[11px]">
          Phiên bản 3.1.0
        </div>
      </div>
    </section>
  );
}
