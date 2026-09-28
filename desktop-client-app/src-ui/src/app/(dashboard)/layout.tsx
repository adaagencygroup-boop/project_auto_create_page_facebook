"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, CheckCircle2, Loader2 } from "lucide-react";
import Sidebar from "@/components/layouts/Sidebar";
import { isTokenValid, clearAuthSession, getAuthToken, getAuthUser } from "@/lib/auth";
import { vpsApi } from "@/lib/api_client";
import { AuthEventData } from "@/types/auth";

export default function DesktopDashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const router = useRouter();
  const [isAuthenticated, setIsAuthenticated] = useState<boolean | null>(null);
  const [realtimeNotification, setRealtimeNotification] = useState<{
    message: string;
    type: "info" | "warning" | "error";
  } | null>(null);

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
        if (profile.status === "banned" || profile.status === "rejected" || profile.status === "locked") {
          clearAuthSession(true);
        } else {
          setIsAuthenticated(true);
        }
      })
      .catch((err) => {
        if (!isMounted) return;
        // If 401 Unauthorized or invalid token error
        const errMsg = String(err?.message || "");
        if (errMsg.includes("401") || errMsg.includes("Unauthorized") || errMsg.includes("hết hạn")) {
          clearAuthSession(true);
        } else {
          // If offline/network issue, still permit based on valid local token
          setIsAuthenticated(true);
        }
      });

    // 3. Back-Forward Cache (bfcache) & History Navigation Protection
    const handlePageShow = (event: PageTransitionEvent) => {
      const currentToken = localStorage.getItem("user_token");
      if (!isTokenValid(currentToken)) {
        clearAuthSession(true);
      }
    };

    const handlePopState = () => {
      const currentToken = localStorage.getItem("user_token");
      if (!isTokenValid(currentToken)) {
        clearAuthSession(true);
      }
    };

    window.addEventListener("pageshow", handlePageShow);
    window.addEventListener("popstate", handlePopState);

    // 4. Realtime SSE Event Connection with VPS Server
    const VPS_BASE = process.env.NEXT_PUBLIC_VPS_API_URL || "http://localhost:8000";
    const es = new EventSource(`${VPS_BASE}/api/v1/auth/events?username=${encodeURIComponent(user)}`);

    es.onmessage = (event) => {
      try {
        const data: AuthEventData = JSON.parse(event.data);
        if (!data.action || data.action === "ping" || data.action === "connected") return;

        if (data.action === "banned" || data.action === "deleted" || data.action === "rejected") {
          setRealtimeNotification({
            message: data.message || "Tài khoản của bạn đã bị KHÓA / XÓA bởi Admin!",
            type: "error",
          });
          // Invalidate token immediately
          setTimeout(() => {
            clearAuthSession(true);
          }, 2500);
        } else if (
          data.action === "approved" ||
          data.action === "extended" ||
          data.action === "unbanned" ||
          data.action === "hwid_reset"
        ) {
          setRealtimeNotification({
            message: data.message || "Tài khoản của bạn đã được cập nhật bởi Admin!",
            type: "info",
          });
          setTimeout(() => setRealtimeNotification(null), 6000);
        }

      } catch (e) {
        console.error("VPS Realtime Event parse error", e);
      }
    };

    return () => {
      isMounted = false;
      window.removeEventListener("pageshow", handlePageShow);
      window.removeEventListener("popstate", handlePopState);
      es.close();
    };
  }, [router]);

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
      {/* Realtime Toast Notification from Admin */}
      {realtimeNotification && (
        <div
          className={`fixed top-5 right-6 z-50 p-4 rounded-2xl border shadow-2xl backdrop-blur-xl flex items-start gap-3 max-w-md animate-bounce ${
            realtimeNotification.type === "error"
              ? "bg-red-950/90 border-red-500/50 text-red-200"
              : "bg-blue-950/90 border-blue-500/50 text-blue-200"
          }`}
        >
          {realtimeNotification.type === "error" ? (
            <AlertTriangle className="w-5 h-5 text-red-400 shrink-0 mt-0.5" />
          ) : (
            <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
          )}
          <div>
            <h4 className="font-bold text-xs uppercase tracking-wide">
              Thông Báo Realtime Từ VPS Admin
            </h4>
            <p className="text-xs mt-0.5 leading-snug">{realtimeNotification.message}</p>
          </div>
        </div>
      )}

      {/* Left Sidebar (256px cố định chiều cao full màn hình) */}
      <Sidebar className="h-screen sticky top-0" />

      {/* Right Main Section (Tràn full toàn màn hình, cuộn độc lập) */}
      <main className="flex-1 min-h-screen px-5 py-8 overflow-y-auto bg-dashboard-main">
        <div className="w-full max-w-[1035px] mx-auto">{children}</div>
      </main>
    </div>
  );
}
