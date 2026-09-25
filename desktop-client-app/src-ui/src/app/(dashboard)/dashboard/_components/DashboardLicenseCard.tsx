"use client";

import React, { useState, useEffect, useMemo } from "react";
import { createPortal } from "react-dom";
import {
  BadgeCheck,
  CreditCard,
  X,
  ExternalLink,
  Send,
  Phone,
  Sparkles,
  Copy,
  Check,
  ShieldCheck,
} from "lucide-react";
import { UserProfile, SupportInfo } from "@/lib/api_client";

export interface DashboardLicenseCardProps {
  username: string;
  profile?: UserProfile | null;
  supportInfo?: SupportInfo | null;
}

export function DashboardLicenseCard({
  username,
  profile,
  supportInfo,
}: DashboardLicenseCardProps) {
  const [isRenewModalOpen, setIsRenewModalOpen] = useState<boolean>(false);
  const [copiedItem, setCopiedItem] = useState<string | null>(null);
  const [mounted, setMounted] = useState<boolean>(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  // Handle ESC key to close modal
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && isRenewModalOpen) {
        setIsRenewModalOpen(false);
      }
    };
    if (isRenewModalOpen) {
      document.addEventListener("keydown", handleKeyDown);
      document.body.style.overflow = "hidden";
    }
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = "unset";
    };
  }, [isRenewModalOpen]);

  const displayId = profile?.id
    ? `#USR-${profile.id.toString().padStart(6, "0")}`
    : "#USR-882914";

  const isApproved = profile?.status === "approved" || !profile?.status;
  const statusText = isApproved
    ? "Đang hoạt động"
    : profile?.status === "pending"
    ? "Chờ phê duyệt"
    : "Đang bị khóa";

  const daysRemaining = profile?.days_remaining ?? 15;
  const totalDays = profile?.total_days ?? 60;
  const usedDays = profile?.used_days ?? Math.max(0, totalDays - daysRemaining);
  const usedPercent = profile?.used_percent ?? Math.min(100, Math.max(0, Math.round((usedDays / totalDays) * 100)));

  const displayExpiry = useMemo(() => {
    if (!profile?.expired_at) return "30/04/2025";
    try {
      const d = new Date(profile.expired_at);
      if (isNaN(d.getTime())) return profile.expired_at;
      return d.toLocaleDateString("vi-VN", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
      });
    } catch {
      return profile.expired_at;
    }
  }, [profile?.expired_at]);

  const telegramUrl = supportInfo?.telegram?.startsWith("http")
    ? supportInfo.telegram
    : `https://t.me/${(supportInfo?.telegram || "PageForge_Support").replace("@", "")}`;
  const telegramHandle = supportInfo?.telegram?.includes("t.me/")
    ? `@${supportInfo.telegram.split("t.me/")[1]}`
    : "@PageForge_Support";
  const hotline = supportInfo?.hotline || "0987 654 321 (24/7)";

  const handleCopy = (text: string, key: string) => {
    navigator.clipboard.writeText(text);
    setCopiedItem(key);
    setTimeout(() => setCopiedItem(null), 2000);
  };

  const modalContent = isRenewModalOpen ? (
    <div
      className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-fadeIn"
      onClick={(e) => {
        if (e.target === e.currentTarget) setIsRenewModalOpen(false);
      }}
    >
      <div
        className="border border-[#2E3748] rounded-[24px] p-6 sm:p-8 w-full max-w-lg shadow-[0px_25px_60px_-15px_rgba(0,0,0,0.8)] relative bg-[#161C27] overflow-hidden animate-scaleUp select-none"
        style={{
          boxShadow: "0 0 0 1px rgba(255, 255, 255, 0.05), 0 25px 60px rgba(0,0,0,0.9)",
        }}
      >
        {/* Ambient background glow inside popup */}
        <div
          className="absolute -right-20 -top-20 w-48 h-48 rounded-full pointer-events-none"
          style={{
            background: "rgba(123, 208, 255, 0.12)",
            filter: "blur(40px)",
          }}
        />
        <div
          className="absolute -left-20 -bottom-20 w-48 h-48 rounded-full pointer-events-none"
          style={{
            background: "rgba(24, 119, 242, 0.12)",
            filter: "blur(40px)",
          }}
        />

        {/* Close Button */}
        <button
          type="button"
          onClick={() => setIsRenewModalOpen(false)}
          className="absolute top-5 right-5 p-2 rounded-full text-[#8B90A0] hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Header with Icon Badge */}
        <div className="flex items-start gap-4 mb-6">
          <div
            className="w-12 h-12 rounded-[16px] flex items-center justify-center shrink-0"
            style={{
              background: "linear-gradient(135deg, rgba(75, 142, 255, 0.2) 0%, rgba(123, 208, 255, 0.1) 100%)",
              border: "1px solid rgba(123, 208, 255, 0.3)",
            }}
          >
            <CreditCard className="w-6 h-6 text-[#7BD0FF]" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3
                className="font-bold text-[20px] text-white leading-tight"
                style={{ fontFamily: "'Be Vietnam Pro', sans-serif" }}
              >
                Gia hạn gói License
              </h3>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#1877F2]/20 text-[#7BD0FF] border border-[#1877F2]/30 uppercase">
                <Sparkles className="w-3 h-3" /> PRO
              </span>
            </div>
            <p className="text-[13px] text-[#8B90A0] mt-1 leading-normal" style={{ fontFamily: "'Inter', sans-serif" }}>
              Liên hệ bộ phận CSKH để nâng cấp hoặc gia hạn thời hạn phần mềm
            </p>
          </div>
        </div>

        {/* Plan Info Card */}
        <div
          className="p-4 rounded-[16px] mb-5 border border-[#222B3D]"
          style={{ background: "rgba(26, 32, 43, 0.8)" }}
        >
          <div className="flex items-center justify-between pb-3 border-b border-[#242A36]">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[#4EDEA3]" />
              <span className="text-[13px] text-[#C1C6D6]" style={{ fontFamily: "'Inter', sans-serif" }}>
                Gói dịch vụ hiện tại:
              </span>
            </div>
            <span
              className="text-[13px] font-bold text-white"
              style={{ fontFamily: "'Be Vietnam Pro', sans-serif" }}
            >
              Enterprise PRO ({totalDays} Ngày)
            </span>
          </div>

          <div className="flex items-center justify-between pt-3 text-[13px]">
            <span className="text-[#8B90A0]" style={{ fontFamily: "'Inter', sans-serif" }}>
              Thời hạn còn lại:
            </span>
            <span
              className={`font-semibold ${daysRemaining > 0 ? "text-[#4EDEA3]" : "text-rose-400"}`}
              style={{ fontFamily: "'Be Vietnam Pro', sans-serif" }}
            >
              {daysRemaining > 0 ? `${daysRemaining} ngày` : "Đã hết hạn"}
            </span>
          </div>
        </div>

        {/* Direct Contact Channels */}
        <div className="space-y-3">
          {/* Telegram Channel */}
          <div
            className="p-4 rounded-[16px] flex items-center justify-between transition-all duration-200 border border-[#222B3D] hover:border-[#1877F2]/40"
            style={{ background: "rgba(26, 32, 43, 0.8)" }}
          >
            <div className="flex items-center gap-3.5">
              <div
                className="w-10 h-10 rounded-[12px] flex items-center justify-center shrink-0"
                style={{ background: "#242A36" }}
              >
                <Send className="w-5 h-5 text-[#7BD0FF]" />
              </div>
              <div>
                <h4
                  className="text-[13px] font-semibold text-[#DDE2F3]"
                  style={{ fontFamily: "'Inter', sans-serif" }}
                >
                  Telegram CSKH
                </h4>
                <span
                  className="text-[12px] text-[#8B90A0]"
                  style={{ fontFamily: "'Inter', sans-serif" }}
                >
                  {telegramHandle}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => handleCopy(telegramHandle, "tele")}
                className="p-2 rounded-[10px] text-[#8B90A0] hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                title="Sao chép username"
              >
                {copiedItem === "tele" ? (
                  <Check className="w-4 h-4 text-[#4EDEA3]" />
                ) : (
                  <Copy className="w-4 h-4" />
                )}
              </button>
              <a
                href={telegramUrl}
                target="_blank"
                rel="noreferrer"
                className="px-3 py-1.5 rounded-[10px] bg-[#1877F2]/20 hover:bg-[#1877F2]/30 text-[#7BD0FF] hover:text-white text-[12px] font-semibold flex items-center gap-1.5 transition-all duration-200 hover:scale-[1.03] active:scale-[0.98] cursor-pointer"
                style={{ fontFamily: "'Inter', sans-serif" }}
              >
                <span>Mở</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          </div>

          {/* Hotline Channel */}
          <div
            className="p-4 rounded-[16px] flex items-center justify-between transition-all duration-200 border border-[#222B3D] hover:border-[#4EDEA3]/40"
            style={{ background: "rgba(26, 32, 43, 0.8)" }}
          >
            <div className="flex items-center gap-3.5">
              <div
                className="w-10 h-10 rounded-[12px] flex items-center justify-center shrink-0"
                style={{ background: "#242A36" }}
              >
                <Phone className="w-5 h-5 text-[#4EDEA3]" />
              </div>
              <div>
                <h4
                  className="text-[13px] font-semibold text-[#DDE2F3]"
                  style={{ fontFamily: "'Inter', sans-serif" }}
                >
                  Hotline Kỹ thuật
                </h4>
                <span
                  className="text-[12px] text-[#8B90A0]"
                  style={{ fontFamily: "'Inter', sans-serif" }}
                >
                  {hotline}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => handleCopy(hotline, "phone")}
                className="p-2 rounded-[10px] text-[#8B90A0] hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                title="Sao chép số điện thoại"
              >
                {copiedItem === "phone" ? (
                  <Check className="w-4 h-4 text-[#4EDEA3]" />
                ) : (
                  <Copy className="w-4 h-4" />
                )}
              </button>
              <a
                href={`tel:${hotline.replace(/[^0-9]/g, "")}`}
                className="px-3 py-1.5 rounded-[10px] bg-[#4EDEA3]/20 hover:bg-[#4EDEA3]/30 text-[#4EDEA3] hover:text-white text-[12px] font-semibold flex items-center gap-1.5 transition-all duration-200 hover:scale-[1.03] active:scale-[0.98] cursor-pointer"
                style={{ fontFamily: "'Inter', sans-serif" }}
              >
                <span>Gọi</span>
                <Phone className="w-3.5 h-3.5" />
              </a>
            </div>
          </div>
        </div>
      </div>
    </div>
  ) : null;

  return (
    <>
      {/* Bottom Card: Thông tin tài khoản & Bản quyền */}
      <div
        className="w-full rounded-[16px] p-[24px] flex flex-col gap-[16px] border border-transparent hover:border-[#2E3748] transition-all duration-300 hover:shadow-[0px_12px_24px_-8px_rgba(0,0,0,0.4)]"
        style={{
          background: "#161C27",
          boxShadow:
            "0px 4px 6px -1px rgba(0, 0, 0, 0.1), 0px 2px 4px -2px rgba(0, 0, 0, 0.1)",
        }}
      >
        {/* Header Container */}
        <div className="flex flex-row justify-between items-center w-full h-[32px]">
          <div className="flex flex-row items-center gap-[8px]">
            <div
              className="w-[32px] h-[32px] rounded-[8px] flex items-center justify-center transition-transform hover:scale-110"
              style={{ background: "#242A36" }}
            >
              <BadgeCheck className="w-[15px] h-[15px] text-[#ADC6FF]" />
            </div>
            <h3
              className="text-[18px] font-semibold text-[#DDE2F3] leading-[26px]"
              style={{ fontFamily: "'Be Vietnam Pro', sans-serif" }}
            >
              Thông tin tài khoản & Bản quyền
            </h3>
          </div>

          <span
            className="text-[12px] font-medium text-[#C1C6D6] tracking-[0.24px] leading-[16px]"
            style={{ fontFamily: "'Inter', sans-serif" }}
          >
            ID: {displayId}
          </span>
        </div>

        {/* 2 Sub-blocks Container */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-[16px] w-full pt-[8px]">
          {/* Sub-block 1: TÊN NGƯỜI DÙNG */}
          <div
            className="flex flex-col items-start p-[16px] pt-[22px] gap-[4px] rounded-[12px] transition-all hover:bg-white/[0.04]"
            style={{ background: "rgba(36, 42, 54, 0.6)" }}
          >
            <span
              className="text-[11px] font-semibold text-[#C1C6D6] tracking-[0.55px] leading-[16px] uppercase"
              style={{ fontFamily: "'Inter', sans-serif" }}
            >
              TÊN NGƯỜI DÙNG
            </span>
            <div className="flex flex-row items-center gap-[8px] pt-[2px]">
              <span
                className="text-[15px] font-semibold text-[#DDE2F3] leading-[24px]"
                style={{ fontFamily: "'Be Vietnam Pro', sans-serif" }}
              >
                {username}
              </span>
              <div
                className="w-[85.72px] h-[20px] rounded-[4px]"
                style={{ background: "#1A202B" }}
              />
            </div>
          </div>

          {/* Sub-block 2: TRẠNG THÁI HỆ THỐNG */}
          <div
            className="flex flex-col items-start p-[16px] pt-[22px] pb-[36px] gap-[4px] rounded-[12px] transition-all hover:bg-white/[0.04]"
            style={{ background: "rgba(36, 42, 54, 0.6)" }}
          >
            <span
              className="text-[11px] font-semibold text-[#C1C6D6] tracking-[0.55px] leading-[16px] uppercase"
              style={{ fontFamily: "'Inter', sans-serif" }}
            >
              TRẠNG THÁI HỆ THỐNG
            </span>
            <div className="flex flex-row items-center pt-[2px]">
              <div
                className={`flex flex-row items-center px-[10px] py-[2px] gap-[6px] rounded-full ${
                  isApproved
                    ? "bg-[#00A572]/30"
                    : profile?.status === "pending"
                    ? "bg-amber-500/20"
                    : "bg-rose-500/20"
                }`}
              >
                <span
                  className={`w-[8px] h-[8px] rounded-full ${
                    isApproved
                      ? "bg-[#4EDEA3]"
                      : profile?.status === "pending"
                      ? "bg-amber-400"
                      : "bg-rose-400"
                  }`}
                  style={{
                    boxShadow: isApproved ? "0px 0px 8px #4EDEA3" : undefined,
                  }}
                />
                <span
                  className={`text-[13px] font-semibold tracking-[0.13px] leading-[18px] ${
                    isApproved
                      ? "text-[#4EDEA3]"
                      : profile?.status === "pending"
                      ? "text-amber-400"
                      : "text-rose-400"
                  }`}
                  style={{ fontFamily: "'Inter', sans-serif" }}
                >
                  {statusText}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* License Block Container */}
        <div
          className="flex flex-col items-start p-[16px] gap-[8px] w-full rounded-[12px] transition-all hover:bg-white/[0.04]"
          style={{ background: "rgba(36, 42, 54, 0.6)" }}
        >
          {/* Top row container */}
          <div className="flex flex-col sm:flex-row justify-between sm:items-center w-full gap-3">
            <div className="flex flex-col items-start pt-[6px] gap-[4px]">
              <span
                className="text-[11px] font-semibold text-[#C1C6D6] tracking-[0.55px] leading-[16px] uppercase"
                style={{ fontFamily: "'Inter', sans-serif" }}
              >
                HẠN SỬ DỤNG GÓI PRO
              </span>
              <div className="flex flex-row items-center gap-[8px]">
                <span
                  className="text-[15px] font-semibold text-[#DDE2F3] leading-[24px]"
                  style={{ fontFamily: "'Be Vietnam Pro', sans-serif" }}
                >
                  {displayExpiry}
                </span>
                <span
                  className={`text-[11px] font-medium tracking-[0.55px] leading-[16px] ${
                    daysRemaining > 0 ? "text-[#7BD0FF]" : "text-rose-400"
                  }`}
                  style={{ fontFamily: "'Inter', sans-serif" }}
                >
                  ({daysRemaining > 0 ? `còn ${daysRemaining} ngày` : "đã hết hạn"})
                </span>
              </div>
            </div>

            {/* Gia hạn ngay button */}
            <button
              type="button"
              onClick={() => setIsRenewModalOpen(true)}
              className="flex flex-row justify-center items-center px-[18px] py-[9px] gap-[8px] rounded-[12px] cursor-pointer transition-all duration-200 hover:scale-[1.04] active:scale-[0.98] hover:shadow-[0px_6px_20px_rgba(173,198,255,0.4)] hover:brightness-105 self-start sm:self-auto font-semibold"
              style={{ background: "#ADC6FF" }}
            >
              <CreditCard className="w-[14px] h-[12px] text-[#002E69]" />
              <span
                className="text-[13px] font-semibold text-[#002E69] tracking-[0.13px] leading-[18px] text-center"
                style={{ fontFamily: "'Inter', sans-serif" }}
              >
                Gia hạn ngay
              </span>
            </button>
          </div>

          {/* Progress bar container */}
          <div className="flex flex-col items-start pt-[4px] gap-[4px] w-full">
            {/* Background track */}
            <div className="w-full h-[8px] rounded-full bg-[#1A202B] relative overflow-hidden">
              <div
                className="absolute left-0 top-0 h-[8px] rounded-full transition-all duration-700 ease-out"
                style={{
                  width: `${usedPercent}%`,
                  background: "linear-gradient(90deg, #ADC6FF 0%, #7BD0FF 100%)",
                }}
              />
            </div>

            {/* Bottom labels container */}
            <div className="flex flex-row justify-between items-start w-full">
              <span
                className="text-[12px] font-medium text-[#C1C6D6] tracking-[0.24px] leading-[16px]"
                style={{ fontFamily: "'Inter', sans-serif" }}
              >
                Chu kỳ {totalDays} ngày
              </span>
              <span
                className="text-[12px] font-medium text-[#C1C6D6] tracking-[0.24px] leading-[16px]"
                style={{ fontFamily: "'Inter', sans-serif" }}
              >
                Đã sử dụng {usedDays} ngày ({usedPercent}%)
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Render Renew Modal via Portal directly to body for exact screen-center alignment */}
      {mounted && typeof document !== "undefined" && modalContent
        ? createPortal(modalContent, document.body)
        : null}
    </>
  );
}
