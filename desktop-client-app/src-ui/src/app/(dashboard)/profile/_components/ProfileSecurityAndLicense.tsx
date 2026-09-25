"use client";

import React from "react";
import { Eye, EyeOff, Check, CheckCircle2, AlertCircle, Loader2 } from "lucide-react";

export interface ProfileSecurityAndLicenseProps {
  expiredAt?: string | null;
  daysRemaining?: number;
  currentPassword: string;
  setCurrentPassword: (val: string) => void;
  newPassword: string;
  setNewPassword: (val: string) => void;
  confirmPassword: string;
  setConfirmPassword: (val: string) => void;
  showCurrentPassword: boolean;
  setShowCurrentPassword: React.Dispatch<React.SetStateAction<boolean>>;
  showNewPassword: boolean;
  setShowNewPassword: React.Dispatch<React.SetStateAction<boolean>>;
  showConfirmPassword: boolean;
  setShowConfirmPassword: React.Dispatch<React.SetStateAction<boolean>>;
  message: { type: "success" | "error"; text: string } | null;
  isSubmitting?: boolean;
  onSavePassword: (e: React.FormEvent) => void;
  onResetForm: () => void;
}

export function ProfileSecurityAndLicense({
  expiredAt,
  daysRemaining = 0,
  currentPassword,
  setCurrentPassword,
  newPassword,
  setNewPassword,
  confirmPassword,
  setConfirmPassword,
  showCurrentPassword,
  setShowCurrentPassword,
  showNewPassword,
  setShowNewPassword,
  showConfirmPassword,
  setShowConfirmPassword,
  message,
  isSubmitting = false,
  onSavePassword,
  onResetForm,
}: ProfileSecurityAndLicenseProps) {
  // Format expiredAt date string to DD/MM/YYYY
  const displayExpiry = React.useMemo(() => {
    if (!expiredAt) return "Vô thời hạn";
    try {
      const d = new Date(expiredAt);
      if (isNaN(d.getTime())) return expiredAt;
      return d.toLocaleDateString("vi-VN", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
      });
    } catch {
      return expiredAt;
    }
  }, [expiredAt]);

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
      {/* 2. Bản quyền & Gói cước */}
      <div
        className="rounded-[16px] p-6 shadow-xl flex flex-col justify-between border border-transparent hover:border-[#2E3748] transition-all duration-300"
        style={{ background: "#161C27" }}
      >
        <div>
          <h2
            className="text-[18px] font-semibold text-[#DDE2F3] leading-[26px]"
            style={{ fontFamily: "'Be Vietnam Pro', sans-serif" }}
          >
            2. Bản quyền & Gói cước
          </h2>

          <div
            className="rounded-[12px] p-5 mt-4 transition-all duration-200 hover:bg-white/[0.04]"
            style={{ background: "rgba(36, 42, 54, 0.6)" }}
          >
            <span
              className="text-[12px] font-medium text-[#C1C6D6] block"
              style={{ fontFamily: "'Inter', sans-serif" }}
            >
              Ngày hết hạn
            </span>
            <span
              className="text-[24px] font-bold text-[#DDE2F3] block mt-1"
              style={{ fontFamily: "'Be Vietnam Pro', sans-serif" }}
            >
              {displayExpiry}
            </span>
          </div>

          <div className="mt-5">
            <span
              className="text-[11px] font-semibold text-[#C1C6D6] tracking-[0.55px] uppercase block"
              style={{ fontFamily: "'Inter', sans-serif" }}
            >
              THỜI HẠN CÒN LẠI
            </span>
            <span
              className={`text-[24px] font-bold block mt-1 transition-colors ${
                daysRemaining > 0 ? "text-[#4EDEA3]" : "text-rose-400"
              }`}
              style={{ fontFamily: "'Be Vietnam Pro', sans-serif" }}
            >
              {daysRemaining > 0 ? `~ ${daysRemaining} ngày` : "Đã hết hạn"}
            </span>
          </div>
        </div>
      </div>

      {/* 3. Bảo mật */}
      <div
        className="rounded-[16px] p-6 shadow-xl border border-transparent hover:border-[#2E3748] transition-all duration-300"
        style={{ background: "#161C27" }}
      >
        <h2
          className="text-[18px] font-semibold text-[#DDE2F3] leading-[26px]"
          style={{ fontFamily: "'Be Vietnam Pro', sans-serif" }}
        >
          3. Bảo mật
        </h2>

        {message && (
          <div
            className={`mt-3 p-3 rounded-xl border text-xs flex items-center gap-2 animate-fadeIn ${
              message.type === "success"
                ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-400"
                : "bg-red-500/10 border-red-500/30 text-red-400"
            }`}
          >
            {message.type === "success" ? (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0" />
            )}
            <span>{message.text}</span>
          </div>
        )}

        <form onSubmit={onSavePassword} className="space-y-3.5 mt-4">
          <div>
            <label
              className="text-[12px] font-medium text-[#C1C6D6] block mb-1.5"
              style={{ fontFamily: "'Inter', sans-serif" }}
            >
              Mật khẩu hiện tại
            </label>
            <div className="relative">
              <input
                type={showCurrentPassword ? "text" : "password"}
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                placeholder="Nhập mật khẩu hiện tại"
                className="w-full rounded-[12px] px-4 py-2.5 pr-10 text-[13px] text-white focus:outline-none focus:ring-1 focus:ring-[#4B8EFF] transition-all duration-200 hover:bg-white/[0.04]"
                style={{
                  background: "rgba(36, 42, 54, 0.6)",
                  fontFamily: "'Inter', sans-serif",
                }}
              />
              <button
                type="button"
                onClick={() => setShowCurrentPassword((p) => !p)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[#C1C6D6] hover:text-white hover:scale-110 active:scale-95 transition-all p-1 cursor-pointer"
                title={showCurrentPassword ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
              >
                {showCurrentPassword ? (
                  <EyeOff className="w-4 h-4" />
                ) : (
                  <Eye className="w-4 h-4" />
                )}
              </button>
            </div>
          </div>

          <div>
            <label
              className="text-[12px] font-medium text-[#C1C6D6] block mb-1.5"
              style={{ fontFamily: "'Inter', sans-serif" }}
            >
              Mật khẩu mới
            </label>
            <div className="relative">
              <input
                type={showNewPassword ? "text" : "password"}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Nhập mật khẩu mới"
                className="w-full rounded-[12px] px-4 py-2.5 pr-10 text-[13px] text-white focus:outline-none focus:ring-1 focus:ring-[#4B8EFF] transition-all duration-200 hover:bg-white/[0.04]"
                style={{
                  background: "rgba(36, 42, 54, 0.6)",
                  fontFamily: "'Inter', sans-serif",
                }}
              />
              <button
                type="button"
                onClick={() => setShowNewPassword((p) => !p)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[#C1C6D6] hover:text-white hover:scale-110 active:scale-95 transition-all p-1 cursor-pointer"
                title={showNewPassword ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
              >
                {showNewPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <div>
            <label
              className="text-[12px] font-medium text-[#C1C6D6] block mb-1.5"
              style={{ fontFamily: "'Inter', sans-serif" }}
            >
              Xác nhận mật khẩu mới
            </label>
            <div className="relative">
              <input
                type={showConfirmPassword ? "text" : "password"}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Nhập lại mật khẩu mới"
                className="w-full rounded-[12px] px-4 py-2.5 pr-10 text-[13px] text-white focus:outline-none focus:ring-1 focus:ring-[#4B8EFF] transition-all duration-200 hover:bg-white/[0.04]"
                style={{
                  background: "rgba(36, 42, 54, 0.6)",
                  fontFamily: "'Inter', sans-serif",
                }}
              />
              <button
                type="button"
                onClick={() => setShowConfirmPassword((p) => !p)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[#C1C6D6] hover:text-white hover:scale-110 active:scale-95 transition-all p-1 cursor-pointer"
                title={showConfirmPassword ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
              >
                {showConfirmPassword ? (
                  <EyeOff className="w-4 h-4" />
                ) : (
                  <Eye className="w-4 h-4" />
                )}
              </button>
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onResetForm}
              disabled={isSubmitting}
              className="px-5 py-2.5 rounded-[12px] text-[13px] font-medium text-[#C1C6D6] hover:text-white hover:bg-white/10 transition-all duration-200 hover:scale-[1.02] active:scale-[0.98] cursor-pointer disabled:opacity-50"
              style={{
                background: "#242A36",
                fontFamily: "'Inter', sans-serif",
              }}
            >
              Hủy
            </button>

            <button
              type="submit"
              disabled={isSubmitting}
              className="px-5 py-2.5 rounded-[12px] text-[13px] font-semibold text-white flex items-center gap-1.5 transition-all duration-200 hover:scale-[1.03] active:scale-[0.98] hover:shadow-[0px_8px_24px_rgba(24,119,242,0.5)] cursor-pointer shadow-[0px_4px_16px_rgba(75,142,255,0.3)] disabled:opacity-50"
              style={{
                background: "#1877F2",
                fontFamily: "'Inter', sans-serif",
              }}
            >
              {isSubmitting ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Check className="w-4 h-4" />
              )}
              <span>{isSubmitting ? "Đang lưu..." : "Lưu mật khẩu mới"}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
