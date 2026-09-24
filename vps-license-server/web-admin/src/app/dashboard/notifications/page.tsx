"use client";

import React, { useState, useEffect } from "react";
import { api, Notification } from "@/lib/api";
import { Bell, CheckCheck, AlertCircle, RefreshCw } from "lucide-react";

export default function NotificationsPage() {
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchNotifs = async () => {
    setLoading(true);
    try {
      const data = await api.getNotifications(false);
      setNotifications(data);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchNotifs();
  }, []);

  const handleMarkAll = async () => {
    try {
      await api.markAllRead();
      fetchNotifs();
    } catch (e) {
      console.error(e);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-extrabold text-white tracking-tight">Nhật Ký Thông Báo</h2>
          <p className="text-xs text-gray-400 mt-1">Lịch sử các sự kiện đăng ký mới và thay đổi HWID người dùng</p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={handleMarkAll}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-gray-800 hover:bg-gray-700 text-blue-400 text-xs font-semibold border border-gray-700 transition-colors"
          >
            <CheckCheck className="w-4 h-4" />
            <span>Đánh Dấu Tất Cả Đã Đọc</span>
          </button>
          <button
            onClick={fetchNotifs}
            className="p-2 rounded-xl bg-gray-800 hover:bg-gray-700 text-gray-300 border border-gray-700 transition-colors"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
          </button>
        </div>
      </div>

      <div className="bg-gray-900 border border-gray-800 rounded-2xl overflow-hidden shadow-xl">
        <div className="divide-y divide-gray-800">
          {notifications.length === 0 ? (
            <div className="p-8 text-center text-xs text-gray-500">Chưa có thông báo nào</div>
          ) : (
            notifications.map((n) => (
              <div
                key={n.id}
                className={`p-4 flex items-start gap-4 transition-colors ${
                  n.is_read ? "bg-gray-900/40 opacity-70" : "bg-blue-950/20"
                }`}
              >
                <div className="p-2 rounded-xl bg-blue-500/10 text-blue-400 border border-blue-500/20 shrink-0 mt-0.5">
                  <AlertCircle className="w-5 h-5" />
                </div>
                <div className="flex-1">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-gray-200 uppercase tracking-wide">{n.type}</span>
                    <span className="text-[10px] text-gray-500 font-mono">
                      {new Date(n.created_at).toLocaleString("vi-VN")}
                    </span>
                  </div>
                  <p className="text-sm text-gray-300 mt-1">{n.message}</p>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
