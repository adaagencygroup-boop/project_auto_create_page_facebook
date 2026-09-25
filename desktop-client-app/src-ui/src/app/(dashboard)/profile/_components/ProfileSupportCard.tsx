"use client";

import React from "react";
import { Send, Phone, ExternalLink } from "lucide-react";

export interface ProfileSupportCardProps {
  telegram?: string;
  hotline?: string;
  zalo?: string;
}

export function ProfileSupportCard({
  telegram = "https://t.me/PageForge_Support",
  hotline = "0987 654 321 (24/7)",
}: ProfileSupportCardProps) {
  const telegramHandle = telegram.includes("t.me/")
    ? `@${telegram.split("t.me/")[1]}`
    : "@PageForge_Support";
  const telegramUrl = telegram.startsWith("http") ? telegram : `https://t.me/${telegram.replace("@", "")}`;
  const phoneTel = hotline.replace(/[^0-9]/g, "") || "0987654321";

  return (
    <div
      className="rounded-[16px] p-6 shadow-xl border border-transparent hover:border-[#2E3748] transition-all duration-300"
      style={{ background: "#161C27" }}
    >
      <div>
        <h2
          className="text-[18px] font-semibold text-[#DDE2F3] leading-[26px]"
          style={{ fontFamily: "'Be Vietnam Pro', sans-serif" }}
        >
          Hỗ trợ kỹ thuật
        </h2>
        <p
          className="text-[12px] font-normal text-[#C1C6D6] mt-1 leading-[18px]"
          style={{ fontFamily: "'Be Vietnam Pro', sans-serif" }}
        >
          Cần tăng luồng render, đổi thiết bị đột xuất hoặc khiếu nại tài khoản, hãy kết nối trực
          tiếp với đội ngũ hỗ trợ:
        </p>
      </div>

      <div className="space-y-3 mt-4">
        {/* Telegram Card */}
        <a
          href={telegramUrl}
          target="_blank"
          rel="noreferrer"
          className="p-4 rounded-[12px] flex items-center justify-between border border-transparent hover:border-[#1877F2]/40 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0px_8px_20px_-4px_rgba(0,0,0,0.3)] group cursor-pointer"
          style={{ background: "rgba(36, 42, 54, 0.6)" }}
        >
          <div className="flex items-center gap-3">
            <div
              className="p-2 rounded-[8px] flex items-center justify-center transition-transform duration-200 group-hover:scale-110"
              style={{ background: "#242A36" }}
            >
              <Send className="w-4 h-4 text-[#7BD0FF]" />
            </div>
            <div>
              <h3
                className="text-[13px] font-semibold text-[#DDE2F3] group-hover:text-white transition-colors"
                style={{ fontFamily: "'Inter', sans-serif" }}
              >
                Telegram CSKH
              </h3>
              <span
                className="text-[12px] text-[#C1C6D6]"
                style={{ fontFamily: "'Inter', sans-serif" }}
              >
                {telegramHandle}
              </span>
            </div>
          </div>
          <ExternalLink className="w-4 h-4 text-[#C1C6D6] group-hover:text-white group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-all" />
        </a>

        {/* Hotline Card */}
        <a
          href={`tel:${phoneTel}`}
          className="p-4 rounded-[12px] flex items-center justify-between border border-transparent hover:border-[#4EDEA3]/40 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0px_8px_20px_-4px_rgba(0,0,0,0.3)] group cursor-pointer"
          style={{ background: "rgba(36, 42, 54, 0.6)" }}
        >
          <div className="flex items-center gap-3">
            <div
              className="p-2 rounded-[8px] flex items-center justify-center transition-transform duration-200 group-hover:scale-110"
              style={{ background: "#242A36" }}
            >
              <Phone className="w-4 h-4 text-[#4EDEA3]" />
            </div>
            <div>
              <h3
                className="text-[13px] font-semibold text-[#DDE2F3] group-hover:text-white transition-colors"
                style={{ fontFamily: "'Inter', sans-serif" }}
              >
                Hotline Kỹ thuật
              </h3>
              <span
                className="text-[12px] text-[#C1C6D6]"
                style={{ fontFamily: "'Inter', sans-serif" }}
              >
                {hotline}
              </span>
            </div>
          </div>
          <ExternalLink className="w-4 h-4 text-[#C1C6D6] group-hover:text-white group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-all" />
        </a>
      </div>
    </div>
  );
}
