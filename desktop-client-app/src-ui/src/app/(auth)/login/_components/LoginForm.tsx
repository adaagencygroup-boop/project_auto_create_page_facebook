"use client";

import React from "react";
import Link from "next/link";
import {
  User,
  Lock,
  Eye,
  EyeOff,
  Cpu,
  Copy,
  Check,
  AlertCircle,
  Loader2,
} from "lucide-react";

export interface FieldErrors {
  username?: string;
  password?: string;
}

export interface LoginFormProps {
  username: string;
  setUsername: (val: string) => void;
  password: string;
  setPassword: (val: string) => void;
  showPassword: boolean;
  setShowPassword: (val: boolean) => void;
  rememberMe: boolean;
  setRememberMe: (val: boolean) => void;
  hwid: string;
  hwidLoading?: boolean;
  copied: boolean;
  onCopyHwid: () => void;
  loading: boolean;
  fieldErrors: FieldErrors;
  clearFieldError: (field: keyof FieldErrors) => void;
  onSubmit: (e: React.FormEvent) => void;
  onOpenForgotModal: () => void;
}

export function LoginForm({
  username,
  setUsername,
  password,
  setPassword,
  showPassword,
  setShowPassword,
  rememberMe,
  setRememberMe,
  hwid,
  hwidLoading = false,
  copied,
  onCopyHwid,
  loading,
  fieldErrors,
  clearFieldError,
  onSubmit,
  onOpenForgotModal,
}: LoginFormProps) {
  return (
    <section className="flex-1 bg-[#51535B] flex flex-col justify-between p-6 sm:p-8 lg:p-10 xl:p-12 lg:overflow-y-auto">
      <div className="flex flex-col gap-4.5 max-w-xl mx-auto w-full my-auto py-2 lg:py-0">
        {/* Card Header */}
        <div className="flex flex-col gap-1.5">
          <h2 className="font-grotesk font-bold text-xl sm:text-2xl lg:text-[30px] leading-tight text-white tracking-tight">
            Đăng nhập
          </h2>
          <p className="text-slate-300 text-xs sm:text-sm leading-4 pb-6 font-vietnam">
            Vui lòng đăng nhập để tiếp tục sử dụng phần mềm
          </p>
        </div>

        {/* Login Form */}
        <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
          {/* Field 1: Username */}
          <div className="flex flex-col gap-1">
            <div
              className={`h-[50px] px-5 rounded-2xl bg-[#14233E] border flex items-center gap-3 transition-all ${
                fieldErrors.username
                  ? "border-red-500 bg-red-950/20 focus-within:border-red-400 shadow-[0_0_8px_rgba(239,68,68,0.25)]"
                  : "border-[#1E345B] focus-within:border-[#1B8DFD]"
              }`}
            >
              <User
                className={`w-5 h-5 flex-shrink-0 transition-colors ${
                  fieldErrors.username ? "text-red-400" : "text-[#94A3B8]"
                }`}
              />
              <input
                type="text"
                value={username}
                onChange={(e) => {
                  setUsername(e.target.value);
                  clearFieldError("username");
                }}
                placeholder="Nhập tên đăng nhập"
                className="w-full bg-transparent text-sm text-white placeholder-[#8B9CB6] outline-none"
              />
            </div>
            {fieldErrors.username && (
              <span className="text-red-400 text-[11px] px-2 flex items-center gap-1 mt-0.5 animate-fadeIn">
                <AlertCircle className="w-3.5 h-3.5 flex-shrink-0" />
                {fieldErrors.username}
              </span>
            )}
          </div>

          {/* Field 2: Password */}
          <div className="flex flex-col gap-1">
            <div
              className={`h-[50px] px-5 rounded-2xl bg-[#14233E] border flex items-center gap-3 transition-all ${
                fieldErrors.password
                  ? "border-red-500 bg-red-950/20 focus-within:border-red-400 shadow-[0_0_8px_rgba(239,68,68,0.25)]"
                  : "border-[#1E345B] focus-within:border-[#1B8DFD]"
              }`}
            >
              <Lock
                className={`w-5 h-5 flex-shrink-0 transition-colors ${
                  fieldErrors.password ? "text-red-400" : "text-[#94A3B8]"
                }`}
              />
              <input
                type={showPassword ? "text" : "password"}
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  clearFieldError("password");
                }}
                placeholder="Nhập mật khẩu"
                className="w-full bg-transparent text-sm text-white placeholder-[#8B9CB6] outline-none"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="text-[#8B9CB6] hover:text-white transition-colors ml-1 flex items-center cursor-pointer"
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

          {/* Row: Remember Me & Forgot Password */}
          <div className="flex items-center justify-between text-xs px-1">
            <label className="flex items-center gap-2 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={rememberMe}
                onChange={(e) => setRememberMe(e.target.checked)}
                className="w-4 h-4 rounded-[4px] accent-[#1B8DFD] bg-[#14233E] border-[#1E345B] cursor-pointer"
              />
              <span className="text-[#CBD5E1]">Ghi nhớ đăng nhập</span>
            </label>

            <button
              type="button"
              onClick={onOpenForgotModal}
              className="text-[#2D88FF] hover:underline cursor-pointer transition-colors"
            >
              Quên mật khẩu?
            </button>
          </div>

          {/* Field 3: HWID Readonly Info Box */}
          <div className="p-3.5 rounded-2xl bg-[#252A39]/60 border border-[#3C494C]/40 flex flex-col gap-2.5">
            <div className="flex items-center justify-between px-0.5">
              <div className="flex items-center gap-1.5 text-[#8AEBFF]">
                <Cpu className="w-3.5 h-3.5" />
                <span className="text-[11px] font-medium tracking-wider uppercase text-[#BBC9CD]">
                  ĐỊNH DANH THIẾT BỊ
                </span>
              </div>
              {hwid ? (
                <div className="flex items-center gap-1.5 text-[#34D399]">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#34D399]"></span>
                  <span className="text-[11px] font-medium">
                    Đã kết nối phần cứng
                  </span>
                </div>
              ) : (
                <div className="flex items-center gap-1.5 text-amber-400 animate-pulse">
                  <span className="w-1.5 h-1.5 rounded-full bg-amber-400"></span>
                  <span className="text-[11px] font-medium">
                    Đang kết nối phần cứng...
                  </span>
                </div>
              )}
            </div>

            <div className="h-10 px-3.5 rounded-xl bg-[#090E1C] border border-[#3C494C]/30 flex items-center justify-between">
              {hwid ? (
                <span className="font-mono text-xs sm:text-[13px] font-semibold tracking-wider text-[#67E8F9] truncate mr-2 select-all">
                  {hwid}
                </span>
              ) : (
                <div className="flex items-center gap-2 text-slate-400 text-xs italic">
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-[#8AEBFF]" />
                  <span>Đang nhận diện mã máy (HWID)...</span>
                </div>
              )}
              <button
                type="button"
                onClick={onCopyHwid}
                disabled={!hwid}
                title={hwid ? "Sao chép HWID" : "Đang chờ nhận diện HWID"}
                className={`flex items-center gap-1.5 text-xs font-medium transition-colors flex-shrink-0 ${
                  hwid
                    ? "text-[#8AEBFF] hover:text-white cursor-pointer"
                    : "text-slate-600 cursor-not-allowed opacity-50"
                }`}
              >
                {copied ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-400" />
                    <span className="text-emerald-400 text-xs">Đã chép</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    <span>Sao chép</span>
                  </>
                )}
              </button>
            </div>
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
                <span>Đang đăng nhập...</span>
              </>
            ) : (
              <span>Đăng nhập</span>
            )}
          </button>
        </form>

        {/* Separator & Register Navigation Link */}
        <div className="pt-7 flex items-center gap-3 w-full">
          <div className="h-px bg-[#2F3541] flex-1" />
          <div className="font-vietnam text-xs text-[#CBD5E1] text-center flex items-center gap-1">
            <span>Chưa có tài khoản?</span>
            <Link
              href="/register"
              className="text-[#7BD0FF] font-semibold hover:underline ml-0.5"
            >
              Đăng ký ngay
            </Link>
          </div>
          <div className="h-px bg-[#2F3541] flex-1" />
        </div>
      </div>
    </section>
  );
}
