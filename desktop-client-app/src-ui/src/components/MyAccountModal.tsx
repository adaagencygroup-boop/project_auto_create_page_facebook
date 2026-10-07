"use client";

import React, { useState, useEffect } from "react";
import { createPortal } from "react-dom";
import { localApi, vpsApi } from "@/lib/api_client";
import { getAuthToken, getAuthUser } from "@/lib/auth";
import { User, ShieldCheck, Cpu, Clock, RefreshCw, X, PhoneCall, Send } from "lucide-react";

interface Props {
  isOpen: boolean;
  onClose: () => void;
}

export default function MyAccountModal({ isOpen, onClose }: Props) {
  const [mounted, setMounted] = useState(false);
  const [username, setUsername] = useState("");
  const [hwid, setHwid] = useState(() => localApi.getCachedHwid());
  const [licenseStatus, setLicenseStatus] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    setMounted(true);
  }, []);

  const checkLicense = async () => {
    setLoading(true);
    setError("");
    const storedUser = getAuthUser() || "User";
    setUsername(storedUser);

    try {
      const hwidData = await localApi.getHwid();
      setHwid(hwidData.hwid);

      const token = getAuthToken();
      if (token) {
        const statusData = await vpsApi.heartbeat(token, hwidData.hwid);
        setLicenseStatus(statusData);
      }
    } catch (e: any) {
      setError(e.message || "Không thể tải thông tin bản quyền từ máy chủ VPS");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      checkLicense();
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !loading) {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, loading, onClose]);

  if (!isOpen || !mounted) return null;

  const modalContent = (
    <div
      className="fixed inset-0 z-[99999] flex items-center justify-center p-3 sm:p-5 bg-black/80 backdrop-blur-md animate-fadeIn select-none w-screen h-screen overflow-y-auto"
      style={{ top: 0, left: 0, right: 0, bottom: 0, margin: 0 }}
      onClick={(e) => {
        if (e.target === e.currentTarget && !loading) onClose();
      }}
    >
      <div
        className="bg-[#101725] border border-[#293448] rounded-[20px] p-6 w-full max-w-md shadow-2xl relative font-inter animate-scaleUp"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          onClick={onClose}
          disabled={loading}
          aria-label="Đóng"
          className="absolute top-5 right-5 flex h-8 w-8 items-center justify-center rounded-xl bg-[#202936] text-[#B9C2D2] transition hover:bg-[#293547] hover:text-white cursor-pointer disabled:opacity-50"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="flex items-center gap-3 mb-5 pr-8">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[12px] bg-[#14233D]/70 border border-[#1E3A66]/70 text-[#7BD0FF] shadow-inner">
            <User className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-[18px] font-bold text-[#DDE2F3] leading-[26px] font-vietnam">Tài Khoản Của Tôi</h3>
            <p className="text-[13px] font-normal text-[#C1C6D6] mt-0.5 leading-[20px] font-vietnam">Thông tin bản quyền phần mềm & HWID máy trạm</p>
          </div>
        </div>

        {error && (
          <div className="mb-4 p-3 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-400 text-xs">
            {error}
          </div>
        )}

        <div className="space-y-3 text-xs">
          <div className="p-3 bg-[#0E1522] border border-[#263043] rounded-xl space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[#8B90A0] font-medium">Tên Tài Khoản:</span>
              <span className="font-bold text-white text-sm">{username}</span>
            </div>

            <div className="flex items-center justify-between">
              <span className="text-[#8B90A0] font-medium flex items-center gap-1">
                <Cpu className="w-3.5 h-3.5 text-emerald-400" /> HWID Máy Trạm:
              </span>
              <span className="font-mono text-[10px] text-emerald-400 truncate max-w-[180px] bg-emerald-950/30 px-2 py-0.5 rounded border border-emerald-800/40">
                {hwid || "Đang lấy..."}
              </span>
            </div>
          </div>

          <div className="p-3 bg-[#0E1522] border border-[#263043] rounded-xl space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[#8B90A0] font-medium flex items-center gap-1">
                <ShieldCheck className="w-3.5 h-3.5 text-blue-400" /> Trạng Thái Bản Quyền:
              </span>
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                Active / Đã Kích Hoạt
              </span>
            </div>

            <div className="flex items-center justify-between">
              <span className="text-[#8B90A0] font-medium flex items-center gap-1">
                <Clock className="w-3.5 h-3.5 text-purple-400" /> Hạn Sử Dụng:
              </span>
              <span className="font-bold text-[#DDE2F3]">
                {licenseStatus?.expired_at ? new Date(licenseStatus.expired_at).toLocaleDateString("vi-VN") : "Bản quyền vĩnh viễn"}
              </span>
            </div>

            {licenseStatus?.days_remaining !== undefined && (
              <div className="flex items-center justify-between pt-1 border-t border-[#263043]">
                <span className="text-[#8B90A0] font-medium">Số Ngày Còn Lại:</span>
                <span className="font-bold text-emerald-400 text-sm">{licenseStatus.days_remaining} Ngày</span>
              </div>
            )}
          </div>

          {/* Support Contacts */}
          <div className="p-3 bg-[#0E1522] border border-[#263043] rounded-xl text-[#8B90A0] space-y-1.5">
            <div className="text-[11px] font-semibold text-[#CBD3E3]">Liên hệ gia hạn hoặc đổi máy trạm (HWID):</div>
            <div className="flex items-center justify-between text-[11px]">
              <span className="flex items-center gap-1 text-blue-400">
                <PhoneCall className="w-3 h-3" /> Zalo / Hotline:
              </span>
              <span className="font-mono text-white font-bold">0988.xxx.xxx</span>
            </div>
            <div className="flex items-center justify-between text-[11px]">
              <span className="flex items-center gap-1 text-cyan-400">
                <Send className="w-3 h-3" /> Telegram:
              </span>
              <span className="font-mono text-white font-bold">@admin_fbpage</span>
            </div>
          </div>
        </div>

        <div className="mt-5 flex items-center justify-between pt-3 border-t border-[#263043]">
          <button
            onClick={checkLicense}
            className="flex h-[36px] items-center gap-1.5 px-3.5 rounded-[12px] bg-[#1A202B] hover:bg-[#242A36] text-[#C1C6D6] hover:text-white text-xs font-semibold border border-white/5 transition-colors cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
            <span>Kiểm Tra Lại</span>
          </button>

          <button
            onClick={onClose}
            className="h-[36px] px-5 rounded-[12px] bg-[#4B8EFF] hover:bg-[#3D7BE6] text-white text-xs font-bold shadow-lg shadow-[#4B8EFF]/25 transition cursor-pointer"
          >
            Đóng
          </button>
        </div>
      </div>
    </div>
  );

  return typeof document !== "undefined" ? createPortal(modalContent, document.body) : null;
}
