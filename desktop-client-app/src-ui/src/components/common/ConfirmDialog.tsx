"use client";

import React, { useEffect, useState, useRef } from "react";
import { createPortal } from "react-dom";
import { AlertTriangle, LogOut, Info, AlertCircle, X, Loader2 } from "lucide-react";

export type ConfirmVariant = "danger" | "warning" | "info" | "primary";

export interface ConfirmDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void | Promise<void>;
  title?: string;
  description?: string;
  confirmText?: string;
  cancelText?: string;
  variant?: ConfirmVariant;
  loading?: boolean;
  icon?: React.ReactNode;
}

const variantStyles: Record<
  ConfirmVariant,
  {
    iconBg: string;
    iconBorder: string;
    iconColor: string;
    confirmBtn: string;
    DefaultIcon: React.ElementType;
  }
> = {
  danger: {
    iconBg: "bg-red-500/10",
    iconBorder: "border-red-500/30",
    iconColor: "text-red-400",
    confirmBtn:
      "bg-gradient-to-r from-red-600 to-rose-600 hover:from-red-500 hover:to-rose-500 text-white shadow-lg shadow-red-500/25",
    DefaultIcon: LogOut,
  },
  warning: {
    iconBg: "bg-amber-500/10",
    iconBorder: "border-amber-500/30",
    iconColor: "text-amber-400",
    confirmBtn:
      "bg-gradient-to-r from-amber-600 to-orange-600 hover:from-amber-500 hover:to-orange-500 text-white shadow-lg shadow-amber-500/25",
    DefaultIcon: AlertTriangle,
  },
  info: {
    iconBg: "bg-cyan-500/10",
    iconBorder: "border-cyan-500/30",
    iconColor: "text-cyan-400",
    confirmBtn:
      "bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-500 hover:to-blue-500 text-white shadow-lg shadow-cyan-500/25",
    DefaultIcon: Info,
  },
  primary: {
    iconBg: "bg-blue-500/10",
    iconBorder: "border-blue-500/30",
    iconColor: "text-blue-400",
    confirmBtn:
      "bg-gradient-to-r from-[#1877F2] to-[#0084FF] hover:brightness-110 text-white shadow-lg shadow-blue-500/30",
    DefaultIcon: AlertCircle,
  },
};

export default function ConfirmDialog({
  isOpen,
  onClose,
  onConfirm,
  title = "Xác nhận hành động",
  description = "Bạn có chắc chắn muốn thực hiện hành động này không?",
  confirmText = "Xác nhận",
  cancelText = "Hủy bỏ",
  variant = "danger",
  loading = false,
  icon,
}: ConfirmDialogProps) {
  const dialogRef = useRef<HTMLDivElement>(null);
  const [mounted, setMounted] = useState(false);
  const style = variantStyles[variant];
  const IconComponent = style.DefaultIcon;

  useEffect(() => {
    setMounted(true);
  }, []);

  // Handle escape key
  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (!isOpen) return;
      if (e.key === "Escape" && !loading) {
        onClose();
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, loading, onClose]);

  if (!isOpen) return null;

  const content = (
    <div
      className="fixed inset-0 z-[9999] flex items-center justify-center p-4 select-none animate-fadeIn bg-black/75 backdrop-blur-sm"
      onClick={(e) => {
        if (e.target === e.currentTarget && !loading) onClose();
      }}
    >
      {/* Modal Card */}
      <div
        ref={dialogRef}
        className="relative w-full max-w-[420px] rounded-[20px] p-6 shadow-2xl border border-[#2B3954] z-10 overflow-hidden bg-[#161C27] animate-scaleUp"
        style={{
          boxShadow: "0px 25px 50px -12px rgba(0, 0, 0, 0.8), 0 0 0 1px rgba(255, 255, 255, 0.05)",
        }}
      >
        {/* Close Button */}
        {!loading && (
          <button
            type="button"
            onClick={onClose}
            className="absolute top-4 right-4 p-1.5 rounded-lg text-[#C1C6D6] hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
            title="Đóng"
          >
            <X className="w-4 h-4" />
          </button>
        )}

        {/* Content */}
        <div className="flex items-start gap-4">
          {/* Icon Box */}
          <div
            className={`w-11 h-11 rounded-[14px] border ${style.iconBorder} ${style.iconBg} ${style.iconColor} flex items-center justify-center shrink-0 shadow-md`}
          >
            {icon ? icon : <IconComponent className="w-5 h-5" />}
          </div>

          <div className="flex flex-col gap-1 pr-4">
            <h3
              className="text-[17px] font-bold text-[#DDE2F3] leading-[24px]"
              style={{ fontFamily: "'Be Vietnam Pro', sans-serif" }}
            >
              {title}
            </h3>
            <p
              className="text-[13px] font-normal text-[#C1C6D6] leading-[20px] mt-0.5"
              style={{ fontFamily: "'Inter', sans-serif" }}
            >
              {description}
            </p>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center justify-end gap-3 mt-6 pt-2">
          <button
            type="button"
            onClick={onClose}
            disabled={loading}
            className="px-4 py-2 rounded-[12px] text-[13px] font-medium text-[#C1C6D6] hover:text-white hover:bg-white/10 border border-[#242A36] transition-colors cursor-pointer disabled:opacity-50"
            style={{
              background: "#242A36",
              fontFamily: "'Inter', sans-serif",
            }}
          >
            {cancelText}
          </button>

          <button
            type="button"
            onClick={onConfirm}
            disabled={loading}
            className={`px-5 py-2 rounded-[12px] text-[13px] font-semibold flex items-center gap-2 cursor-pointer transition-all hover:scale-[1.02] active:scale-[0.98] disabled:opacity-60 ${style.confirmBtn}`}
            style={{
              fontFamily: "'Inter', sans-serif",
            }}
          >
            {loading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            <span>{confirmText}</span>
          </button>
        </div>
      </div>
    </div>
  );

  return mounted && typeof document !== "undefined"
    ? createPortal(content, document.body)
    : null;
}
