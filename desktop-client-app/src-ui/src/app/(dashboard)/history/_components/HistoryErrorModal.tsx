"use client";

import React, { useState, useEffect } from "react";
import { createPortal } from "react-dom";
import { AlertTriangle, X, Copy, Check } from "lucide-react";
import { PageHistoryItem } from "@/types/history";

interface HistoryErrorModalProps {
  item: PageHistoryItem | null;
  onClose: () => void;
  formatStandardFbUid: (uid?: string | null) => string;
  formatDateTime: (dateStr?: string | null) => { date: string; time: string; full?: string };
  getVietnameseErrorMessage: (logDetail?: string | null) => string;
}

export default function HistoryErrorModal({
  item,
  onClose,
  formatStandardFbUid,
  formatDateTime,
  getVietnameseErrorMessage,
}: HistoryErrorModalProps) {
  const [mounted, setMounted] = useState<boolean>(false);
  const [copied, setCopied] = useState<boolean>(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  // Close on Escape key
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  if (!item || !mounted) return null;

  const isPartial = item.status === "PARTIAL";
  const { date, time } = formatDateTime(item.created_at);
  const vietnameseError = getVietnameseErrorMessage(item.log_detail);
  const creatorUid = formatStandardFbUid(item.creator_fb_uid);
  const adminUid = formatStandardFbUid(item.shared_admin_uid);

  const handleCopyLog = () => {
    if (!item.log_detail) return;
    navigator.clipboard.writeText(item.log_detail);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const modalContent = (
    <div
      className="fixed inset-0 z-[99999] flex items-center justify-center p-4 bg-black/75 backdrop-blur-md animate-fadeIn select-none w-screen h-screen"
      style={{ margin: 0, top: 0, left: 0, right: 0, bottom: 0 }}
      onClick={onClose}
    >
      {/* Centered Modal Card */}
      <div
        className="relative w-full max-w-[540px] rounded-[16px] bg-[#161C27] border border-white/10 shadow-[0px_25px_60px_rgba(0,0,0,0.8)] overflow-hidden flex flex-col z-10"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/10 bg-[#1A202B]/60">
          <div className="flex items-center gap-3">
            <div
              className={`w-[36px] h-[36px] rounded-[10px] flex items-center justify-center shrink-0 border ${
                isPartial
                  ? "bg-[#F59E0B]/15 text-[#F59E0B] border-[#F59E0B]/20"
                  : "bg-[#FFB4AB]/15 text-[#FFB4AB] border-[#FFB4AB]/20"
              }`}
            >
              <AlertTriangle className="w-[18px] h-[18px]" />
            </div>
            <div>
              <h3 className="font-vietnam font-bold text-[15px] text-[#DDE2F3]">
                {isPartial
                  ? "Chi tiết cảnh báo bán phần"
                  : "Chi tiết lỗi tạo trang"}
              </h3>
              <p className="font-inter text-[12px] text-[#8B90A0] truncate max-w-[320px]">
                {item.page_name}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-[32px] h-[32px] rounded-[8px] flex items-center justify-center text-[#8B90A0] hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
            title="Đóng (Esc)"
          >
            <X className="w-[16px] h-[16px]" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-5 space-y-4 font-inter text-[13px]">
          {/* Main Error Reason (Tiếng Việt) */}
          <div
            className={`p-3.5 rounded-[12px] border flex flex-col gap-1 ${
              isPartial
                ? "bg-[#F59E0B]/10 border-[#F59E0B]/20"
                : "bg-[#FFB4AB]/10 border-[#FFB4AB]/20"
            }`}
          >
            <span
              className={`font-semibold text-[11px] uppercase tracking-wider ${
                isPartial ? "text-[#F59E0B]" : "text-[#FFB4AB]"
              }`}
            >
              {isPartial ? "Ghi chú tiến trình:" : "Nguyên nhân lỗi:"}
            </span>
            <p className="font-medium text-[13px] leading-[20px] text-[#DDE2F3]">
              {vietnameseError}
            </p>
          </div>

          {/* Quick Info Grid */}
          <div className="grid grid-cols-2 gap-2.5 p-3 rounded-[10px] bg-[#0F141C] border border-white/5 text-[12px]">
            <div>
              <span className="text-[#8B90A0] block text-[11px]">Creator UID:</span>
              <span className="font-mono text-[#C1C6D6]">{creatorUid}</span>
            </div>
            <div>
              <span className="text-[#8B90A0] block text-[11px]">Admin UID:</span>
              <span className="font-mono text-[#C1C6D6]">{adminUid}</span>
            </div>
            <div>
              <span className="text-[#8B90A0] block text-[11px]">Thời gian:</span>
              <span className="text-[#DDE2F3]">
                {date} {time}
              </span>
            </div>
            <div>
              <span className="text-[#8B90A0] block text-[11px]">Trạng thái:</span>
              <span
                className={`font-semibold ${
                  isPartial ? "text-[#F59E0B]" : "text-[#FFB4AB]"
                }`}
              >
                {item.status === "SUCCESS"
                  ? "Thành công"
                  : item.status === "PARTIAL"
                  ? "Bán phần"
                  : "Thất bại"}
              </span>
            </div>
          </div>

          {/* Full Technical Log */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-[12px] font-semibold text-[#8B90A0]">
                Nhật ký lỗi hệ thống (Log):
              </span>
              <button
                type="button"
                onClick={handleCopyLog}
                className="flex items-center gap-1.5 px-2.5 py-1 rounded-[6px] bg-[#242A36] hover:bg-[#2F3541] text-[#DDE2F3] text-[11px] font-semibold transition-colors cursor-pointer"
              >
                {copied ? (
                  <>
                    <Check className="w-3 h-3 text-[#4EDEA3]" />
                    <span className="text-[#4EDEA3]">Đã chép</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3 h-3 text-[#8B90A0]" />
                    <span>Sao chép log</span>
                  </>
                )}
              </button>
            </div>
            <pre
              className={`p-3.5 rounded-[10px] bg-[#0B0F17] border border-white/5 font-mono text-[12px] leading-[18px] max-h-[160px] overflow-y-auto whitespace-pre-wrap break-all select-text ${
                isPartial ? "text-[#F59E0B]" : "text-[#FFB4AB]"
              }`}
            >
              {item.log_detail || "Không có thông tin chi tiết thêm."}
            </pre>
          </div>
        </div>
      </div>
    </div>
  );

  return createPortal(modalContent, document.body);
}
