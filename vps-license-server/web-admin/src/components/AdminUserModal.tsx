"use client";

import React, { useState, useEffect } from "react";
import { User, api } from "@/lib/api";
import { UserPlus, Edit3, X, Check, Lock, Mail, Clock, Shield } from "lucide-react";

interface Props {
  user: User | null; // If null => Add mode, if User => Edit mode
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

export default function AdminUserModal({ user, isOpen, onClose, onSuccess }: Props) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [contactInfo, setContactInfo] = useState("");
  const [days, setDays] = useState(30);
  const [status, setStatus] = useState("approved");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (isOpen) {
      setError("");
      if (user) {
        setUsername(user.username);
        setPassword("");
        setContactInfo(user.contact_info || "");
        setDays(user.days_remaining && user.days_remaining > 0 ? user.days_remaining : 30);
        setStatus(user.status || "approved");
      } else {
        setUsername("");
        setPassword("");
        setContactInfo("");
        setDays(30);
        setStatus("approved");
      }
    }
  }, [isOpen, user]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");

    try {
      if (user) {
        // Edit mode
        await api.editUser(user.id, {
          contact_info: contactInfo.trim(),
          status,
          days,
          ...(password.trim() ? { password: password.trim() } : {}),
        });
      } else {
        // Add mode
        if (!username.trim() || !password.trim()) {
          setError("Vui lòng nhập tên tài khoản và mật khẩu!");
          setLoading(false);
          return;
        }
        await api.createUser({
          username: username.trim(),
          password: password.trim(),
          contact_info: contactInfo.trim(),
          days,
          status,
        });
      }
      onSuccess();
      onClose();
    } catch (err: any) {
      setError(err.message || "Lưu thông tin thất bại");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="bg-gray-900 border border-gray-800 rounded-2xl p-6 w-full max-w-md shadow-2xl relative">
        <button onClick={onClose} className="absolute top-4 right-4 text-gray-400 hover:text-white">
          <X className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-3 mb-5">
          <div className="p-2.5 rounded-xl bg-blue-600/10 text-blue-400 border border-blue-500/20">
            {user ? <Edit3 className="w-6 h-6" /> : <UserPlus className="w-6 h-6" />}
          </div>
          <div>
            <h3 className="font-bold text-lg text-white">
              {user ? `Sửa Người Dùng: ${user.username}` : "Thêm Người Dùng Mới"}
            </h3>
            <p className="text-xs text-gray-400">
              {user ? "Cập nhật ngày dùng, thông tin liên hệ hoặc mật khẩu" : "Tạo mới tài khoản và cấp số ngày sử dụng"}
            </p>
          </div>
        </div>

        {error && (
          <div className="mb-4 p-3 rounded-lg bg-red-500/10 border border-red-500/20 text-red-400 text-xs">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-gray-400 uppercase mb-1">Tên Tài Khoản *</label>
            <input
              type="text"
              required
              disabled={Boolean(user)}
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="user_pro_99"
              className="w-full bg-gray-950 border border-gray-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-blue-500 disabled:opacity-50"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-gray-400 uppercase mb-1">
              {user ? "Mật Khẩu Mới (Để trống nếu không đổi)" : "Mật Khẩu *"}
            </label>
            <div className="relative">
              <Lock className="absolute left-3 top-2.5 w-4 h-4 text-gray-500" />
              <input
                type="password"
                required={!user}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full bg-gray-950 border border-gray-800 rounded-xl pl-9 pr-3 py-2 text-xs text-white focus:outline-none focus:border-blue-500"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-gray-400 uppercase mb-1">Thông Tin Liên Hệ (SĐT/Zalo)</label>
            <div className="relative">
              <Mail className="absolute left-3 top-2.5 w-4 h-4 text-gray-500" />
              <input
                type="text"
                value={contactInfo}
                onChange={(e) => setContactInfo(e.target.value)}
                placeholder="0987654321..."
                className="w-full bg-gray-950 border border-gray-800 rounded-xl pl-9 pr-3 py-2 text-xs text-white focus:outline-none focus:border-blue-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-gray-400 uppercase mb-1">Thời Hạn (Ngày)</label>
              <input
                type="number"
                min={1}
                value={days}
                onChange={(e) => setDays(Number(e.target.value))}
                className="w-full bg-gray-950 border border-gray-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-blue-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-400 uppercase mb-1">Trạng Thái</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value)}
                className="w-full bg-gray-950 border border-gray-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-blue-500"
              >
                <option value="approved">Hoạt Động (Approved)</option>
                <option value="pending">Chờ Duyệt (Pending)</option>
                <option value="banned">Đã Khóa (Banned)</option>
              </select>
            </div>
          </div>

          <div className="mt-6 flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl bg-gray-800 hover:bg-gray-700 text-xs text-gray-300 font-medium"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={loading}
              className="px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold shadow-lg shadow-blue-600/20 disabled:opacity-50 flex items-center gap-1.5"
            >
              <Check className="w-4 h-4" />
              <span>{loading ? "Đang xử lý..." : "Lưu Thông Tin"}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
