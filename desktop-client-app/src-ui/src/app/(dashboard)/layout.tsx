"use client";

import React, { useEffect, useState } from "react";
import { useRouter, usePathname } from "next/navigation";
import { Loader2 } from "lucide-react";
import Sidebar from "@/components/layouts/Sidebar";
import { isTokenValid, clearAuthSession, getAuthToken, getAuthUser } from "@/lib/auth";
import { vpsApi } from "@/lib/api_client";
import { AuthEventData } from "@/types/auth";
import { useToast } from "@/components/common/Alert";

export default function DesktopDashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const toast = useToast();
  const [isAuthenticated, setIsAuthenticated] = useState<boolean | null>(null);

  useEffect(() => {
    // 1. Strict Auth Guard check: Verifies token existence and JWT validity immediately
    const token = getAuthToken();
    const user = getAuthUser();

    if (!token || !user || !isTokenValid(token)) {
      setIsAuthenticated(false);
      clearAuthSession(true);
      return;
    }

    // 2. Server-side token verification with VPS server
    let isMounted = true;
    vpsApi
      .getMyProfile(user, token)
      .then((profile) => {
        if (!isMounted) return;
        if (profile.status === "pending") {
          localStorage.setItem("pending_username", user);
          clearAuthSession(false);
          window.location.replace("/pending");
        } else if (profile.status === "rejected") {
          localStorage.setItem("rejected_username", user);
          clearAuthSession(false);
          window.location.replace("/rejected");
        } else if (profile.status === "banned" || profile.status === "locked") {
          localStorage.setItem("locked_username", user);
          clearAuthSession(false);
          window.location.replace("/lock-account");
        } else if (!profile.hwid || !profile.hwid.trim()) {
          // Khi cột HWID là null/rỗng -> Đăng xuất người dùng về màn hình đăng nhập
          toast.warning(
            "Tài khoản chưa được liên kết thiết bị hoặc mã HWID đã được đặt lại. Vui lòng đăng nhập lại!",
            "YÊU CẦU ĐĂNG NHẬP LẠI",
            5000
          );
          clearAuthSession(false);
          setTimeout(() => {
            window.location.replace("/login");
          }, 300);
        } else {
          setIsAuthenticated(true);
          const isExpired = profile.status === "expired" || (profile.expired_at && new Date(profile.expired_at).getTime() < Date.now());
          if (isExpired) {
            localStorage.setItem("user_status", "expired");
          } else {
            localStorage.setItem("user_status", profile.status || "approved");
          }
        }
      })
      .catch((err) => {
        if (!isMounted) return;
        const errMsg = String(err?.message || "");
        if (errMsg.includes("ACCOUNT_PENDING") || errMsg.toLowerCase().includes("pending") || errMsg.toLowerCase().includes("chờ duyệt")) {
          localStorage.setItem("pending_username", user);
          clearAuthSession(false);
          window.location.replace("/pending");
        } else if (errMsg.includes("ACCOUNT_REJECTED") || errMsg.toLowerCase().includes("từ chối")) {
          localStorage.setItem("rejected_username", user);
          clearAuthSession(false);
          window.location.replace("/rejected");
        } else if (errMsg.includes("ACCOUNT_BANNED") || errMsg.toLowerCase().includes("bị khóa")) {
          localStorage.setItem("locked_username", user);
          clearAuthSession(false);
          window.location.replace("/lock-account");
        } else if (errMsg.includes("401") || errMsg.includes("Unauthorized") || errMsg.includes("Không tìm thấy người dùng") || errMsg.includes("404")) {
          clearAuthSession(true);
          window.location.replace("/login");
        } else {
          // If offline/network issue, still permit based on valid local token
          setIsAuthenticated(true);
        }
      });

    // 3. Back-Forward Cache (bfcache) & History Navigation Protection
    const handlePageShow = (event: PageTransitionEvent) => {
      const currentToken = getAuthToken();
      if (!isTokenValid(currentToken)) {
        clearAuthSession(true);
      }
    };

    const handlePopState = () => {
      const currentToken = getAuthToken();
      if (!isTokenValid(currentToken)) {
        clearAuthSession(true);
      }
    };

    const handleRevokedSession = () => clearAuthSession(true);

    window.addEventListener("pageshow", handlePageShow);
    window.addEventListener("popstate", handlePopState);
    window.addEventListener("auth_session_revoked", handleRevokedSession);

    // 4. Realtime SSE Event Connection with VPS Server
    const VPS_BASE = process.env.NEXT_PUBLIC_VPS_API_URL || "https://vps-license-server.onrender.com";
    const es = new EventSource(`${VPS_BASE}/api/v1/auth/events?username=${encodeURIComponent(user)}`);

    es.onmessage = (event) => {
      try {
        const data: AuthEventData = JSON.parse(event.data);
        if (!data.action || data.action === "ping" || data.action === "connected") return;

        // Dispatch global event for Notification Page and other listeners
        if (typeof window !== "undefined") {
          window.dispatchEvent(new CustomEvent("vps_realtime_event", { detail: data }));
        }

        const newStatus = (data as any)?.status || (data as any)?.extra?.status;

        if (data.action === "password_reset") {
          toast.warning(
            data.message || "Mật khẩu tài khoản đã được thay đổi. Vui lòng đăng nhập lại bằng mật khẩu mới.",
            "YÊU CẦU ĐĂNG NHẬP LẠI",
            5000
          );
          clearAuthSession(false);
          setTimeout(() => window.location.replace("/login"), 300);
        } else if (data.action === "hwid_reset" || (data as any)?.extra?.hwid === null) {
          toast.warning(
            data.message || "Mã máy HWID của bạn đã được đặt lại bởi Admin. Vui lòng đăng nhập lại để liên kết thiết bị mới!",
            "RESET HWID THÀNH CÔNG",
            6000
          );
          clearAuthSession(false);
          setTimeout(() => window.location.replace("/login"), 300);
        } else if (data.action === "pending" || newStatus === "pending") {
          toast.info(
            data.message || "Tài khoản của bạn đã được chuyển về trạng thái CHỜ DUYỆT bởi Quản trị viên!",
            "TÀI KHOẢN CHỜ DUYỆT",
            6000
          );
          localStorage.setItem("pending_username", user);
          clearAuthSession(false);
          setTimeout(() => {
            window.location.replace("/pending");
          }, 2000);
        } else if (data.action === "rejected" || newStatus === "rejected") {
          toast.error(
            data.message || "Tài khoản của bạn đã bị TỪ CHỐI duyệt bởi Quản trị viên hệ thống!",
            "TÀI KHOẢN BỊ TỪ CHỐI",
            6000
          );
          localStorage.setItem("rejected_username", user);
          clearAuthSession(false);
          setTimeout(() => {
            window.location.replace("/rejected");
          }, 2000);
        } else if (
          data.action === "banned" ||
          data.action === "deleted" ||
          newStatus === "banned" ||
          newStatus === "locked"
        ) {
          toast.error(
            data.message || "Tài khoản của bạn đã bị KHÓA bởi Quản trị viên hệ thống!",
            "TÀI KHOẢN BỊ KHÓA",
            6000
          );
          localStorage.setItem("locked_username", user);
          clearAuthSession(false);
          setTimeout(() => {
            window.location.replace("/lock-account");
          }, 2000);
        } else if (data.action === "expired" || newStatus === "expired") {
          localStorage.setItem("user_status", "expired");
          toast.warning(
            data.message || "Tài khoản của bạn đã hết hạn bản quyền! Vui lòng liên hệ Quản trị viên để gia hạn.",
            "BẢN QUYỀN HẾT HẠN",
            6000
          );
        } else if (data.action === "approved" || data.action === "extended") {
          const s = newStatus || "approved";
          localStorage.setItem("user_status", s);
          toast.success(
            data.message || "Tài khoản của bạn đã được gia hạn thành công!",
            "BẢN QUYỀN HỆ THỐNG",
            5000
          );
        } else if (
          data.action === "unbanned" ||
          data.action === "updated"
        ) {
          if (newStatus) {
            localStorage.setItem("user_status", newStatus);
          }
          toast.info(
            data.message || "Tài khoản của bạn đã được cập nhật bởi Admin!",
            "THÔNG BÁO HỆ THỐNG",
            5000
          );
        } else if (data.message) {
          toast.info(data.message, "THÔNG BÁO TỪ HỆ THỐNG", 4500);
        }

      } catch (e) {
        console.error("VPS Realtime Event parse error", e);
      }
    };

    // 5. Desktop App Hardening: Intercept accidental F5 and Ctrl+R / Cmd+R in desktop window
    const handleKeyDown = (e: KeyboardEvent) => {
      const isReloadKey =
        e.key === "F5" ||
        ((e.ctrlKey || e.metaKey) && (e.key === "r" || e.key === "R"));
      if (isReloadKey) {
        if (typeof window !== "undefined" && ((window as any).__TAURI__ || process.env.NODE_ENV === "production")) {
          e.preventDefault();
        }
      }
    };
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      isMounted = false;
      window.removeEventListener("pageshow", handlePageShow);
      window.removeEventListener("popstate", handlePopState);
      window.removeEventListener("auth_session_revoked", handleRevokedSession);
      window.removeEventListener("keydown", handleKeyDown);
      es.close();
    };
  }, [router, toast]);

  // If not authenticated or checking token, render a secure dark loading screen
  if (isAuthenticated === null || !isAuthenticated) {
    return (
      <div className="min-h-screen w-screen flex flex-col items-center justify-center bg-[#0D1117] text-white select-none">
        <div className="flex flex-col items-center gap-4">
          <div className="w-14 h-14 rounded-2xl flex items-center justify-center relative shrink-0 shadow-2xl bg-brand-logo">
            <span className="text-[26px] font-bold leading-none text-[#080E19] font-vietnam">
              f
            </span>
          </div>
          <div className="flex items-center gap-2.5 text-[#C1C6D6] text-sm font-inter">
            <Loader2 className="w-4 h-4 animate-spin text-[#4B8EFF]" />
            <span>Đang kiểm tra quyền truy cập...</span>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen w-full flex flex-row relative select-none bg-[#282A2C]">
      {/* Left Sidebar (256px cố định chiều cao full màn hình) */}
      <Sidebar className="h-screen sticky top-0" />

      {/* Right Main Section (Tràn full toàn màn hình, cuộn độc lập) */}
      <main className="flex-1 min-h-screen p-6 lg:p-8 overflow-y-auto bg-dashboard-main">
        <div className="w-full max-w-7xl mx-auto">{children}</div>
      </main>
    </div>
  );
}
