"use client";

import React, { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  Clock,
  RefreshCw,
  Copy,
  Check,
  ExternalLink,
  MessageCircle,
  Send,
  ArrowLeft,
  LayoutDashboard,
  User as UserIcon,
  LogOut,
  AlertTriangle,
} from "lucide-react";
import { useToast } from "@/components/common/Alert";
import { clearAuthSession, getAuthToken, getAuthUser } from "@/lib/auth";
import { vpsApi } from "@/lib/api_client";
import { AuthEventData } from "@/types/auth";

export default function ExpiredAccountPage() {
  const router = useRouter();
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
            // Nếu đã được gia hạn thành công
            localStorage.setItem("user_status", "approved");
            toast.success("Bản quyền của bạn vẫn còn hiệu lực! Đang chuyển hướng...", "BẢN QUYỀN HỢP LỆ");
            setTimeout(() => {
              router.push("/dashboard");
            }, 800);
          }
        })
        .catch(() => {});
    }

    if (!user) return;

    // Lắng nghe Realtime SSE Event từ VPS Server
    const VPS_BASE = process.env.NEXT_PUBLIC_VPS_API_URL || "https://vps-license-server.onrender.com";
    const es = new EventSource(`${VPS_BASE}/api/v1/auth/events?username=${encodeURIComponent(user)}`);

    es.onmessage = (event) => {
      try {
        const data: AuthEventData = JSON.parse(event.data);
        if (data.action === "approved" || data.action === "extended" || data.action === "unbanned") {
          const newStatus = (data as any)?.status || (data as any)?.extra?.status || "approved";
          if (newStatus === "approved") {
            localStorage.setItem("user_status", "approved");
            toast.success(
              data.message || "Tài khoản của bạn đã được gia hạn thành công! Đang vào ứng dụng...",
              "GIA HẠN THÀNH CÔNG"
            );
            setTimeout(() => {
              router.push("/dashboard");
            }, 1000);
          }
        }
      } catch (e) {
        console.error("SSE parse error", e);
      }
    };

    return () => {
      es.close();
    };
  }, [router, toast]);

  const handleCopyPhone = () => {
    navigator.clipboard.writeText(rawZaloPhone);
    setCopiedPhone(true);
    toast.success("Đã sao chép số Zalo Hotline: " + zaloPhone, "SAO CHÉP THÀNH CÔNG");
    setTimeout(() => setCopiedPhone(false), 2000);
  };

  const handleCopyTele = () => {
    navigator.clipboard.writeText(telegramHandle);
    setCopiedTele(true);
    toast.success("Đã sao chép Telegram Tag: " + telegramHandle, "SAO CHÉP THÀNH CÔNG");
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
        toast.success("Tài khoản của bạn đã được gia hạn thành công! Đang vào ứng dụng...", "ĐÃ GIA HẠN");
        localStorage.setItem("user_status", "approved");
        setTimeout(() => {
          router.push("/dashboard");
        }, 1000);
        return;
      } else {
        toast.warning("Tài khoản vẫn chưa được gia hạn. Vui lòng liên hệ Admin để gia hạn gói cước.", "CHƯA GIA HẠN");
      }
    } catch {
      toast.error("Không thể kết nối tới máy chủ bản quyền VPS.", "LỖI KẾT NỐI");
    } finally {
      setTimeout(() => setRefreshing(false), 600);
    }
  };

  const handleLogout = () => {
    clearAuthSession(true);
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
    <div className="w-full min-h-screen lg:h-screen flex flex-col justify-between bg-[#0F141C] select-none font-jakarta text-white overflow-y-auto">
      {/* Top Header / Breadcrumb Bar */}
      <header className="h-14 bg-[#141A24] px-6 border-b border-[#232C3D] flex items-center justify-between flex-shrink-0 z-20">
        <div className="flex items-center gap-3">
          <div className="w-7 h-7 rounded-lg bg-[#FF8477]/20 border border-[#FF8477]/40 flex items-center justify-center">
            <Clock className="w-4 h-4 text-[#FF8477]" />
          </div>
          <span className="text-sm font-semibold text-[#DDE2F3] font-vietnam">
            Thông báo trạng thái bản quyền
          </span>
        </div>

        <div className="flex items-center gap-3">
          <Link
            href="/dashboard"
            className="px-3 py-1.5 rounded-lg bg-[#1B2230] hover:bg-[#252E42] text-xs font-medium text-[#C1C6D6] hover:text-white transition-all flex items-center gap-1.5 border border-[#2A3448]"
          >
            <LayoutDashboard className="w-3.5 h-3.5 text-[#ADC6FF]" />
            <span>Bảng điều khiển</span>
          </Link>
          <Link
            href="/profile"
            className="px-3 py-1.5 rounded-lg bg-[#1B2230] hover:bg-[#252E42] text-xs font-medium text-[#C1C6D6] hover:text-white transition-all flex items-center gap-1.5 border border-[#2A3448]"
          >
            <UserIcon className="w-3.5 h-3.5 text-[#ADC6FF]" />
            <span>Hồ sơ cá nhân</span>
          </Link>
          <button
            type="button"
            onClick={handleLogout}
            className="px-3 py-1.5 rounded-lg bg-[#2A1518] hover:bg-[#3D1A1F] text-xs font-medium text-[#FF8477] hover:text-white transition-all flex items-center gap-1.5 border border-[#501F25] cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Đăng xuất</span>
          </button>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="flex-1 flex flex-col items-center justify-center p-4 sm:p-6 lg:p-8 max-w-[860px] mx-auto w-full my-auto">
        <div className="w-full flex flex-col items-center text-center">
          {/* Circular Expired Clock Badge */}
          <div className="w-18 h-18 sm:w-20 sm:h-20 rounded-full bg-[#1C1619] border-2 border-[#54252B] flex items-center justify-center shadow-[0_0_25px_rgba(255,132,119,0.2)] relative flex-shrink-0">
            <div className="absolute inset-0 rounded-full border border-dashed border-[#FF8477]/40 animate-[spin_20s_linear_infinite]" />
            <Clock className="w-8 h-8 sm:w-9 sm:h-9 text-[#FF8477]" />
          </div>

          {/* Status Badge Pill */}
          <div className="mt-4 sm:mt-5 inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-[#2A1215] border border-[#5A1C22] text-xs font-bold tracking-wider text-[#FF8477] shadow-inner">
            <span className="w-2 h-2 rounded-full bg-[#FF8477] animate-pulse" />
            <span className="font-grotesk tracking-wider uppercase text-[11px] sm:text-xs">
              TRẠNG THÁI: HẾT HẠN BẢN QUYỀN
            </span>
          </div>

          {/* Header Title & Description */}
          <h1 className="font-vietnam font-bold text-2xl sm:text-3xl text-white tracking-tight mt-3 sm:mt-4">
            Tài khoản đã hết hạn bản quyền
          </h1>

          <p className="text-[#A4ADC0] text-xs sm:text-[13px] leading-relaxed max-w-xl mt-2.5 sm:mt-3 font-normal px-2 font-vietnam">
            Gói bản quyền của bạn đã kết thúc thời gian sử dụng. Các tính năng quản lý{" "}
            <span className="text-white font-medium">Tài khoản Facebook</span> và{" "}
            <span className="text-white font-medium">Tạo Fanpage tự động</span> hiện đang tạm khóa. Vui lòng liên hệ Quản trị viên để gia hạn và tiếp tục làm việc.
          </p>

          {/* User Account Details Info Box */}
          <div className="w-full max-w-lg mt-6 p-4 rounded-xl bg-[#161C27] border border-[#232C3D] flex items-center justify-between text-left">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-full bg-[#1F2636] flex items-center justify-center text-[#ADC6FF]">
                <UserIcon className="w-4 h-4" />
              </div>
              <div>
                <span className="text-[11px] font-semibold text-[#8C95A8] uppercase tracking-wider block font-inter">
                  Tài khoản người dùng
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
          <div className="w-full max-w-xl grid grid-cols-1 sm:grid-cols-2 gap-4 mt-6">
            {/* Zalo Support Card */}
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
                  Liên hệ gia hạn gói cước qua Zalo CSKH chính thức:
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
                  <span>{copiedPhone ? "Đã sao chép" : "Sao chép SĐT"}</span>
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

            {/* Telegram Support Card */}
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
                  Hỗ trợ kỹ thuật & tiếp nhận gia hạn qua Telegram:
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
                  <span>{copiedTele ? "Đã sao chép" : "Sao chép Tag"}</span>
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
        </div>
      </main>

      {/* Fixed Bottom Footer Bar */}
      <footer className="h-14 sm:h-16 bg-[#141A24] px-4 sm:px-8 border-t border-[#232C3D] flex flex-col sm:flex-row items-center justify-between gap-3 flex-shrink-0 z-20 sticky bottom-0 w-full shadow-lg">
        {/* System Status Indicator */}
        <div className="flex items-center gap-2.5 text-xs text-[#8C95A8]">
          <span className="w-2.5 h-2.5 rounded-full bg-[#FF8477] shadow-[0_0_8px_rgba(255,132,119,0.8)] flex-shrink-0" />
          <span className="text-[#C1C6D6] font-medium text-xs font-vietnam">
            Hệ thống tự động đồng bộ khi Quản trị viên kích hoạt gia hạn
          </span>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center gap-3">
          <Link
            href="/dashboard"
            className="h-10 px-4 rounded-xl bg-[#1B2230] hover:bg-[#252E42] text-white border border-[#2A3448] text-xs font-semibold tracking-wide transition-all flex items-center gap-2 active:scale-[0.98] cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5 text-[#ADC6FF]" />
            <span>Về Bảng điều khiển</span>
          </Link>

          <button
            type="button"
            onClick={handleManualRefresh}
            disabled={refreshing}
            className="h-10 px-5 rounded-xl bg-gradient-to-r from-[#2F80ED] to-[#00D2FF] hover:brightness-110 active:scale-[0.98] text-slate-950 font-bold text-xs tracking-wide transition-all shadow-[0_0_20px_rgba(0,210,255,0.35)] flex items-center gap-2 disabled:opacity-60 cursor-pointer"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 text-slate-950 transition-transform duration-500 ease-in-out ${
                refreshing ? "animate-spin" : ""
              }`}
            />
            <span>Kiểm tra gia hạn</span>
          </button>
        </div>
      </footer>
    </div>
  );
}
