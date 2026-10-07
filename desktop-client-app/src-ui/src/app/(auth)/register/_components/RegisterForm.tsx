"use client";

import React from "react";
import Link from "next/link";
import {
  User,
  Eye,
  EyeOff,
  Cpu,
  Copy,
  Check,
  AlertCircle,
  Loader2,
  Phone,
} from "lucide-react";

export interface RegisterFieldErrors {
  username?: string;
  password?: string;
  confirmPassword?: string;
  contactInfo?: string;
  agreed?: string;
}

export interface RegisterFormProps {
  username: string;
  setUsername: (val: string) => void;
  password: string;
  setPassword: (val: string) => void;
  confirmPassword: string;
  setConfirmPassword: (val: string) => void;
  contactInfo: string;
  setContactInfo: (val: string) => void;
  hwid: string;
  hwidLoading?: boolean;
  showPassword: boolean;
  setShowPassword: (val: boolean) => void;
  showConfirmPassword: boolean;
  setShowConfirmPassword: (val: boolean) => void;
  agreed: boolean;
  setAgreed: (val: boolean) => void;
  copied: boolean;
  onCopyHwid: () => void;
  loading: boolean;
  fieldErrors: RegisterFieldErrors;
  clearFieldError: (field: keyof RegisterFieldErrors) => void;
  onSubmit: (e: React.FormEvent) => void;
}

export function RegisterForm({
  username,
  setUsername,
  password,
  setPassword,
  confirmPassword,
  setConfirmPassword,
  contactInfo,
  setContactInfo,
  hwid,
  hwidLoading = false,
  showPassword,
  setShowPassword,
  showConfirmPassword,
  setShowConfirmPassword,
  agreed,
  setAgreed,
  copied,
  onCopyHwid,
  loading,
  fieldErrors,
  clearFieldError,
  onSubmit,
}: RegisterFormProps) {
  return (
    <section className="flex-1 bg-[#51535B] flex flex-col justify-between p-6 sm:p-8 lg:p-10 xl:p-12 lg:overflow-y-auto">
      <div className="flex flex-col gap-4.5 max-w-xl mx-auto w-full my-auto py-2 lg:py-0">
        {/* Card Header */}
        <div className="flex flex-col gap-1.5">
          <h2 className="font-grotesk font-bold text-xl sm:text-2xl lg:text-[30px] leading-tight text-white tracking-tight">
            Đăng ký tài khoản mới
          </h2>
          <p className="text-slate-400 text-xs sm:text-sm leading-4 pb-6 font-vietnam">
            Vui lòng điền thông tin bên dưới để thiết lập quyền truy cập phần
            mềm
          </p>
        </div>

        {/* Registration Form */}
        <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
          {/* Field: Username */}
          <div className="flex flex-col gap-1.5">
            <label className="text-[#CBD5E1] text-xs font-medium px-1">
              Tên đăng nhập <span className="text-[#1B8DFD]">*</span>
            </label>
            <div
              className={`h-[50px] px-5 rounded-2xl bg-[#14233E] border flex items-center justify-between transition-all ${
                fieldErrors.username
                  ? "border-red-500 bg-red-950/20 focus-within:border-red-400 shadow-[0_0_8px_rgba(239,68,68,0.25)]"
                  : "border-[#1E345B] focus-within:border-[#1B8DFD]"
              }`}
            >
              <input
                type="text"
                value={username}
                onChange={(e) => {
                  setUsername(e.target.value.replace(/\s+/g, ""));
                }}
                onKeyDown={(e) => {
                  if (e.key === " " || e.code === "Space") {
                    e.preventDefault();
                  }
                }}
                placeholder="username123"
                className="w-full bg-transparent text-sm text-white placeholder-[#8B9CB6] outline-none"
              />
              <User
                className={`w-5 h-5 flex-shrink-0 ml-3 transition-colors ${
                  fieldErrors.username ? "text-red-400" : "text-[#8B9CB6]"
                }`}
              />
            </div>
            {fieldErrors.username && (
              <span className="text-red-400 text-[11px] px-2 flex items-center gap-1 mt-0.5 animate-fadeIn">
                <AlertCircle className="w-3.5 h-3.5 flex-shrink-0" />
                {fieldErrors.username}
              </span>
            )}
          </div>

          {/* Row: Password & Confirm Password */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Account Password */}
            <div className="flex flex-col gap-1.5">
              <label className="text-[#CBD5E1] text-xs font-medium px-1">
                Mật khẩu <span className="text-[#1B8DFD]">*</span>
              </label>
              <div
                className={`h-[50px] px-5 rounded-2xl bg-[#14233E] border flex items-center justify-between transition-all ${
                  fieldErrors.password
                    ? "border-red-500 bg-red-950/20 focus-within:border-red-400 shadow-[0_0_8px_rgba(239,68,68,0.25)]"
                    : "border-[#1E345B] focus-within:border-[#1B8DFD]"
                }`}
              >
                <input
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                  }}
                  placeholder="Nhập mật khẩu"
                  className="w-full bg-transparent text-sm text-white placeholder-[#8B9CB6] outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="text-[#8B9CB6] hover:text-white transition-colors ml-2 flex items-center cursor-pointer"
                >
                  {showPassword ? (
                    <EyeOff className="w-5 h-5" />
                  ) : (
                    <Eye className="w-5 h-5" />
                  )}
                </button>
              </div>
              {fieldErrors.password && (
                <span className="text-red-400 text-[11px] px-2 flex items-center gap-1 mt-0.5 animate-fadeIn">
                  <AlertCircle className="w-3.5 h-3.5 flex-shrink-0" />
                  {fieldErrors.password}
                </span>
              )}
            </div>

            {/* Confirm Password */}
            <div className="flex flex-col gap-1.5">
              <label className="text-[#CBD5E1] text-xs font-medium px-1">
                Xác nhận mật khẩu <span className="text-[#1B8DFD]">*</span>
              </label>
              <div
                className={`h-[50px] px-5 rounded-2xl bg-[#14233E] border flex items-center justify-between transition-all ${
                  fieldErrors.confirmPassword
                    ? "border-red-500 bg-red-950/20 focus-within:border-red-400 shadow-[0_0_8px_rgba(239,68,68,0.25)]"
                    : "border-[#1E345B] focus-within:border-[#1B8DFD]"
                }`}
              >
                <input
                  type={showConfirmPassword ? "text" : "password"}
                  value={confirmPassword}
                  onChange={(e) => {
                    setConfirmPassword(e.target.value);
                  }}
                  placeholder="Xác nhận lại mật khẩu"
                  className="w-full bg-transparent text-sm text-white placeholder-[#8B9CB6] outline-none"
                />
                <button
                  type="button"
                  onClick={() =>
                    setShowConfirmPassword(!showConfirmPassword)
                  }
                  className="text-[#8B9CB6] hover:text-white transition-colors ml-2 flex items-center cursor-pointer"
                >
                  {showConfirmPassword ? (
                    <EyeOff className="w-5 h-5" />
                  ) : (
                    <Eye className="w-5 h-5" />
                  )}
                </button>
              </div>
              {fieldErrors.confirmPassword && (
                <span className="text-red-400 text-[11px] px-2 flex items-center gap-1 mt-0.5 animate-fadeIn">
                  <AlertCircle className="w-3.5 h-3.5 flex-shrink-0" />
                  {fieldErrors.confirmPassword}
                </span>
              )}
            </div>
          </div>

          {/* Field: Contact Info */}
          <div className="flex flex-col gap-1.5">
            <label className="text-[#CBD5E1] text-xs font-medium px-1">
              Thông tin liên hệ (Số điện thoại) <span className="text-[#1B8DFD]">*</span>
            </label>
            <div
              className={`h-[50px] px-5 rounded-2xl bg-[#14233E] border flex items-center justify-between transition-all ${
                fieldErrors.contactInfo
                  ? "border-red-500 bg-red-950/20 focus-within:border-red-400 shadow-[0_0_8px_rgba(239,68,68,0.25)]"
                  : "border-[#1E345B] focus-within:border-[#1B8DFD]"
              }`}
            >
              <input
                type="text"
                inputMode="numeric"
                pattern="[0-9]*"
                maxLength={10}
                value={contactInfo}
                onChange={(e) => {
                  setContactInfo(e.target.value.replace(/\D/g, "").slice(0, 10));
                }}
                onKeyDown={(e) => {
                  if (
                    e.key === "Backspace" ||
                    e.key === "Tab" ||
                    e.key === "Delete" ||
                    e.key === "ArrowLeft" ||
                    e.key === "ArrowRight" ||
                    e.key === "ArrowUp" ||
                    e.key === "ArrowDown" ||
                    e.key === "Home" ||
                    e.key === "End" ||
                    e.key === "Enter" ||
                    e.ctrlKey ||
                    e.metaKey
                  ) {
                    return;
                  }
                  if (!/[0-9]/.test(e.key)) {
                    e.preventDefault();
                  }
                }}
                onPaste={(e) => {
                  e.preventDefault();
                  const pasted = e.clipboardData.getData("text");
                  const clean = pasted.replace(/\D/g, "");
                  setContactInfo(clean.slice(0, 10));
                }}
                placeholder="0987654321"
                className="w-full bg-transparent text-sm text-white placeholder-[#8B9CB6] outline-none font-mono"
              />
              <Phone
                className={`w-5 h-5 flex-shrink-0 ml-3 transition-colors ${
                  fieldErrors.contactInfo ? "text-red-400" : "text-[#8B9CB6]"
                }`}
              />
            </div>
            {fieldErrors.contactInfo && (
              <span className="text-red-400 text-[11px] px-2 flex items-center gap-1 mt-0.5 animate-fadeIn">
                <AlertCircle className="w-3.5 h-3.5 flex-shrink-0" />
                {fieldErrors.contactInfo}
              </span>
            )}
          </div>

          {/* Machine HWID (Auto Collected) */}
          <div className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between px-1 gap-2 flex-wrap sm:flex-nowrap">
              <label className="text-[#CBD5E1] text-xs font-medium">
                HWID (mã máy tự động thu thập)
              </label>
              <div className="flex items-center gap-1.5 flex-shrink-0">
                {hwid ? (
                  <>
                    <span className="w-1.5 h-1.5 rounded-full bg-[#34D399]"></span>
                    <span className="text-[#34D399] font-mono text-[11px] tracking-wider">
                      Đã kết nối phần cứng
                    </span>
                  </>
                ) : (
                  <>
                    <span className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-pulse"></span>
                    <span className="text-amber-400 font-mono text-[11px] tracking-wider animate-pulse">
                      Đang kết nối phần cứng...
                    </span>
                  </>
                )}
              </div>
            </div>
            <div className="h-[50px] px-5 rounded-2xl bg-[#14233E] border border-[#1E345B] flex items-center justify-between">
              <div className="flex items-center gap-3 overflow-hidden mr-2">
                <Cpu className="w-5 h-5 text-[#8B9CB6] flex-shrink-0" />
                {hwid ? (
                  <span className="font-mono text-xs sm:text-[13px] text-[#BAE6FD] tracking-wide truncate select-all">
                    {hwid}
                  </span>
                ) : (
                  <div className="flex items-center gap-2 text-slate-400 text-xs italic">
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-[#8AEBFF]" />
                    <span>Đang nhận diện mã máy (HWID)...</span>
                  </div>
                )}
              </div>
              <button
                type="button"
                onClick={onCopyHwid}
                disabled={!hwid}
                title={hwid ? "Sao chép HWID" : "Đang chờ nhận diện HWID"}
                className={`p-1 flex items-center gap-1.5 text-xs font-medium transition-colors flex-shrink-0 ${
                  hwid
                    ? "text-[#8B9CB6] hover:text-[#1B8DFD] cursor-pointer"
                    : "text-slate-600 cursor-not-allowed opacity-50"
                }`}
              >
                {copied ? (
                  <>
                    <Check className="w-4 h-4 text-emerald-400" />
                    <span className="text-emerald-400 text-xs">Đã chép</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-4 h-4" />
                    <span className="text-xs">Sao chép</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Policy Agreement Checkbox */}
          <div className="flex flex-col gap-1 pt-0.5">
            <div className="flex items-start sm:items-center gap-2.5">
              <input
                id="policy-checkbox"
                type="checkbox"
                checked={agreed}
                onChange={(e) => {
                  setAgreed(e.target.checked);
                }}
                className="w-4 h-4 mt-0.5 sm:mt-0 rounded-[4px] accent-[#1B8DFD] bg-[#14233E] border-[#1E345B] cursor-pointer flex-shrink-0"
              />
              <label
                htmlFor="policy-checkbox"
                className="text-xs font-medium text-[#CBD5E1] tracking-wide cursor-pointer select-none leading-tight"
              >
                Tôi đồng ý với{" "}
                <span className="text-[#38BDF8] hover:underline">
                  Điều khoản dịch vụ
                </span>{" "}
                và bảo mật HWID
              </label>
            </div>
            {fieldErrors.agreed && (
              <span className="text-red-400 text-[11px] px-2 flex items-center gap-1 mt-0.5 animate-fadeIn">
                <AlertCircle className="w-3.5 h-3.5 flex-shrink-0" />
                {fieldErrors.agreed}
              </span>
            )}
          </div>

          {/* Submit Button (Vibrant Glowing Pill Button) */}
          <button
            type="submit"
            disabled={loading}
            className="w-full h-11 mt-1 rounded-full bg-[#1B8DFD] text-slate-950 font-bold text-sm tracking-wide shadow-[0_4px_20px_-2px_rgba(14,165,233,0.55),0_0_10px_rgba(56,189,248,0.4)] hover:brightness-110 active:scale-[0.99] transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 cursor-pointer"
          >
            {loading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin text-slate-950" />
                <span>Đang xử lý đăng ký...</span>
              </>
            ) : (
              <span>Tạo tài khoản</span>
            )}
          </button>
        </form>

        {/* Separator & Alternate Entry Option */}
        <div className="pt-7 flex items-center gap-3 w-full">
          <div className="h-px bg-[#2F3541] flex-1" />
          <div className="font-vietnam text-xs text-[#CBD5E1] text-center flex items-center gap-1">
            <span>Đã có tài khoản?</span>
            <Link
              href="/login"
              className="text-[#7BD0FF] font-semibold hover:underline ml-0.5"
            >
              Đăng nhập ngay
            </Link>
          </div>
          <div className="h-px bg-[#2F3541] flex-1" />
        </div>
      </div>
    </section>
  );
}
