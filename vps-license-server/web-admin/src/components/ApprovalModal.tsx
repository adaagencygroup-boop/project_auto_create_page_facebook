"use client";

import React, { useState } from "react";
import { User, api } from "@/lib/api";
import { CheckCircle, X } from "lucide-react";

interface Props {
  user: User | null;
  onClose: () => void;
  onSuccess: () => void;
}

export default function ApprovalModal({ user, onClose, onSuccess }: Props) {
  const [days, setDays] = useState(30);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  if (!user) return null;

  const handleApprove = async () => {
    setLoading(true);
    setError("");
    try {
      await api.approveUser(user.id, days);
      onSuccess();
      onClose();
    } catch (e: any) {
      setError(e.message || "Phê duyệt thất bại");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="bg-gray-900 border border-gray-800 rounded-2xl p-6 w-full max-w-md shadow-2xl relative">
        <button
          onClick={onClose}
          className="absolute top-4 right-4 text-gray-400 hover:text-gray-200"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-3 mb-4">
          <div className="p-2.5 rounded-xl bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
            <CheckCircle className="w-6 h-6" />
          </div>
          <div>
            <h3 className="font-bold text-lg text-white">Phê Duyệt Tài Khoản</h3>
            <p className="text-xs text-gray-400">Duyệt kích hoạt cho user: <span className="text-blue-400 font-mono">{user.username}</span></p>
          </div>
        </div>

        {error && (
          <div className="mb-4 p-3 rounded-lg bg-red-500/10 border border-red-500/20 text-red-400 text-xs">
            {error}
          </div>
        )}

        <div className="space-y-4 text-sm">
          <div>
            <label className="block text-xs font-semibold text-gray-400 uppercase tracking-wider mb-2">
              Thời Hạn Sử Dụng (Ngày)
            </label>
            <div className="grid grid-cols-4 gap-2 mb-3">
              {[7, 30, 90, 365].map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => setDays(d)}
                  className={`py-2 text-xs font-medium rounded-lg border transition-all ${
                    days === d
                      ? "bg-blue-600 border-blue-500 text-white shadow-lg shadow-blue-500/20"
                      : "bg-gray-800/60 border-gray-700/60 text-gray-300 hover:bg-gray-800"
                  }`}
                >
                  {d} Ngày
                </button>
              ))}
            </div>
            <input
              type="number"
              value={days}
              onChange={(e) => setDays(Number(e.target.value))}
              min={1}
              className="w-full bg-gray-950 border border-gray-800 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-blue-500"
              placeholder="Hoặc nhập số ngày tự chọn..."
            />
          </div>

          <div className="p-3 rounded-xl bg-gray-800/40 border border-gray-800 text-xs text-gray-400 space-y-1">
            <p>Liên hệ đăng ký: <span className="text-gray-200">{user.contact_info}</span></p>
            <p>HWID: <span className="font-mono text-gray-300">{user.hwid || "Chưa gửi (Auto khi login đầu)"}</span></p>
          </div>
        </div>

        <div className="mt-6 flex justify-end gap-3">
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-lg bg-gray-800 text-gray-300 hover:bg-gray-700 text-xs font-medium"
          >
            Hủy
          </button>
          <button
            onClick={handleApprove}
            disabled={loading}
            className="px-5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold shadow-lg shadow-emerald-600/20 disabled:opacity-50"
          >
            {loading ? "Đang xử lý..." : `Duyệt Kích Hoạt (${days} Ngày)`}
          </button>
        </div>
      </div>
    </div>
  );
}
