"use client";

import React from "react";
import { Star, CheckCircle2, AlertCircle, ShieldCheck } from "lucide-react";
import { HistoryStats } from "@/types/history";

interface HistoryStatCardsProps {
  stats: HistoryStats;
}

export default function HistoryStatCards({ stats }: HistoryStatCardsProps) {
  const { total, success, failed, creators_count } = stats;

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 w-full select-none">
      {/* 1. Tổng Fanpage */}
      <div className="w-full h-[104px] p-[16px] rounded-[12px] bg-[#161C27]/80 border border-white/5 shadow-[0px_1px_2px_rgba(0,0,0,0.05)] backdrop-blur-[6px] flex flex-row justify-between items-center">
        <div className="flex flex-col justify-center">
          <span className="font-inter font-semibold text-[11px] leading-[16px] tracking-[0.55px] uppercase text-[#C1C6D6]">
            TỔNG FANPAGE
          </span>
          <span className="font-vietnam font-bold text-[28px] leading-[36px] tracking-[-0.42px] text-[#DDE2F3] mt-1">
            {total.toLocaleString("en-US")}
          </span>
        </div>
        <div className="w-[48px] h-[48px] rounded-[12px] bg-[#ADC6FF]/10 flex items-center justify-center shrink-0">
          <Star className="w-[20px] h-[20px] text-[#ADC6FF] fill-[#ADC6FF]/20" />
        </div>
      </div>

      {/* 2. Tạo thành công */}
      <div className="w-full h-[104px] p-[16px] rounded-[12px] bg-[#161C27]/80 border border-white/5 shadow-[0px_1px_2px_rgba(0,0,0,0.05)] backdrop-blur-[6px] flex flex-row justify-between items-center">
        <div className="flex flex-col justify-center">
          <span className="font-inter font-semibold text-[11px] leading-[16px] tracking-[0.55px] uppercase text-[#C1C6D6]">
            TẠO THÀNH CÔNG
          </span>
          <span className="font-vietnam font-bold text-[28px] leading-[36px] tracking-[-0.42px] text-[#4EDEA3] mt-1">
            {success.toLocaleString("en-US")}
          </span>
        </div>
        <div className="w-[48px] h-[48px] rounded-[12px] bg-[#4EDEA3]/10 flex items-center justify-center shrink-0">
          <CheckCircle2 className="w-[22px] h-[22px] text-[#4EDEA3]" />
        </div>
      </div>

      {/* 3. Thất bại / Lỗi */}
      <div className="w-full h-[104px] p-[16px] rounded-[12px] bg-[#161C27]/80 border border-white/5 shadow-[0px_1px_2px_rgba(0,0,0,0.05)] backdrop-blur-[6px] flex flex-row justify-between items-center">
        <div className="flex flex-col justify-center">
          <span className="font-inter font-semibold text-[11px] leading-[16px] tracking-[0.55px] uppercase text-[#C1C6D6]">
            THẤT BẠI / LỖI
          </span>
          <div className="flex items-baseline gap-2 mt-1">
            <span className="font-vietnam font-bold text-[28px] leading-[36px] tracking-[-0.42px] text-[#FFB4AB]">
              {failed.toLocaleString("en-US")}
            </span>
            {stats.partial && stats.partial > 0 ? (
              <span className="font-inter font-medium text-[11px] text-[#F59E0B]">
                ({stats.partial} bán phần)
              </span>
            ) : null}
          </div>
        </div>
        <div className="w-[48px] h-[48px] rounded-[12px] bg-[#FFB4AB]/10 flex items-center justify-center shrink-0">
          <AlertCircle className="w-[22px] h-[22px] text-[#FFB4AB]" />
        </div>
      </div>

      {/* 4. Tài khoản phụ trách */}
      <div className="w-full h-[104px] p-[16px] rounded-[12px] bg-[#161C27]/80 border border-white/5 shadow-[0px_1px_2px_rgba(0,0,0,0.05)] backdrop-blur-[6px] flex flex-row justify-between items-center">
        <div className="flex flex-col justify-center">
          <span className="font-inter font-semibold text-[11px] leading-[16px] tracking-[0.55px] uppercase text-[#C1C6D6]">
            TÀI KHOẢN PHỤ TRÁCH
          </span>
          <span className="font-vietnam font-bold text-[28px] leading-[36px] tracking-[-0.42px] text-[#7BD0FF] mt-1">
            {creators_count} UID
          </span>
        </div>
        <div className="w-[48px] h-[48px] rounded-[12px] bg-[#7BD0FF]/10 flex items-center justify-center shrink-0">
          <ShieldCheck className="w-[22px] h-[22px] text-[#7BD0FF]" />
        </div>
      </div>
    </div>
  );
}
