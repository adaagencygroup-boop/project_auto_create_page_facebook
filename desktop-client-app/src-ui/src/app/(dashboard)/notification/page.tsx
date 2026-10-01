"use client";

import React, { useState, useEffect, useCallback } from "react";
import NotificationHeader from "./_components/NotificationHeader";
import NotificationTabs from "./_components/NotificationTabs";
import NotificationCard from "./_components/NotificationCard";
import NotificationPagination from "./_components/NotificationPagination";
import { NotificationItem } from "@/types/notification";
import { vpsApi } from "@/lib/api_client";
import { getAuthUser, getAuthToken } from "@/lib/auth";
import { BellOff, Loader2 } from "lucide-react";

const ITEMS_PER_PAGE = 8;

export default function NotificationPage() {
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [activeTab, setActiveTab] = useState<"all" | "unread">("all");
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);

  // Fetch real notifications from VPS backend (system_notifications table)
  const fetchNotifications = useCallback(async (showAnim = false) => {
    if (showAnim) setIsRefreshing(true);
    try {
      const username = getAuthUser();
      const token = getAuthToken();
      const data = await vpsApi.getNotifications(username, token);
      if (Array.isArray(data)) {
        setNotifications(data);
      }
    } catch (e) {
      console.error("Could not fetch notifications from VPS:", e);
    } finally {
      setLoading(false);
      if (showAnim) {
        setTimeout(() => setIsRefreshing(false), 400);
      }
    }
  }, []);

  useEffect(() => {
    fetchNotifications();
  }, [fetchNotifications]);

  // Listen to realtime SSE events broadcasted by layout
  useEffect(() => {
    const handleRealtimeEvent = (event: Event) => {
      const customEvent = event as CustomEvent;
      const data = customEvent.detail;
      if (!data || !data.message) return;

      const typeMap: Record<string, string> = {
        approved: "LICENSE_EXTENDED",
        extended: "LICENSE_EXTENDED",
        banned: "ACCOUNT_ALERT",
        unbanned: "ACCOUNT_ALERT",
        hwid_reset: "SYSTEM_UPDATE",
        updated: "SYSTEM_UPDATE",
      };

      const titleMap: Record<string, string> = {
        approved: "Tài khoản đã được phê duyệt",
        extended: "Gia hạn bản quyền thành công",
        banned: "Cảnh báo khóa tài khoản",
        unbanned: "Tài khoản đã được mở khóa",
        hwid_reset: "Đã đặt lại mã máy HWID",
        updated: "Thông tin tài khoản cập nhật",
      };

      const newNotif: NotificationItem = {
        id: data.id || Date.now(),
        type: data.type || (typeMap[data.action] || "SYSTEM_UPDATE"),
        title: data.title || (titleMap[data.action] || "Thông báo hệ thống"),
        message: data.message,
        is_read: false,
        created_at: data.created_at || data.timestamp || new Date().toISOString(),
      };

      setNotifications((prev) => [
        newNotif,
        ...prev.filter((item) => item.id !== newNotif.id),
      ]);
    };

    window.addEventListener("vps_realtime_event", handleRealtimeEvent);
    return () => {
      window.removeEventListener("vps_realtime_event", handleRealtimeEvent);
    };
  }, []);

  // Filtered notifications based on active tab
  const filteredNotifications = notifications.filter((item) => {
    if (activeTab === "unread") return !item.is_read;
    return true;
  });

  const totalCount = notifications.length;
  const unreadCount = notifications.filter((item) => !item.is_read).length;

  // Sync unreadCount to localStorage and notify global listeners (e.g. Sidebar bell badge)
  useEffect(() => {
    if (loading) return;
    try {
      localStorage.setItem("pageforge_unread_notifications_count", String(unreadCount));
    } catch {}
    if (typeof window !== "undefined") {
      window.dispatchEvent(
        new CustomEvent("notifications_updated", { detail: { unreadCount } })
      );
    }
  }, [notifications, loading, unreadCount]);

  // Pagination calculation
  const totalPages = Math.ceil(filteredNotifications.length / ITEMS_PER_PAGE) || 1;
  const startIndex = (currentPage - 1) * ITEMS_PER_PAGE;
  const currentNotifications = filteredNotifications.slice(
    startIndex,
    startIndex + ITEMS_PER_PAGE
  );

  // Handler: Mark all as read
  const handleMarkAllRead = async () => {
    // Optimistic UI update
    setNotifications((prev) =>
      prev.map((item) => ({ ...item, is_read: true }))
    );
    try {
      const username = getAuthUser();
      const token = getAuthToken();
      await vpsApi.markAllNotificationsRead(username, token);
    } catch (e) {
      console.error("Failed to mark all as read:", e);
    }
  };

  // Handler: Mark single notification as read (nếu đã đọc rồi thì giữ nguyên, không đổi lại thành chưa đọc)
  const handleMarkAsRead = async (id: number) => {
    const target = notifications.find((item) => item.id === id);
    if (!target) return;

    // Nếu tin đã đọc rồi thì không làm gì cả
    if (target.is_read) return;

    // Optimistic UI update: chỉ chuyển sang đã đọc (is_read: true)
    setNotifications((prev) =>
      prev.map((item) =>
        item.id === id ? { ...item, is_read: true } : item
      )
    );

    try {
      await vpsApi.markNotificationRead(id);
    } catch (e) {
      console.error("Failed to mark notification read:", e);
    }
  };

  // Handler: Refresh action
  const handleRefresh = () => {
    fetchNotifications(true);
  };

  // Handler: Change tab
  const handleChangeTab = (tab: "all" | "unread") => {
    setActiveTab(tab);
    setCurrentPage(1);
  };

  return (
    <div className="w-full space-y-4 select-none animate-fadeIn">
      {/* 1. Header Section */}
      <NotificationHeader
        unreadCount={unreadCount}
        onMarkAllRead={handleMarkAllRead}
        onRefresh={handleRefresh}
        isRefreshing={isRefreshing}
      />

      {/* 2. Filter Tabs */}
      <NotificationTabs
        activeTab={activeTab}
        onChangeTab={handleChangeTab}
        totalCount={totalCount}
        unreadCount={unreadCount}
      />

      {/* 3. Notification Cards List */}
      {loading ? (
        <div className="w-full py-16 flex flex-col items-center justify-center gap-3 rounded-[12px] bg-[#1A202B]/40 border border-[#414754]/20 text-center">
          <Loader2 className="w-6 h-6 animate-spin text-[#7BD0FF]" />
          <p className="font-inter font-medium text-[13px] text-[#C1C6D6]">
            Đang tải thông báo từ máy chủ...
          </p>
        </div>
      ) : (
        <div className="w-full flex flex-col gap-[4px]">
          {currentNotifications.length > 0 ? (
            currentNotifications.map((notification) => (
              <NotificationCard
                key={notification.id}
                notification={notification}
                onToggleRead={handleMarkAsRead}
              />
            ))
          ) : (
            <div className="w-full py-16 flex flex-col items-center justify-center gap-3 rounded-[12px] bg-[#1A202B]/40 border border-[#414754]/20 text-center">
              <div className="w-12 h-12 rounded-2xl bg-[#2F3541] flex items-center justify-center text-[#8B90A0]">
                <BellOff className="w-6 h-6" />
              </div>
              <p className="font-inter font-medium text-[13px] text-[#C1C6D6]">
                {activeTab === "unread"
                  ? "Tuyệt vời! Bạn không còn thông báo chưa đọc nào."
                  : "Không có thông báo nào trong hệ thống."}
              </p>
            </div>
          )}
        </div>
      )}

      {/* 4. Streamlined Footer Pagination */}
      {!loading && filteredNotifications.length > 0 && (
        <NotificationPagination
          currentPage={currentPage}
          totalPages={totalPages}
          currentCount={currentNotifications.length}
          totalCount={filteredNotifications.length}
          onPageChange={(page) => setCurrentPage(page)}
        />
      )}
    </div>
  );
}