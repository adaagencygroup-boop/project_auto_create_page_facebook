"use client";

import React, { useState, useEffect } from "react";
import { api, Notification } from "@/lib/api";
import "./notifications.css";

function formatVietnamDateTime(dateStr?: string | null): string {
  if (!dateStr) return "—";
  const s = dateStr.endsWith("Z") || /[+-]\d{2}:?\d{2}$/.test(dateStr) ? dateStr : `${dateStr}Z`;
  const d = new Date(s);
  const validDate = isNaN(d.getTime()) ? new Date(dateStr) : d;
  if (isNaN(validDate.getTime())) return dateStr;
  return validDate.toLocaleString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh" });
}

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
    <div className="nl-page">
      <div className="nl-header">
        <div>
          <h1 className="nl-title">Nhật ký hoạt động</h1>
          <p className="nl-subtitle">
            Lịch sử các sự kiện đăng ký mới và thay đổi HWID người dùng.
          </p>
        </div>

        <div className="nl-actions">
          <button type="button" onClick={handleMarkAll} className="nl-btn-mark">
            Đánh dấu đã đọc
          </button>
          <button
            type="button"
            onClick={fetchNotifs}
            className={`nl-btn-refresh${loading ? " nl-btn-refresh--loading" : ""}`}
            title="Làm mới"
          >
            <img src="/icons/users-download.svg" alt="" width={16} height={16} />
          </button>
        </div>
      </div>

      <div className="nl-list">
        {notifications.length === 0 ? (
          <div className="nl-empty">Chưa có thông báo nào</div>
        ) : (
          notifications.map((n) => (
            <div key={n.id} className={`nl-item${n.is_read ? "" : " nl-item--unread"}`}>
              <div className="nl-item-icon">
                <img src="/icons/users-bell.svg" alt="" />
              </div>
              <div className="nl-item-body">
                <div className="nl-item-meta">
                  <span className="nl-item-type">{n.type}</span>
                  <span className="nl-item-time">
                    {formatVietnamDateTime(n.created_at)}
                  </span>
                </div>
                <p className="nl-item-msg">{n.message}</p>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
