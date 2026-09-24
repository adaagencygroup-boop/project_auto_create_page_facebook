"use client";

import React, { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { vpsApi, localApi } from "@/lib/api_client";
import { Shield, Lock, User, Cpu, ArrowRight } from "lucide-react";
import Link from "next/link";

export default function DesktopLoginPage() {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [hwid, setHwid] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    // Collect HWID from Local Python Engine
    localApi
      .getHwid()
      .then((data) => setHwid(data.hwid))
      .catch(() => setHwid("UNKNOWN-HWID-OFFLINE"));
  }, []);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");

    try {
      const res = await vpsApi.verifyLicense(username, password, hwid);

      if (res.status === "pending") {
        router.push("/pending");
        return;
      }

      if (res.status === "banned") {
        setError("Tài khoản của bạn đã bị KHÓA bởi quản trị viên.");
        return;
      }

      if (res.access_token) {
        localStorage.setItem("user_token", res.access_token);
        localStorage.setItem("username", username);
        router.push("/dashboard/accounts");
      } else {
        setError("Xác thực bản quyền không thành công");
      }
    } catch (err: any) {
      const errorMsg = typeof err?.message === "string" ? err.message : String(err || "Không thể kết nối đến máy chủ xác thực VPS");
      setError(errorMsg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-blue-950/40 via-[#0d1117] to-[#0d1117]">
      <div className="w-full max-w-md bg-[#161b22] border border-[#21262d] rounded-3xl p-8 backdrop-blur-xl shadow-2xl relative">
        <div className="text-center mb-6">
          <div className="inline-flex p-3 rounded-2xl bg-blue-600/10 text-blue-400 border border-blue-500/20 mb-3">
            <Shield className="w-8 h-8" />
          </div>
          <h1 className="text-2xl font-extrabold text-white tracking-tight">FB PAGE AUTOMATOR</h1>
          <p className="text-xs text-gray-400 mt-1">Đăng nhập tài khoản & xác thực HWID thiết bị</p>
        </div>

        {error && (
          <div className="mb-4 p-3 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 text-xs font-medium">
            {error}
          </div>
        )}

        <form onSubmit={handleLogin} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-gray-400 uppercase mb-1.5">Tên Tài Khoản</label>
            <div className="relative">
              <User className="absolute left-3.5 top-3 w-4 h-4 text-gray-500" />
              <input
                type="text"
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="w-full bg-[#0d1117] border border-[#30363d] rounded-xl pl-10 pr-4 py-2.5 text-sm text-white focus:outline-none focus:border-blue-500"
                placeholder="Nhập username..."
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

          <div className="p-3 bg-[#0d1117] border border-[#21262d] rounded-xl text-xs flex items-center justify-between text-gray-400">
            <span className="flex items-center gap-1.5 font-semibold text-gray-300">
              <Cpu className="w-4 h-4 text-emerald-400" /> HWID Máy Trạm:
            </span>
            <span className="font-mono text-[10px] text-emerald-400 truncate max-w-[180px]">
              {hwid || "Đang lấy HWID..."}
            </span>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full mt-4 py-3 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold text-sm shadow-lg shadow-blue-600/25 transition-all disabled:opacity-50 flex items-center justify-center gap-2"
          >
            <span>{loading ? "Đang xác thực..." : "Kích Hoạt & Vào Phần Mềm"}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </form>

        <div className="mt-6 text-center text-xs text-gray-500">
          Chưa có tài khoản?{" "}
          <Link href="/register" className="text-blue-400 font-semibold hover:underline">
            Đăng ký sử dụng ngay
          </Link>
        </div>
      </div>
    </div>
  );
}
