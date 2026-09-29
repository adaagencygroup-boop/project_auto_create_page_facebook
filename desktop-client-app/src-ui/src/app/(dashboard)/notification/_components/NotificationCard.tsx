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

interface NotificationCardProps {
  notification: NotificationItem;
  onToggleRead: (id: number) => void;
}

function formatNotificationTime(dateStr: string): string {
  try {
    const date = new Date(dateStr);
    if (isNaN(date.getTime())) return dateStr;

    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffMins = Math.floor(diffMs / (1000 * 60));
    const diffHours = Math.floor(diffMs / (1000 * 60 * 60));

    if (diffMins < 1) return "Vừa xong";
    if (diffMins < 60) return `${diffMins} phút trước`;
    if (diffHours < 24 && date.getDate() === now.getDate()) {
      return `${diffHours} giờ trước`;
    }

    // Check if yesterday
    const yesterday = new Date(now);
    yesterday.setDate(now.getDate() - 1);
    if (date.toDateString() === yesterday.toDateString()) {
      const hours = String(date.getHours()).padStart(2, "0");
      const mins = String(date.getMinutes()).padStart(2, "0");
      return `Hôm qua, ${hours}:${mins}`;
    }

    // Standard date format DD/MM/YYYY
    const d = String(date.getDate()).padStart(2, "0");
    const m = String(date.getMonth() + 1).padStart(2, "0");
    const y = date.getFullYear();
    return `${d}/${m}/${y}`;
  } catch {
    return dateStr;
  }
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
  const timeFormatted = formatNotificationTime(created_at);

  return (
    <article
      onClick={() => onToggleRead(id)}
      className={`w-full min-h-[54px] px-[16px] py-[8px] rounded-[12px] flex flex-row items-center justify-between gap-4 transition-all duration-200 cursor-pointer select-none group ${
        is_read
          ? "bg-[#1A202B]/60 opacity-85 hover:opacity-100 hover:bg-[#1A202B]/90 border border-[#414754]/20"
          : "bg-[#1A202B] hover:bg-[#202735] border border-[#414754]/30 shadow-[0px_2px_8px_rgba(0,0,0,0.15)]"
      }`}
    >
      {/* Left: Icon + Content */}
      <div className="flex flex-row items-center gap-[10px] min-w-0 flex-1">
        {iconBox}

        <div className="flex flex-col justify-center min-w-0 flex-1">
          {/* Title Row + Tag */}
          <div className="flex flex-row items-center gap-[6px] flex-wrap">
            <h3
              className={`font-inter text-[13px] leading-[18px] tracking-[0.13px] truncate max-w-full ${
                is_read
                  ? "font-medium text-[#DDE2F3]"
                  : "font-semibold text-[#DDE2F3] group-hover:text-white"
              }`}
            >
              {defaultTitle}
            </h3>

            {defaultTag && (
              <span className="font-inter font-medium text-[12px] leading-[16px] tracking-[0.24px] px-[6px] py-[0px] rounded-[4px] bg-[#2F3541] text-[#8B90A0] shrink-0">
                {defaultTag}
              </span>
            )}
          </div>

          {/* Description */}
          <p className="font-vietnam font-normal text-[12px] leading-[18px] text-[#C1C6D6] truncate">
            {message}
          </p>
        </div>
      </div>

      {/* Right: Timestamp + Unread Glowing Dot */}
      <div className="flex flex-row items-center gap-[8px] shrink-0">
        <span className="font-inter font-medium text-[12px] leading-[16px] tracking-[0.24px] text-[#8B90A0] whitespace-nowrap">
          {timeFormatted}
        </span>

        {/* Glowing Unread Indicator Dot */}
        {!is_read ? (
          <span
            className="w-[8px] h-[8px] rounded-full bg-[#ADC6FF] shadow-[0px_0px_8px_rgba(75,142,255,0.8)] shrink-0 animate-pulse"
            title="Chưa đọc"
          />
        ) : (
          <span className="w-[8px] h-[8px] shrink-0" />
        )}
      </div>
    </article>
  );
}
