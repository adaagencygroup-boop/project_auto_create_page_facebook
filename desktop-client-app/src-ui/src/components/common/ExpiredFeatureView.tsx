"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import {
  Clock,
  RefreshCw,
  Copy,
  Check,
  ExternalLink,
  MessageCircle,
  Send,
  User as UserIcon,
  ShieldAlert,
  Calendar,
  Lock,
} from "lucide-react";
import { useToast } from "@/components/common/Alert";
import { getAuthUser, getAuthToken } from "@/lib/auth";
import { vpsApi } from "@/lib/api_client";
import { AuthEventData } from "@/types/auth";

export interface ExpiredFeatureViewProps {
  featureName?: string;
  onRenewed?: () => void;
}

export default function ExpiredFeatureView({
  featureName = "Tính năng này",
  onRenewed,
}: ExpiredFeatureViewProps) {
  const toast = useToast();
  const [username, setUsername] = useState<string>("");
  const [expiredAt, setExpiredAt] = useState<string>("");
  const [copiedPhone, setCopiedPhone] = useState(false);
  const [copiedTele, setCopiedTele] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const zaloPhone = "0988.888.247";
  const rawZaloPhone = "0988888247";
  const telegramHandle = "@admin_support";

  useEffect(() => {
    const user = getAuthUser() || localStorage.getItem("username") || "";
    const token = getAuthToken();
    setUsername(user);

    if (user && token) {
      vpsApi
        .getMyProfile(user, token)
        .then((profile) => {
          if (profile.expired_at) {
            setExpiredAt(profile.expired_at);
          }
          if (profile.status === "approved") {
            localStorage.setItem("user_status", "approved");
            if (onRenewed) onRenewed();
          }
        })
        .catch(() => {});
    }

    if (!user) return;

    // Listen to realtime VPS event dispatched by layout.tsx
    const handleVpsEvent = (event: Event) => {
      const customEvent = event as CustomEvent<AuthEventData>;
      const data = customEvent.detail;
      if (!data) return;

      const newStatus = (data as any)?.status || (data as any)?.extra?.status;
      if (
        data.action === "approved" ||
        data.action === "unbanned" ||
        (data.action === "extended" && newStatus !== "expired") ||
        newStatus === "approved"
      ) {
        localStorage.setItem("user_status", "approved");
        if (onRenewed) onRenewed();
      }
    };

    window.addEventListener("vps_realtime_event", handleVpsEvent);
    return () => {
      window.removeEventListener("vps_realtime_event", handleVpsEvent);
    };
  }, [onRenewed]);

  const handleCopyPhone = () => {
    navigator.clipboard.writeText(rawZaloPhone);
    setCopiedPhone(true);
    toast.success("Đã sao chép số Zalo CSKH: " + zaloPhone, "SAO CHÉP THÀNH CÔNG");
    setTimeout(() => setCopiedPhone(false), 2000);
  };

  const handleCopyTele = () => {
    navigator.clipboard.writeText(telegramHandle);
    setCopiedTele(true);
    toast.success("Đã sao chép Telegram CSKH: " + telegramHandle, "SAO CHÉP THÀNH CÔNG");
    setTimeout(() => setCopiedTele(false), 2000);
  };

  const handleManualRefresh = async () => {
    setRefreshing(true);
    const user = username || getAuthUser() || "";
    const token = getAuthToken();

    if (!user) {
      toast.info("Không tìm thấy thông tin tài khoản cần kiểm tra.", "KIỂM TRA");
      setRefreshing(false);
      return;
    }

    try {
      const profile = await vpsApi.getMyProfile(user, token || undefined);
      if (profile.status === "approved") {
        toast.success("Tài khoản của bạn đã được gia hạn thành công!", "ĐÃ GIA HẠN");
        localStorage.setItem("user_status", "approved");
        if (onRenewed) onRenewed();
      } else {
        toast.warning("Tài khoản vẫn chưa được gia hạn. Vui lòng liên hệ Admin để gia hạn gói cước.", "CHƯA GIA HẠN");
      }
    } catch {
      toast.error("Không thể kết nối tới máy chủ bản quyền VPS.", "LỖI KẾT NỐI");
    } finally {
      setTimeout(() => setRefreshing(false), 600);
    }
  };

  const formatExpiryDate = (dateStr: string) => {
    if (!dateStr) return "Chưa xác định";
    try {
      const d = new Date(dateStr);
      return d.toLocaleDateString("vi-VN", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
      });
    } catch {
      return dateStr;
    }
  };

  return (
    <div className="w-full flex flex-col items-center justify-center py-6 px-4 font-jakarta select-none">
      <div className="w-full max-w-2xl flex flex-col items-center text-center">
        {/* Circular Expired Clock Badge */}
        <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-[#1C1619] border-2 border-[#54252B] flex items-center justify-center shadow-[0_0_30px_rgba(255,132,119,0.25)] relative flex-shrink-0">
          <div className="absolute inset-0 rounded-2xl border border-dashed border-[#FF8477]/40 animate-[spin_24s_linear_infinite]" />
          <Clock className="w-8 h-8 sm:w-9 sm:h-9 text-[#FF8477]" />
        </div>

        {/* Status Badge Pill */}
        <div className="mt-5 inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#2A1215] border border-[#5A1C22] text-xs font-bold tracking-wider text-[#FF8477] shadow-inner">
          <span className="w-2 h-2 rounded-full bg-[#FF8477] animate-pulse" />
          <span className="font-grotesk tracking-wider uppercase text-[11px] sm:text-xs">
            BẢN QUYỀN HẾT HẠN
          </span>
        </div>

        {/* Title & Description */}
        <h1 className="font-vietnam font-bold text-2xl sm:text-3xl text-white tracking-tight mt-3">
          Tạm khóa {featureName}
        </h1>

        <p className="text-[#A4ADC0] text-xs sm:text-[13px] leading-relaxed max-w-xl mt-2 font-normal font-vietnam">
          Gói bản quyền của bạn đã hết thời hạn sử dụng. Để tiếp tục sử dụng tính năng{" "}
          <span className="text-white font-medium">{featureName}</span>, vui lòng liên hệ Quản trị viên để gia hạn gói cước.
        </p>

        {/* Account Details Box */}
        <div className="w-full mt-6 p-4 rounded-xl bg-[#161C27] border border-[#232C3D] flex items-center justify-between text-left shadow-md">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-full bg-[#1F2636] flex items-center justify-center text-[#ADC6FF]">
              <UserIcon className="w-4 h-4" />
            </div>
            <div>
              <span className="text-[11px] font-semibold text-[#8C95A8] uppercase tracking-wider block font-inter">
                Tài khoản
              </span>
              <span className="text-sm font-bold text-white font-vietnam">
                {username || "Người dùng"}
              </span>
            </div>
          </div>

          <div className="text-right">
            <span className="text-[11px] font-semibold text-[#8C95A8] uppercase tracking-wider block font-inter">
              Ngày hết hạn
            </span>
            <span className="text-xs font-semibold text-[#FF8477] font-inter">
              {formatExpiryDate(expiredAt)}
            </span>
          </div>
        </div>

        {/* Support Contact Cards */}
        <div className="w-full grid grid-cols-1 sm:grid-cols-2 gap-4 mt-5">
          {/* Zalo Card */}
          <div className="p-4 rounded-xl bg-[#141A26] border border-[#232C3D] hover:border-[#384863] transition-all text-left flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="w-7 h-7 rounded-lg bg-[#0068FF]/20 flex items-center justify-center text-[#0068FF]">
                    <MessageCircle className="w-4 h-4" />
                  </div>
                  <span className="text-xs font-bold text-white font-vietnam">Zalo Hotline</span>
                </div>
                <span className="text-[10px] px-2 py-0.5 rounded bg-[#0068FF]/20 text-[#60A5FA] font-medium font-inter">
                  Hỗ trợ nhanh
                </span>
              </div>
              <p className="text-xs text-[#8C95A8] mt-2 font-vietnam">
                Liên hệ gia hạn qua Zalo chính thức:
              </p>
              <p className="text-sm font-bold text-[#DDE2F3] mt-1 font-mono tracking-wide">
                {zaloPhone}
              </p>
            </div>

            <div className="flex items-center gap-2 mt-4 pt-3 border-t border-[#232C3D]">
              <button
                type="button"
                onClick={handleCopyPhone}
                className="flex-1 py-1.5 px-3 rounded-lg bg-[#1D2536] hover:bg-[#28344D] text-xs font-medium text-white transition-all flex items-center justify-center gap-1.5 border border-[#303E57] cursor-pointer"
              >
                {copiedPhone ? <Check className="w-3.5 h-3.5 text-[#4EDEA3]" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedPhone ? "Đã chép" : "Sao chép SĐT"}</span>
              </button>
              <a
                href={`https://zalo.me/${rawZaloPhone}`}
                target="_blank"
                rel="noreferrer"
                className="py-1.5 px-3 rounded-lg bg-[#0068FF] hover:bg-[#0057D9] text-xs font-bold text-white transition-all flex items-center justify-center gap-1 shadow-sm"
              >
                <span>Mở Zalo</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>
          </div>

          {/* Telegram Card */}
          <div className="p-4 rounded-xl bg-[#141A26] border border-[#232C3D] hover:border-[#384863] transition-all text-left flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="w-7 h-7 rounded-lg bg-[#229ED9]/20 flex items-center justify-center text-[#229ED9]">
                    <Send className="w-4 h-4" />
                  </div>
                  <span className="text-xs font-bold text-white font-vietnam">Telegram</span>
                </div>
                <span className="text-[10px] px-2 py-0.5 rounded bg-[#229ED9]/20 text-[#38BDF8] font-medium font-inter">
                  24/7
                </span>
              </div>
              <p className="text-xs text-[#8C95A8] mt-2 font-vietnam">
                Tiếp nhận hỗ trợ qua Telegram CSKH:
              </p>
              <p className="text-sm font-bold text-[#DDE2F3] mt-1 font-mono tracking-wide">
                {telegramHandle}
              </p>
            </div>

            <div className="flex items-center gap-2 mt-4 pt-3 border-t border-[#232C3D]">
              <button
                type="button"
                onClick={handleCopyTele}
                className="flex-1 py-1.5 px-3 rounded-lg bg-[#1D2536] hover:bg-[#28344D] text-xs font-medium text-white transition-all flex items-center justify-center gap-1.5 border border-[#303E57] cursor-pointer"
              >
                {copiedTele ? <Check className="w-3.5 h-3.5 text-[#4EDEA3]" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedTele ? "Đã chép" : "Sao chép Tag"}</span>
              </button>
              <a
                href={`https://t.me/${telegramHandle.replace("@", "")}`}
                target="_blank"
                rel="noreferrer"
                className="py-1.5 px-3 rounded-lg bg-[#229ED9] hover:bg-[#1D8AC0] text-xs font-bold text-white transition-all flex items-center justify-center gap-1 shadow-sm"
              >
                <span>Mở Telegram</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>
          </div>
        </div>

        {/* Action Button: Kiểm tra gia hạn */}
        <div className="mt-6 flex items-center gap-3">
          <button
            type="button"
            onClick={handleManualRefresh}
            disabled={refreshing}
            className="h-10 px-6 rounded-xl bg-gradient-to-r from-[#2F80ED] to-[#00D2FF] hover:brightness-110 active:scale-[0.98] text-slate-950 font-bold text-xs tracking-wide transition-all shadow-[0_0_20px_rgba(0,210,255,0.3)] flex items-center gap-2 disabled:opacity-60 cursor-pointer"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 text-slate-950 transition-transform duration-500 ease-in-out ${
                refreshing ? "animate-spin" : ""
              }`}
            />
            <span>Kiểm tra lại trạng thái gia hạn</span>
          </button>

          <Link
            href="/profile"
            className="h-10 px-5 rounded-xl bg-[#1B2230] hover:bg-[#252E42] text-white border border-[#2A3448] text-xs font-semibold tracking-wide transition-all flex items-center gap-2 active:scale-[0.98] cursor-pointer"
          >
            <UserIcon className="w-3.5 h-3.5 text-[#ADC6FF]" />
            <span>Xem Hồ sơ cá nhân</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
