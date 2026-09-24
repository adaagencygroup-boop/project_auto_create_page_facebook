"use client";

import React, { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { vpsApi, localApi } from "@/lib/api_client";
import { UserPlus, User, Lock, Phone, ArrowLeft } from "lucide-react";
import Link from "next/link";

export default function DesktopRegisterPage() {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [contactInfo, setContactInfo] = useState("");
  const [hwid, setHwid] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    localApi
      .getHwid()
      .then((data) => setHwid(data.hwid))
      .catch(() => setHwid(""));
  }, []);

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");

    try {
      const res = await vpsApi.register(username, password, contactInfo, hwid);
      if (res && (res.user_id || res.message || res.status === "pending")) {
        localStorage.setItem("pending_username", username);
        router.push("/pending");
      } else {
        setError("Đăng ký không thành công");
      }
    } catch (err: any) {
      const errorMsg = typeof err?.message === "string" ? err.message : String(err || "Không thể kết nối tới server VPS");
      setError(errorMsg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-blue-950/40 via-[#0d1117] to-[#0d1117]">
      <div className="w-full max-w-md bg-[#161b22] border border-[#21262d] rounded-3xl p-8 backdrop-blur-xl shadow-2xl relative">
        <Link href="/login" className="inline-flex items-center gap-1.5 text-xs text-gray-400 hover:text-white mb-4 transition-colors">
          <ArrowLeft className="w-4 h-4" /> Quay lại Đăng Nhập
        </Link>

        <div className="text-center mb-6">
          <div className="inline-flex p-3 rounded-2xl bg-emerald-600/10 text-emerald-400 border border-emerald-500/20 mb-3">
            <UserPlus className="w-8 h-8" />
          </div>
          <h1 className="text-2xl font-extrabold text-white tracking-tight">Đăng Ký Tài Khoản</h1>
          <p className="text-xs text-gray-400 mt-1">Tạo tài khoản mới và gửi yêu cầu kích hoạt bản quyền</p>
        </div>

        {error && (
          <div className="mb-4 p-3 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 text-xs font-medium">
            {error}
          </div>
        )}

        <form onSubmit={handleRegister} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-gray-400 uppercase mb-1.5">Tên Tài Khoản Mong Muốn</label>
            <div className="relative">
              <User className="absolute left-3.5 top-3 w-4 h-4 text-gray-500" />
              <input
                type="text"
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="w-full bg-[#0d1117] border border-[#30363d] rounded-xl pl-10 pr-4 py-2.5 text-sm text-white focus:outline-none focus:border-blue-500"
                placeholder="Ví dụ: fanpage_pro_99"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-gray-400 uppercase mb-1.5">Mật Khẩu</label>
            <div className="relative">
              <Lock className="absolute left-3.5 top-3 w-4 h-4 text-gray-500" />
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full bg-[#0d1117] border border-[#30363d] rounded-xl pl-10 pr-4 py-2.5 text-sm text-white focus:outline-none focus:border-blue-500"
                placeholder="••••••••"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-gray-400 uppercase mb-1.5">SĐT / Zalo / Telegram Liên Hệ</label>
            <div className="relative">
              <Phone className="absolute left-3.5 top-3 w-4 h-4 text-gray-500" />
              <input
                type="text"
                required
                value={contactInfo}
                onChange={(e) => setContactInfo(e.target.value)}
                className="w-full bg-[#0d1117] border border-[#30363d] rounded-xl pl-10 pr-4 py-2.5 text-sm text-white focus:outline-none focus:border-blue-500"
                placeholder="0987654321 hoặc @telegram_user"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full mt-4 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-sm shadow-lg shadow-emerald-600/25 transition-all disabled:opacity-50"
          >
            {loading ? "Đang gửi đăng ký..." : "Gửi Yêu Cầu Đăng Ký"}
          </button>
        </form>
      </div>
    </div>
  );
}
