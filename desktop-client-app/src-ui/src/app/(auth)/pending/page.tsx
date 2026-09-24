"use client";

import React, { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Clock, PhoneCall, Send, ShieldCheck, RefreshCw } from "lucide-react";
import Link from "next/link";

export default function PendingPage() {
  const router = useRouter();
  const [username, setUsername] = useState<string>("");
  const [statusMessage, setStatusMessage] = useState<string>("Đang kết nối nhận tín hiệu phê duyệt Realtime...");

  useEffect(() => {
    const savedUser = localStorage.getItem("pending_username") || localStorage.getItem("username") || "";
    setUsername(savedUser);

    if (!savedUser) return;

    const VPS_BASE = process.env.NEXT_PUBLIC_VPS_API_URL || "http://localhost:8000";
    const es = new EventSource(`${VPS_BASE}/api/v1/auth/events?username=${encodeURIComponent(savedUser)}`);

    es.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        if (data.action === "approved") {
          if (data.access_token) {
            localStorage.setItem("user_token", data.access_token);
            localStorage.setItem("username", savedUser);
            localStorage.removeItem("pending_username");
          }
          setStatusMessage("🎉 Tài khoản đã được phê duyệt! Đang vào ứng dụng...");
          alert(`🎉 THÔNG BÁO TỪ HỆ THỐNG:\n${data.message || "Tài khoản của bạn đã được Admin phê duyệt!"}\nTự động chuyển đến giao diện chính...`);
          router.push("/dashboard/accounts");
        }
      } catch (e) {
        console.error("SSE parse error", e);
      }
    };

    return () => {
      es.close();
    };
  }, [router]);

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-amber-950/30 via-[#0d1117] to-[#0d1117]">
      <div className="w-full max-w-lg bg-[#161b22] border border-[#30363d] rounded-3xl p-8 backdrop-blur-xl shadow-2xl text-center space-y-6">
        <div className="inline-flex p-4 rounded-3xl bg-amber-500/10 text-amber-400 border border-amber-500/20 shadow-xl shadow-amber-500/10 animate-bounce">
          <Clock className="w-12 h-12" />
        </div>

        <div>
          <h1 className="text-2xl font-extrabold text-white tracking-tight">Tài Khoản Đang Chờ Duyệt</h1>
          {username && (
            <div className="mt-1 text-xs text-amber-400 font-mono font-bold">
              Tài khoản: {username}
            </div>
          )}
          <p className="text-xs text-gray-400 mt-2 max-w-md mx-auto leading-relaxed">
            Yêu cầu của bạn đã được gửi tới máy chủ Admin. Vui lòng liên hệ Admin qua các kênh hỗ trợ bên dưới để được phê duyệt nhanh nhất.
          </p>
        </div>

        {/* Realtime Status Indicator */}
        <div className="p-3 bg-gray-900/80 border border-emerald-500/30 rounded-2xl flex items-center justify-center gap-2 text-xs font-semibold text-emerald-400">
          <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
          <span>{statusMessage}</span>
        </div>

        {/* Support Cards */}
        <div className="grid grid-cols-2 gap-3 text-left">
          <a
            href="https://zalo.me"
            target="_blank"
            rel="noreferrer"
            className="p-4 rounded-2xl bg-[#0d1117] border border-[#21262d] hover:border-blue-500/50 transition-all flex items-center gap-3 group"
          >
            <div className="p-2.5 rounded-xl bg-blue-600/10 text-blue-400 border border-blue-500/20 group-hover:scale-110 transition-transform">
              <PhoneCall className="w-5 h-5" />
            </div>
            <div>
              <div className="text-xs font-bold text-white">Hotline / Zalo</div>
              <div className="text-[11px] text-gray-400 font-mono">0988.xxx.xxx</div>
            </div>
          </a>

          <a
            href="https://t.me"
            target="_blank"
            rel="noreferrer"
            className="p-4 rounded-2xl bg-[#0d1117] border border-[#21262d] hover:border-cyan-500/50 transition-all flex items-center gap-3 group"
          >
            <div className="p-2.5 rounded-xl bg-cyan-600/10 text-cyan-400 border border-cyan-500/20 group-hover:scale-110 transition-transform">
              <Send className="w-5 h-5" />
            </div>
            <div>
              <div className="text-xs font-bold text-white">Telegram Admin</div>
              <div className="text-[11px] text-gray-400 font-mono">@admin_fbpage</div>
            </div>
          </a>
        </div>

        <div className="pt-2 flex items-center justify-center gap-4">
          <Link
            href="/login"
            className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold shadow-lg shadow-blue-600/20 transition-all flex items-center gap-2"
          >
            <RefreshCw className="w-4 h-4" />
            <span>Thử Đăng Nhập Lại</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
