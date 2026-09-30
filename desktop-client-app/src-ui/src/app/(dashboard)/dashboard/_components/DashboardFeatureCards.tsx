"use client";

import React from "react";
import {
  Users,
  Wand2,
  History,
  ShieldCheck,
  CheckCircle2,
  TrendingUp,
  ArrowRight,
} from "lucide-react";

export interface DashboardFeatureCardsProps {
  accountCount: number;
  historyCount: number;
  onNavigateAccounts: () => void;
  onNavigateCreator: () => void;
  onNavigateHistory: () => void;
}

export function DashboardFeatureCards({
  accountCount,
  historyCount,
  onNavigateAccounts,
  onNavigateCreator,
  onNavigateHistory,
}: DashboardFeatureCardsProps) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-[16px] w-full">
      {/* Card 1: Facebook Accounts */}
      <div className="w-full min-h-[350px] p-[24px] rounded-[16px] flex flex-col justify-between border border-transparent hover:border-[#2E3748] transition-all duration-300 hover:-translate-y-1 hover:shadow-[0px_12px_24px_-8px_rgba(0,0,0,0.4)] bg-[#161C27] shadow-[0px_4px_6px_-1px_rgba(0,0,0,0.1)]">
        {/* Top content container */}
        <div className="flex flex-col gap-[16px] w-full">
          {/* Icon box (48px x 48px) */}
          <div className="flex flex-row justify-between items-center w-full h-[48px]">
            <div className="w-[48px] h-[48px] rounded-[12px] flex items-center justify-center transition-transform duration-300 hover:scale-110 bg-[#2F3541] shadow-inner">
              <Users className="w-[22px] h-[16px] text-[#ADC6FF]" />
            </div>
          </div>

          {/* Heading & description container */}
          <div className="flex flex-col gap-[4px] w-full">
            <h3 className="text-[18px] font-semibold text-[#DDE2F3] leading-[26px] font-vietnam">
              Facebook Accounts
            </h3>
            <p className="text-[12px] font-normal text-[#C1C6D6] leading-[18px] font-vietnam">
              Quản lý các profile, checkpoint và tài khoản Facebook đã lưu trên máy an toàn.
            </p>
          </div>

          {/* Stat row container */}
          <div className="flex flex-row justify-between items-center w-full pt-[8px]">
            <div className="flex flex-col pt-[5.5px] gap-[4.5px]">
              <span className="text-[12px] font-medium text-[#C1C6D6] tracking-[0.24px] leading-[16px] font-inter">
                Tài nguyên hiện có
              </span>
              <div className="flex items-baseline gap-1.5">
                <span className="text-[22px] font-bold text-[#DDE2F3] tracking-[-0.22px] leading-[30px] font-vietnam">
                  {accountCount}
                </span>
                <span className="text-[14px] font-normal text-[#C1C6D6] tracking-[-0.22px] leading-[22px] font-vietnam">
                  Tài khoản
                </span>
              </div>
            </div>

            <div className="w-[40px] h-[40px] rounded-full flex items-center justify-center transition-transform hover:scale-110 bg-[#4EDEA3]/10">
              <ShieldCheck className="w-[18px] h-[18px] text-[#4EDEA3]" />
            </div>
          </div>
        </div>

        {/* Button Link */}
        <button
          type="button"
          onClick={onNavigateAccounts}
          className="group flex flex-row justify-between items-center w-full h-[38px] px-[16px] py-[10px] rounded-[12px] cursor-pointer hover:bg-[#2B3445] transition-all duration-200 hover:scale-[1.01] active:scale-[0.98] mt-4 border border-transparent hover:border-white/10 bg-[#242A36]"
        >
          <span className="text-[13px] font-semibold text-[#DDE2F3] tracking-[0.13px] leading-[18px] group-hover:text-white transition-colors font-inter">
            Quản lý tài khoản
          </span>
          <ArrowRight className="w-[12px] h-[12px] text-[#DDE2F3] group-hover:text-white group-hover:translate-x-1 transition-transform" />
        </button>
      </div>

      {/* Card 2: Page Creator */}
      <div className="w-full min-h-[350px] p-[24px] rounded-[16px] flex flex-col justify-between border border-transparent hover:border-[#2E3748] transition-all duration-300 hover:-translate-y-1 hover:shadow-[0px_12px_24px_-8px_rgba(0,0,0,0.4)] bg-[#161C27] shadow-[0px_4px_6px_-1px_rgba(0,0,0,0.1)]">
        {/* Top content container */}
        <div className="flex flex-col gap-[16px] w-full">
          {/* Icon box (48px x 48px) */}
          <div className="flex flex-row justify-between items-center w-full h-[48px]">
            <div className="w-[48px] h-[48px] rounded-[12px] flex items-center justify-center transition-transform duration-300 hover:scale-110 bg-[#2F3541] shadow-inner">
              <Wand2 className="w-[21px] h-[21px] text-[#7BD0FF]" />
            </div>
          </div>

          {/* Heading & description container */}
          <div className="flex flex-col gap-[4px] w-full">
            <h3 className="text-[18px] font-semibold text-[#DDE2F3] leading-[26px] font-vietnam">
              Page Creator
            </h3>
            <p className="text-[12px] font-normal text-[#C1C6D6] leading-[18px] font-vietnam">
              Tạo Fanpage tự động từ dữ liệu tệp CSV, cấu hình avatar, cover và bio tự động.
            </p>
          </div>

          {/* Stat row container */}
          <div className="flex flex-row justify-between items-center w-full pt-[8px]">
            <div className="flex flex-col pt-[5.5px] gap-[4.5px]">
              <span className="text-[12px] font-medium text-[#C1C6D6] tracking-[0.24px] leading-[16px] font-inter">
                Trạng thái công cụ
              </span>
              <div className="flex flex-row items-center gap-[6px]">
                <span className="text-[22px] font-bold text-[#4EDEA3] tracking-[-0.22px] leading-[30px] font-vietnam">
                  Sẵn sàng
                </span>
                <CheckCircle2 className="w-[16.67px] h-[16.67px] text-[#4EDEA3] shrink-0" />
              </div>
            </div>

            {/* <div className="flex flex-col items-start px-[8px] py-[4px] rounded-[6px] bg-[#1A202B]">
              <span className="text-[12px] font-medium text-[#C1C6D6] tracking-[0.24px] leading-[16px] font-inter">
                Queue: 0
              </span>
            </div> */}
          </div>
        </div>

        {/* Button Link */}
        <button
          type="button"
          onClick={onNavigateCreator}
          className="group flex flex-row justify-between items-center w-full h-[38px] px-[16px] py-[10px] rounded-[12px] cursor-pointer hover:bg-[#2B3445] transition-all duration-200 hover:scale-[1.01] active:scale-[0.98] mt-4 border border-transparent hover:border-white/10 bg-[#242A36]"
        >
          <span className="text-[13px] font-semibold text-[#DDE2F3] tracking-[0.13px] leading-[18px] group-hover:text-white transition-colors font-inter">
            Bắt đầu tạo ngay
          </span>
          <ArrowRight className="w-[12px] h-[12px] text-[#DDE2F3] group-hover:text-white group-hover:translate-x-1 transition-transform" />
        </button>
      </div>

      {/* Card 3: History */}
      <div className="w-full min-h-[350px] p-[24px] rounded-[16px] flex flex-col justify-between border border-transparent hover:border-[#2E3748] transition-all duration-300 hover:-translate-y-1 hover:shadow-[0px_12px_24px_-8px_rgba(0,0,0,0.4)] bg-[#161C27] shadow-[0px_4px_6px_-1px_rgba(0,0,0,0.1)]">
        {/* Top content container */}
        <div className="flex flex-col gap-[16px] w-full">
          {/* Icon box & Logs tag */}
          <div className="flex flex-row justify-between items-center w-full h-[48px]">
            <div className="w-[48px] h-[48px] rounded-[12px] flex items-center justify-center transition-transform duration-300 hover:scale-110 bg-[#2F3541] shadow-inner">
              <History className="w-[18px] h-[18px] text-[#D8E2FF]" />
            </div>

            <div className="flex flex-col items-start px-[10px] py-[4px] rounded-full bg-[#242A36]">
              <span className="text-[12px] font-medium text-[#C1C6D6] tracking-[0.24px] leading-[16px] font-inter">
                Logs
              </span>
            </div>
          </div>

          {/* Heading & description container */}
          <div className="flex flex-col gap-[4px] w-full">
            <h3 className="text-[18px] font-semibold text-[#DDE2F3] leading-[26px] font-vietnam">
              History
            </h3>
            <p className="text-[12px] font-normal text-[#C1C6D6] leading-[18px] font-vietnam">
              Xem nhật ký chi tiết, link Fanpage thành công, mã backup UID và báo cáo lỗi.
            </p>
          </div>

          {/* Stat row container */}
          <div className="flex flex-row justify-between items-center w-full pt-[8px]">
            <div className="flex flex-col pt-[5.5px] gap-[4.5px]">
              <span className="text-[12px] font-medium text-[#C1C6D6] tracking-[0.24px] leading-[16px] font-inter">
                Tổng số đã xuất bản
              </span>
              <div className="flex items-baseline gap-1.5">
                <span className="text-[22px] font-bold text-[#DDE2F3] tracking-[-0.22px] leading-[30px] font-vietnam">
                  {historyCount}
                </span>
                <span className="text-[14px] font-normal text-[#4EDEA3] tracking-[-0.22px] leading-[22px] font-vietnam">
                  Page thành công
                </span>
              </div>
            </div>

            <div className="w-[40px] h-[40px] rounded-full flex items-center justify-center transition-transform hover:scale-110 bg-[#1A202B]">
              <TrendingUp className="w-[18.33px] h-[14.17px] text-[#7BD0FF]" />
            </div>
          </div>
        </div>

        {/* Button Link */}
        <button
          type="button"
          onClick={onNavigateHistory}
          className="group flex flex-row justify-between items-center w-full h-[38px] px-[16px] py-[10px] rounded-[12px] cursor-pointer hover:bg-[#2B3445] transition-all duration-200 hover:scale-[1.01] active:scale-[0.98] mt-4 border border-transparent hover:border-white/10 bg-[#242A36]"
        >
          <span className="text-[13px] font-semibold text-[#DDE2F3] tracking-[0.13px] leading-[18px] group-hover:text-white transition-colors font-inter">
            Xem lịch sử chi tiết
          </span>
          <ArrowRight className="w-[12px] h-[12px] text-[#DDE2F3] group-hover:text-white group-hover:translate-x-1 transition-transform" />
        </button>
      </div>
    </div>
  );
}
