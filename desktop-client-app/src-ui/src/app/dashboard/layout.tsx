"use client";

import React, { useEffect, useState } from "react";
import { useRouter, usePathname } from "next/navigation";
import Link from "next/link";
import { Users, PlayCircle, History, LogOut, Cpu, Activity, User, Bell, AlertTriangle, CheckCircle2 } from "lucide-react";
import { localApi } from "@/lib/api_client";
import MyAccountModal from "@/components/MyAccountModal";

export default function DesktopDashboardLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [engineStatus, setEngineStatus] = useState<"connected" | "disconnected">("disconnected");
  const [username, setUsername] = useState("");
  const [isMyAccountOpen, setIsMyAccountOpen] = useState(false);
  const [realtimeNotification, setRealtimeNotification] = useState<{ message: string; type: "info" | "warning" | "error" } | null>(null);

  useEffect(() => {
    const user = localStorage.getItem("username") || "User";
    setUsername(user);

    // Check Local Engine status
    localApi
      .checkHealth()
      .then(() => setEngineStatus("connected"))
      .catch(() => setEngineStatus("disconnected"));

    // Realtime SSE Event Connection with VPS Server
    const VPS_BASE = process.env.NEXT_PUBLIC_VPS_API_URL || "http://localhost:8000";
    const es = new EventSource(`${VPS_BASE}/api/v1/auth/events?username=${encodeURIComponent(user)}`);

    es.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        if (!data.action || data.action === "ping" || data.action === "connected") return;

        if (data.action === "banned" || data.action === "deleted" || data.action === "rejected") {
          setRealtimeNotification({ message: data.message || "Tài khoản của bạn đã bị KHÓA / XÓA bởi Admin!", type: "error" });
          setTimeout(() => {
            localStorage.removeItem("user_token");
            localStorage.removeItem("username");
            router.push("/login");
          }, 3500);
        } else if (data.action === "approved" || data.action === "extended" || data.action === "unbanned" || data.action === "hwid_reset") {
          setRealtimeNotification({ message: data.message, type: "info" });
          setTimeout(() => setRealtimeNotification(null), 6000);
        }
      } catch (e) {
        console.error("VPS Realtime Event parse error", e);
      }
    };

    return () => {
      es.close();
    };
  }, [router]);

  const handleLogout = () => {
    localStorage.removeItem("user_token");
    localStorage.removeItem("username");
    router.push("/login");
  };

  const navItems = [
    { href: "/dashboard/accounts", label: "Quản Lý Accounts", icon: Users },
    { href: "/dashboard/creator", label: "Tạo Page Tự Động", icon: PlayCircle },
    { href: "/dashboard/history", label: "Lịch Sử Page", icon: History },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-[#0d1117] relative">
      {/* Realtime Toast Notification from Admin */}
      {realtimeNotification && (
        <div
          className={`fixed top-16 right-6 z-50 p-4 rounded-2xl border shadow-2xl backdrop-blur-xl flex items-start gap-3 max-w-md animate-bounce ${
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
            <h4 className="font-bold text-xs uppercase tracking-wide">Thông Báo Realtime Từ VPS Admin</h4>
            <p className="text-xs mt-0.5 leading-snug">{realtimeNotification.message}</p>
          </div>
        </div>
      )}

      {/* App Header */}
      <header className="h-14 border-b border-[#21262d] bg-[#161b22] px-5 flex items-center justify-between sticky top-0 z-40">
        <div className="flex items-center gap-3">
          <div className="p-1.5 rounded-lg bg-blue-600 text-white font-black text-xs">FB</div>
          <div>
            <h1 className="font-extrabold text-xs text-white tracking-wide">AUTOMATION ENGINE</h1>
            <span className="text-[9px] text-gray-400 font-mono">Client Version 3.0.0</span>
          </div>
        </div>

        {/* Navigation */}
        <nav className="flex items-center gap-1 bg-[#0d1117] p-1 rounded-xl border border-[#21262d]">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-2 px-3 py-1 rounded-lg text-xs font-semibold transition-all ${
                  active
                    ? "bg-blue-600 text-white shadow-md shadow-blue-600/20"
                    : "text-gray-400 hover:text-gray-200 hover:bg-[#1f242c]"
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        {/* Status & User */}
        <div className="flex items-center gap-2.5">
          <div
            className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-mono border ${
              engineStatus === "connected"
                ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/20"
                : "bg-red-500/10 text-red-400 border-red-500/20"
            }`}
          >
            <Activity className="w-3 h-3" />
            <span>Local Engine: {engineStatus === "connected" ? "PORT 28129 OK" : "OFFLINE"}</span>
          </div>

          <button
            onClick={() => setIsMyAccountOpen(true)}
            className="flex items-center gap-1.5 px-3 py-1 rounded-xl bg-[#0d1117] hover:bg-[#1f242c] text-xs text-gray-200 font-bold border border-[#21262d] transition-colors"
          >
            <User className="w-3.5 h-3.5 text-blue-400" />
            <span>Tài Khoản Của Tôi</span>
          </button>

          <button
            onClick={handleLogout}
            className="p-1.5 rounded-lg hover:bg-red-950/40 text-red-400 border border-red-900/30 transition-colors"
            title="Đăng xuất"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Main View */}
      <main className="flex-1 p-5 max-w-7xl mx-auto w-full">{children}</main>

      <MyAccountModal
        isOpen={isMyAccountOpen}
        onClose={() => setIsMyAccountOpen(false)}
      />
    </div>
  );
}
