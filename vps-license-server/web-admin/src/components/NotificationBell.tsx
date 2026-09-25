"use client";

import React, { useState, useEffect } from "react";
import { api, Notification } from "@/lib/api";
import "./NotificationBell.css";

export default function NotificationBell() {
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [open, setOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);

  const fetchNotifs = async () => {
    try {
      const data = await api.getNotifications();
      setNotifications(data);
      setUnreadCount(data.filter((n) => !n.is_read).length);
    } catch {
      // VPS offline
    }
  };

  useEffect(() => {
    fetchNotifs();
    const interval = setInterval(fetchNotifs, 10000);
    return () => clearInterval(interval);
  }, []);

  const handleMarkAllRead = async () => {
    try {
      await api.markAllRead();
      fetchNotifs();
    } catch (e) {
      console.error(e);
    }
  };

  return (
    <div className="nb-root">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        className="nb-trigger"
        title="Thông báo hệ thống"
      >
        <img src="/icons/users-bell.svg" alt="" />
        {unreadCount > 0 && <span className="nb-dot" />}
      </button>

      {open && (
        <div className="nb-panel">
          <div className="nb-panel-head">
            <h4 className="nb-panel-title">Thông báo ({unreadCount})</h4>
            {unreadCount > 0 && (
              <button type="button" onClick={handleMarkAllRead} className="nb-mark-read">
                Đã đọc tất cả
              </button>
            )}
          </div>

          <div className="nb-list">
            {notifications.length === 0 ? (
              <div className="nb-empty">Chưa có thông báo nào</div>
            ) : (
              notifications.map((n) => (
                <div
                  key={n.id}
                  className={`nb-item ${n.is_read ? "nb-item--read" : "nb-item--unread"}`}
                >
                  <p>{n.message}</p>
                  <span className="nb-item-time">
                    {new Date(n.created_at).toLocaleString("vi-VN")}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
