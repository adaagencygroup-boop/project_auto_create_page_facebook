"use client";

import React, { useState } from "react";
import NotificationHeader from "./_components/NotificationHeader";
import NotificationTabs from "./_components/NotificationTabs";
import NotificationCard from "./_components/NotificationCard";
import NotificationPagination from "./_components/NotificationPagination";
import { NotificationItem } from "@/types/notification";
import { BellOff } from "lucide-react";

/**
 * Mock data conforming exactly to Backend API response schema:
 * { id: number, user_id?: number | null, type: string, title?: string, tag?: string, message: string, is_read: boolean, created_at: string }
 */
const INITIAL_NOTIFICATIONS: NotificationItem[] = [
  {
    id: 1,
    user_id: 101,
    type: "LICENSE_EXTENDED",
    title: "Gia hạn bản quyền thành công: Gói Enterprise Pro 30 ngày",
    message: "HWID A8F2-99B1-74E0-C319 đã gia hạn đến 25/11/2026 không giới hạn tài khoản.",
    is_read: false,
    created_at: new Date(Date.now() - 2 * 3600 * 1000).toISOString(), // 2 giờ trước
  },
  {
    id: 2,
    user_id: 101,
    type: "PROXY_WARNING",
    title: "Proxy 118.69.135.24:8080 phản hồi chậm (>3500ms)",
    tag: "Mạng",
    message: "Độ trễ cao trên Nick 01, khuyến nghị kiểm tra đường truyền hoặc đổi proxy.",
    is_read: true,
    created_at: new Date(Date.now() - 24 * 3600 * 1000).toISOString(), // Hôm qua
  },
  {
    id: 3,
    user_id: null,
    type: "SYSTEM_UPDATE",
    title: "Bản cập nhật Desktop Engine v3.1.2 sẵn sàng",
    tag: "Hệ thống",
    message: "Nâng cấp Meta Antiban Browser Engine Chromium 128 và tối ưu bypass OTP.",
    is_read: true,
    created_at: new Date(Date.now() - 5 * 24 * 3600 * 1000).toISOString(),
  },
  {
    id: 4,
    user_id: 101,
    type: "CAMPAIGN_COMPLETED",
    title: "Tài khoản FB_User_98 đã hoàn thành tạo 5/5 Fanpage",
    tag: "Tự động",
    message: "Chiến dịch hoàn tất, đã phân quyền quản trị viên thành công cho UID 100088921.",
    is_read: true,
    created_at: new Date(Date.now() - 6 * 24 * 3600 * 1000).toISOString(),
  },
  {
    id: 5,
    user_id: 101,
    type: "LICENSE_WARNING",
    title: "Cảnh báo bản quyền sắp hết hạn",
    tag: "Bản quyền",
    message: "Bản quyền phần mềm của bạn còn 3 ngày. Vui lòng liên hệ Admin để gia hạn tiếp tục sử dụng.",
    is_read: true,
    created_at: new Date(Date.now() - 7 * 24 * 3600 * 1000).toISOString(),
  },
  {
    id: 6,
    user_id: null,
    type: "SYSTEM_UPDATE",
    title: "Đồng bộ hóa danh sách proxy thành công",
    tag: "Hệ thống",
    message: "Đã cập nhật 24 proxy IPv4 xoay vòng vào cơ sở dữ liệu cục bộ.",
    is_read: true,
    created_at: new Date(Date.now() - 9 * 24 * 3600 * 1000).toISOString(),
  },
  {
    id: 7,
    user_id: 101,
    type: "ACCOUNT_ALERT",
    title: "Tài khoản FB_Admin_02 phát hiện checkpoint 2FA",
    tag: "Cảnh báo",
    message: "Engine đã tự động trích xuất OTP và giải phóng phiên an toàn.",
    is_read: true,
    created_at: new Date(Date.now() - 10 * 24 * 3600 * 1000).toISOString(),
  },
  {
    id: 8,
    user_id: null,
    type: "SYSTEM_UPDATE",
    title: "Khởi động Local Engine thành công",
    tag: "Khởi tạo",
    message: "Dịch vụ tự động hóa Playwright đã sẵn sàng trên cổng 127.0.0.1:28129.",
    is_read: true,
    created_at: new Date(Date.now() - 11 * 24 * 3600 * 1000).toISOString(),
  },
  {
    id: 9,
    user_id: 101,
    type: "LICENSE_EXTENDED",
    title: "Kích hoạt thiết bị HWID thành công",
    tag: "Bản quyền",
    message: "Thiết bị DESKTOP-MAIN-01 đã được liên kết với giấy phép bản quyền.",
    is_read: true,
    created_at: new Date(Date.now() - 13 * 24 * 3600 * 1000).toISOString(),
  },
  {
    id: 10,
    user_id: null,
    type: "PROXY_WARNING",
    title: "Đã kiểm tra kết nối VPS License Server",
    tag: "Mạng",
    message: "Độ trễ trung bình 24ms, trạng thái máy chủ hoạt động ổn định 100%.",
    is_read: true,
    created_at: new Date(Date.now() - 14 * 24 * 3600 * 1000).toISOString(),
  },
  {
    id: 11,
    user_id: null,
    type: "SYSTEM_UPDATE",
    title: "Bản vá bảo mật Playwright Chromium v128",
    tag: "Hệ thống",
    message: "Đã cập nhật cấu hình Fingerprint chống phát hiện bot Facebook mới nhất.",
    is_read: true,
    created_at: new Date(Date.now() - 16 * 24 * 3600 * 1000).toISOString(),
  },
  {
    id: 12,
    user_id: null,
    type: "SYSTEM_UPDATE",
    title: "Chào mừng bạn đến với FB Page Creator",
    tag: "Hệ thống",
    message: "Bắt đầu bằng việc thêm tài khoản Facebook và cấu hình tạo Fanpage tự động.",
    is_read: true,
    created_at: new Date(Date.now() - 18 * 24 * 3600 * 1000).toISOString(),
  },
];

const ITEMS_PER_PAGE = 8;

export default function NotificationPage() {
  const [notifications, setNotifications] = useState<NotificationItem[]>(INITIAL_NOTIFICATIONS);
  const [activeTab, setActiveTab] = useState<"all" | "unread">("all");
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);

  // Filtered notifications based on active tab
  const filteredNotifications = notifications.filter((item) => {
    if (activeTab === "unread") return !item.is_read;
    return true;
  });

  const totalCount = notifications.length;
  const unreadCount = notifications.filter((item) => !item.is_read).length;

  // Pagination calculation
  const totalPages = Math.ceil(filteredNotifications.length / ITEMS_PER_PAGE) || 1;
  const startIndex = (currentPage - 1) * ITEMS_PER_PAGE;
  const currentNotifications = filteredNotifications.slice(
    startIndex,
    startIndex + ITEMS_PER_PAGE
  );

  // Handler: Mark all as read
  const handleMarkAllRead = () => {
    setNotifications((prev) =>
      prev.map((item) => ({ ...item, is_read: true }))
    );
  };

  // Handler: Toggle single notification read status
  const handleToggleRead = (id: number) => {
    setNotifications((prev) =>
      prev.map((item) =>
        item.id === id ? { ...item, is_read: !item.is_read } : item
      )
    );
  };

  // Handler: Refresh action
  const handleRefresh = () => {
    setIsRefreshing(true);
    setTimeout(() => {
      setIsRefreshing(false);
    }, 600);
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
      <div className="w-full flex flex-col gap-[4px]">
        {currentNotifications.length > 0 ? (
          currentNotifications.map((notification) => (
            <NotificationCard
              key={notification.id}
              notification={notification}
              onToggleRead={handleToggleRead}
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

      {/* 4. Streamlined Footer Pagination */}
      {filteredNotifications.length > 0 && (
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