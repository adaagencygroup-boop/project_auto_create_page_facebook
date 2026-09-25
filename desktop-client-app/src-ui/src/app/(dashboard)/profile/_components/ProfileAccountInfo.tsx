"use client";

import React from "react";
import { User, Copy, Check } from "lucide-react";

export interface ProfileAccountInfoProps {
  username: string;
  userId?: number;
  contactInfo?: string;
  role?: string;
  status?: string;
  copied: boolean;
  onCopyUsername: () => void;
}

export function ProfileAccountInfo({
  username,
  userId,
  contactInfo,
  role = "user",
  status = "approved",
  copied,
  onCopyUsername,
}: ProfileAccountInfoProps) {
  const displayId = userId ? `#${userId.toString().padStart(5, "0")}` : "#88201";
  const displayContact = contactInfo && contactInfo.trim() ? contactInfo : "0987654321";
  const isApproved = status === "approved";

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1
          className="text-[32px] font-bold text-[#DDE2F3] tracking-[-0.9px] leading-[40px]"
          style={{ fontFamily: "'Be Vietnam Pro', sans-serif" }}
        >
          Hồ sơ cá nhân
        </h1>
        <p
          className="text-[14px] font-normal text-[#C1C6D6] mt-1 leading-[22px]"
          style={{ fontFamily: "'Be Vietnam Pro', sans-serif" }}
        >
          Quản trị thông tin xác thực tài khoản, thời hạn License tự động và liên kết phần cứng HWID an
          toàn.
        </p>
      </div>

      {/* 1. Thông tin tài khoản Card */}
      <div
        className="rounded-[16px] p-6 shadow-xl border border-transparent hover:border-[#2E3748] transition-all duration-300 hover:shadow-[0px_12px_24px_-8px_rgba(0,0,0,0.4)]"
        style={{
          background: "#161C27",
          boxShadow: "0px 4px 6px -1px rgba(0, 0, 0, 0.1)",
        }}
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-4 border-b border-[#232C3D] gap-2">
          <div>
            <h2
              className="text-[18px] font-semibold text-[#DDE2F3] leading-[26px]"
              style={{ fontFamily: "'Be Vietnam Pro', sans-serif" }}
            >
              1. Thông tin tài khoản
            </h2>
            <span
              className="text-[11px] font-semibold text-[#C1C6D6] tracking-[0.55px] uppercase block mt-0.5"
              style={{ fontFamily: "'Inter', sans-serif" }}
            >
              THÔNG TIN QUẢN TRỊ VIÊN & LIÊN HỆ
            </span>
          </div>
          <span
            className="text-[12px] font-medium text-[#C1C6D6] tracking-[0.24px]"
            style={{ fontFamily: "'Inter', sans-serif" }}
          >
            Profile ID: {displayId}
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-5">
          {/* Field 1: Tên đăng nhập */}
          <div>
            <span
              className="text-[11px] font-semibold text-[#C1C6D6] tracking-[0.55px] uppercase block mb-1.5"
              style={{ fontFamily: "'Inter', sans-serif" }}
            >
              TÊN ĐĂNG NHẬP
            </span>
            <div
              className="rounded-[12px] px-4 py-3 flex items-center justify-between transition-all duration-200 hover:bg-white/[0.04]"
              style={{ background: "rgba(36, 42, 54, 0.6)" }}
            >
              <div className="flex items-center gap-2">
                <User className="w-4 h-4 text-[#ADC6FF]" />
                <span
                  className="text-[15px] font-semibold text-[#DDE2F3]"
                  style={{ fontFamily: "'Be Vietnam Pro', sans-serif" }}
                >
                  {username}
                </span>
              </div>
              <button
                type="button"
                onClick={onCopyUsername}
                className="p-1.5 rounded-lg text-[#C1C6D6] hover:text-white hover:bg-white/10 transition-all duration-200 hover:scale-110 active:scale-95 cursor-pointer"
                title="Sao chép tên đăng nhập"
              >
                {copied ? (
                  <Check className="w-4 h-4 text-[#4EDEA3]" />
                ) : (
                  <Copy className="w-4 h-4" />
                )}
              </button>
            </div>
          </div>

          {/* Field 2: Thông tin liên hệ chính */}
          <div>
            <span
              className="text-[11px] font-semibold text-[#C1C6D6] tracking-[0.55px] uppercase block mb-1.5"
              style={{ fontFamily: "'Inter', sans-serif" }}
            >
              THÔNG TIN LIÊN HỆ CHÍNH
            </span>
            <div
              className="rounded-[12px] px-4 py-3 flex items-center transition-all duration-200 hover:bg-white/[0.04]"
              style={{ background: "rgba(36, 42, 54, 0.6)" }}
            >
              <span
                className="text-[15px] font-semibold text-[#DDE2F3]"
                style={{ fontFamily: "'Be Vietnam Pro', sans-serif" }}
              >
                {displayContact}
              </span>
            </div>
          </div>

          {/* Field 3: Vai trò hệ thống */}
          <div>
            <span
              className="text-[11px] font-semibold text-[#C1C6D6] tracking-[0.55px] uppercase block mb-1.5"
              style={{ fontFamily: "'Inter', sans-serif" }}
            >
              VAI TRÒ HỆ THỐNG
            </span>
            <div
              className="rounded-[12px] px-4 py-3 flex items-center justify-between transition-all duration-200 hover:bg-white/[0.04]"
              style={{ background: "rgba(36, 42, 54, 0.6)" }}
            >
              <span
                className="text-[13px] font-normal text-[#C1C6D6]"
                style={{ fontFamily: "'Be Vietnam Pro', sans-serif" }}
              >
                Cấp độ cấp quyền tự động
              </span>
              <span
                className="px-2.5 py-0.5 rounded-[6px] text-[12px] font-bold text-[#DDE2F3]"
                style={{ background: "#242A36", fontFamily: "'Inter', sans-serif" }}
              >
                {role.toUpperCase()}
              </span>
            </div>
          </div>

          {/* Field 4: Trạng thái phê duyệt */}
          <div>
            <span
              className="text-[11px] font-semibold text-[#C1C6D6] tracking-[0.55px] uppercase block mb-1.5"
              style={{ fontFamily: "'Inter', sans-serif" }}
            >
              TRẠNG THÁI PHÊ DUYỆT
            </span>
            <div
              className="rounded-[12px] px-4 py-3 flex items-center justify-between transition-all duration-200 hover:bg-white/[0.04]"
              style={{ background: "rgba(36, 42, 54, 0.6)" }}
            >
              <span
                className="text-[13px] font-normal text-[#C1C6D6]"
                style={{ fontFamily: "'Be Vietnam Pro', sans-serif" }}
              >
                Xác thực hệ thống
              </span>
              <span
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[12px] font-semibold transition-all ${
                  isApproved
                    ? "text-[#4EDEA3] bg-[#00A572]/30"
                    : status === "pending"
                    ? "text-amber-400 bg-amber-500/20"
                    : "text-rose-400 bg-rose-500/20"
                }`}
                style={{ fontFamily: "'Inter', sans-serif" }}
              >
                <span
                  className={`w-1.5 h-1.5 rounded-full ${
                    isApproved ? "bg-[#4EDEA3]" : status === "pending" ? "bg-amber-400" : "bg-rose-400"
                  }`}
                  style={{
                    boxShadow: isApproved ? "0 0 6px #4EDEA3" : undefined,
                  }}
                />
                {status.toUpperCase()}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
