"use client";

import React, { useState, useEffect } from "react";
import { localApi, vpsApi } from "@/lib/api_client";
import { getAuthToken, getAuthUser } from "@/lib/auth";
import { User, ShieldCheck, Cpu, Clock, RefreshCw, X, PhoneCall, Send, AlertCircle } from "lucide-react";

interface Props {
  isOpen: boolean;
  onClose: () => void;
}

export default function MyAccountModal({ isOpen, onClose }: Props) {
  const [username, setUsername] = useState("");
  const [hwid, setHwid] = useState("");
  const [licenseStatus, setLicenseStatus] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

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

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="bg-[#161b22] border border-[#30363d] rounded-2xl p-6 w-full max-w-md shadow-2xl relative">
        <button onClick={onClose} className="absolute top-4 right-4 text-gray-400 hover:text-white">
          <X className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-3 mb-5">
          <div className="p-2.5 rounded-xl bg-gradient-to-tr from-blue-600 to-indigo-600 text-white shadow-lg shadow-blue-500/20">
            <User className="w-6 h-6" />
          </div>
          <div>
            <h3 className="font-extrabold text-lg text-white">Tài Khoản Của Tôi</h3>
            <p className="text-xs text-gray-400">Thông tin bản quyền phần mềm & HWID máy trạm</p>
          </div>
        </div>

        {error && (
          <div className="mb-4 p-3 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-400 text-xs">
            {error}
          </div>
        )}

        <div className="space-y-3.5 text-xs">
          <div className="p-3 bg-[#0d1117] border border-[#21262d] rounded-xl space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-gray-400 font-medium">Tên Tài Khoản:</span>
              <span className="font-extrabold text-white text-sm">{username}</span>
            </div>

            <div className="flex items-center justify-between">
              <span className="text-gray-400 font-medium flex items-center gap-1">
                <Cpu className="w-3.5 h-3.5 text-emerald-400" /> HWID Máy Trạm:
              </span>
              <span className="font-mono text-[10px] text-emerald-400 truncate max-w-[180px] bg-emerald-950/30 px-2 py-0.5 rounded border border-emerald-800/40">
                {hwid || "Đang lấy..."}
              </span>
            </div>
          </div>

          <div className="p-3.5 bg-[#0d1117] border border-[#21262d] rounded-xl space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-gray-400 font-medium flex items-center gap-1">
                <ShieldCheck className="w-3.5 h-3.5 text-blue-400" /> Trạng Thái Bản Quyền:
              </span>
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                Active / Đã Kích Hoạt
              </span>
            </div>

            <div className="flex items-center justify-between">
              <span className="text-gray-400 font-medium flex items-center gap-1">
                <Clock className="w-3.5 h-3.5 text-purple-400" /> Hạn Sử Dụng:
              </span>
              <span className="font-bold text-gray-200">
                {licenseStatus?.expired_at ? new Date(licenseStatus.expired_at).toLocaleDateString("vi-VN") : "Bản quyền vĩnh viễn"}
              </span>
            </div>

            {licenseStatus?.days_remaining !== undefined && (
              <div className="flex items-center justify-between pt-1 border-t border-gray-800">
                <span className="text-gray-400 font-medium">Số Ngày Còn Lại:</span>
                <span className="font-extrabold text-emerald-400 text-sm">{licenseStatus.days_remaining} Ngày</span>
              </div>
            )}
          </div>

          {/* Support Contacts */}
          <div className="p-3 bg-[#0d1117] border border-[#21262d] rounded-xl text-gray-400 space-y-1.5">
            <div className="text-[11px] font-semibold text-gray-300">Liên hệ gia hạn hoặc đổi máy trạm (HWID):</div>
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

        <div className="mt-5 flex items-center justify-between pt-2">
          <button
            onClick={checkLicense}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-gray-800 hover:bg-gray-700 text-gray-300 text-xs font-semibold border border-gray-700 transition-colors"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
            <span>Kiểm Tra Lại</span>
          </button>

          <button
            onClick={onClose}
            className="px-5 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold shadow-lg shadow-blue-600/20"
          >
            Đóng
          </button>
        </div>
      </div>
    </div>
  );
}
