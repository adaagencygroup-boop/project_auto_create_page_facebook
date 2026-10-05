"use client";

import React from "react";
import {
  ShieldCheck,
  Radio,
  Smartphone,
  AlertTriangle,
  Bell,
  CheckCircle2,
} from "lucide-react";
import { NotificationItem } from "@/types/notification";
import { formatNotificationRelativeTime } from "@/lib/date-utils";

interface NotificationCardProps {
  notification: NotificationItem;
  onToggleRead: (id: number) => void;
}

export default function NotificationCard({
  notification,
  onToggleRead,
}: NotificationCardProps) {
  const { id, type, title, tag, message, is_read, created_at } = notification;

  // Derive tag & icon configuration from type
  const getDisplayConfig = () => {
    switch (type) {
      case "LICENSE_EXTENDED":
      case "LICENSE_SUCCESS":
      case "license":
        return {
          iconBox: (
            <div className="w-[36px] h-[36px] rounded-[8px] flex items-center justify-center shrink-0 bg-[#00A6E0]/30 shadow-[0px_1px_2px_rgba(0,0,0,0.05)]">
              <ShieldCheck className="w-[18px] h-[18px] text-[#7BD0FF]" />
            </div>
          ),
          defaultTag: tag || undefined,
          defaultTitle: title || "Gia hạn bản quyền thành công",
        };
      case "PROXY_WARNING":
      case "NETWORK_LATENCY":
      case "network":
        return {
          iconBox: (
            <div className="w-[36px] h-[36px] rounded-[8px] flex items-center justify-center shrink-0 bg-[#2F3541]">
              <Radio className="w-[16px] h-[16px] text-[#7BD0FF]" />
            </div>
          ),
          defaultTag: tag || "Mạng",
          defaultTitle: title || "Cảnh báo phản hồi mạng / Proxy",
        };
      case "SYSTEM_UPDATE":
      case "system":
        return {
          iconBox: (
            <div className="w-[36px] h-[36px] rounded-[8px] flex items-center justify-center shrink-0 bg-[#2F3541]">
              <Smartphone className="w-[16px] h-[16px] text-[#ADC6FF]" />
            </div>
          ),
          defaultTag: tag || "Hệ thống",
          defaultTitle: title || "Bản cập nhật phần mềm",
        };
      case "CAMPAIGN_COMPLETED":
      case "ACCOUNT_ALERT":
      case "account":
        return {
          iconBox: (
            <div className="w-[36px] h-[36px] rounded-[8px] flex items-center justify-center shrink-0 bg-[#2F3541]">
              <CheckCircle2 className="w-[16px] h-[16px] text-[#4EDEA3]" />
            </div>
          ),
          defaultTag: tag || "Tự động",
          defaultTitle: title || "Chiến dịch hoàn tất",
        };
      case "RESET_HWID_REQUEST":
        return {
          iconBox: (
            <div className="w-[36px] h-[36px] rounded-[8px] flex items-center justify-center shrink-0 bg-[#2F3541]">
              <AlertTriangle className="w-[16px] h-[16px] text-[#F59E0B]" />
            </div>
          ),
          defaultTag: tag || "HWID",
          defaultTitle: title || "Yêu cầu đặt lại HWID",
        };
      default:
        return {
          iconBox: (
            <div className="w-[36px] h-[36px] rounded-[8px] flex items-center justify-center shrink-0 bg-[#2F3541]">
              <Bell className="w-[16px] h-[16px] text-[#ADC6FF]" />
            </div>
          ),
          defaultTag: tag || undefined,
          defaultTitle: title || "Thông báo hệ thống",
        };
    }
  };

  const { iconBox, defaultTag, defaultTitle } = getDisplayConfig();
  const timeFormatted = formatNotificationRelativeTime(created_at);

  return (
    <article
      onClick={() => onToggleRead(id)}
      className={`w-full min-h-[54px] px-3.5 sm:px-4 py-2.5 sm:py-2 rounded-[12px] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 sm:gap-4 transition-all duration-200 cursor-pointer select-none group ${
        is_read
          ? "bg-[#1A202B]/60 opacity-85 hover:opacity-100 hover:bg-[#1A202B]/90 border border-[#414754]/20"
          : "bg-[#1A202B] hover:bg-[#202735] border border-[#414754]/30 shadow-[0px_2px_8px_rgba(0,0,0,0.15)]"
      }`}
    >
      {/* Left: Icon + Content */}
      <div className="flex flex-row items-start sm:items-center gap-2.5 sm:gap-[10px] min-w-0 flex-1 w-full">
        {iconBox}

        <div className="flex flex-col justify-center min-w-0 flex-1">
          {/* Title Row + Tag */}
          <div className="flex flex-row items-center gap-1.5 flex-wrap">
            <h3
              className={`font-inter text-xs sm:text-[13px] leading-[18px] tracking-[0.13px] truncate max-w-full ${
                is_read
                  ? "font-medium text-[#DDE2F3]"
                  : "font-semibold text-[#DDE2F3] group-hover:text-white"
              }`}
            >
              {defaultTitle}
            </h3>

            {defaultTag && (
              <span className="font-inter font-medium text-[11px] sm:text-[12px] leading-[16px] tracking-[0.24px] px-1.5 py-0 rounded-[4px] bg-[#2F3541] text-[#8B90A0] shrink-0">
                {defaultTag}
              </span>
            )}
          </div>

          {/* Description */}
          <p className="font-vietnam font-normal text-[11px] sm:text-[12px] leading-relaxed sm:leading-[18px] text-[#C1C6D6] break-words sm:truncate mt-0.5">
            {message}
          </p>
        </div>
      </div>

      {/* Right: Timestamp + Unread Glowing Dot */}
      <div className="flex flex-row items-center justify-between sm:justify-end gap-2 shrink-0 w-full sm:w-auto pl-11 sm:pl-0">
        <span className="font-inter font-medium text-[11px] sm:text-[12px] leading-[16px] tracking-[0.24px] text-[#8B90A0] whitespace-nowrap">
          {timeFormatted}
        </span>

        {/* Glowing Unread Indicator Dot */}
        {!is_read ? (
          <span
            className="w-[7px] h-[7px] sm:w-[8px] sm:h-[8px] rounded-full bg-[#ADC6FF] shadow-[0px_0px_8px_rgba(75,142,255,0.8)] shrink-0 animate-pulse"
            title="Chưa đọc"
          />
        ) : (
          <span className="w-[7px] h-[7px] sm:w-[8px] sm:h-[8px] shrink-0" />
        )}
      </div>
    </article>
  );
}
