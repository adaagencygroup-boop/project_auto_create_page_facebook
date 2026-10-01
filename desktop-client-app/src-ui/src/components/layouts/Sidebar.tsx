"use client";

import React, { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard,
  Users,
  Wand2,
  History,
  User,
  LogOut,
  Bell,
  Settings,
} from "lucide-react";
import ConfirmDialog from "@/components/common/ConfirmDialog";
import { clearAuthSession, getAuthToken, getAuthUser } from "@/lib/auth";
import { vpsApi } from "@/lib/api_client";

interface SidebarProps {
  className?: string;
}

export default function Sidebar({ className = "" }: SidebarProps) {
  const pathname = usePathname();
  const router = useRouter();

  const [username, setUsername] = useState<string>("User");
  const [status, setStatus] = useState<string>("approved");
  const [daysRemaining, setDaysRemaining] = useState<number | null>(() => {
    if (typeof window !== "undefined") {
      const saved = localStorage.getItem("user_days_remaining");
      if (saved !== null) {
        const n = parseInt(saved, 10);
        if (!isNaN(n)) return n;
      }
    }
    return null;
  });
  const [unreadCount, setUnreadCount] = useState<number>(0);
  const [isSettingsOpen, setIsSettingsOpen] = useState<boolean>(false);
  const [isLogoutConfirmOpen, setIsLogoutConfirmOpen] = useState<boolean>(false);
  const settingsRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const storedUser = getAuthUser();
    const token = getAuthToken();
    if (storedUser && storedUser.trim()) {
      setUsername(storedUser);
    }
    const cachedStatus = localStorage.getItem("user_status");
    if (cachedStatus) {
      setStatus(cachedStatus);
    }

    if (storedUser && token) {
      vpsApi
        .getMyProfile(storedUser, token)
        .then((profile) => {
          if (profile?.status) {
            setStatus(profile.status);
            localStorage.setItem("user_status", profile.status);
          }
          if (typeof profile?.days_remaining === "number") {
            setDaysRemaining(profile.days_remaining);
            localStorage.setItem("user_days_remaining", String(profile.days_remaining));
          }
          if (profile?.expired_at) {
            localStorage.setItem("user_expired_at", profile.expired_at);
          }
        })
        .catch(() => {
          // Keep cached or default
        });
    }

    // Listen to realtime VPS events from layout.tsx
    const handleRealtimeEvent = (event: Event) => {
      const customEvent = event as CustomEvent;
      const data = customEvent.detail;
      if (!data) return;

      const s = (data as any)?.status || (data as any)?.extra?.status;

      if (data.action === "banned" || s === "banned") {
        setStatus("banned");
        localStorage.setItem("user_status", "banned");
      } else if (data.action === "pending" || s === "pending") {
        setStatus("pending");
        localStorage.setItem("user_status", "pending");
      } else if (data.action === "expired" || s === "expired") {
        setStatus("expired");
        localStorage.setItem("user_status", "expired");
        setDaysRemaining(0);
        localStorage.setItem("user_days_remaining", "0");
      } else if (data.action === "approved" || data.action === "unbanned" || data.action === "extended") {
        const approvedStatus = s || "approved";
        setStatus(approvedStatus);
        localStorage.setItem("user_status", approvedStatus);
        if (storedUser && token) {
          vpsApi.getMyProfile(storedUser, token).then((profile) => {
            if (typeof profile?.days_remaining === "number") {
              setDaysRemaining(profile.days_remaining);
              localStorage.setItem("user_days_remaining", String(profile.days_remaining));
            }
          }).catch(() => {});
        }
      } else if (data.action === "updated" && s) {
        setStatus(s);
        localStorage.setItem("user_status", s);
      }
    };

    window.addEventListener("vps_realtime_event", handleRealtimeEvent);
    return () => {
      window.removeEventListener("vps_realtime_event", handleRealtimeEvent);
    };
  }, []);

  // Sync unread notification count
  useEffect(() => {
    // 1. Initial cached value from localStorage
    try {
      const cached = localStorage.getItem("pageforge_unread_notifications_count");
      if (cached !== null) {
        const num = parseInt(cached, 10);
        if (!isNaN(num) && num >= 0) {
          setUnreadCount(num);
        }
      }
    } catch {}

    // 2. Fetch fresh unread count from VPS API
    const fetchUnread = async () => {
      try {
        const user = getAuthUser();
        const token = getAuthToken();
        if (user && token) {
          const list = await vpsApi.getNotifications(user, token, true);
          if (Array.isArray(list)) {
            const count = list.filter((item: any) => !item.is_read).length;
            setUnreadCount(count);
            localStorage.setItem("pageforge_unread_notifications_count", String(count));
          }
        }
      } catch (err) {
        // silent fail on offline/network error
      }
    };

    fetchUnread();

    // 3. Listen to notifications_updated (triggered by Notification page)
    const handleNotificationsUpdated = (e: Event) => {
      const customEvent = e as CustomEvent;
      if (typeof customEvent.detail?.unreadCount === "number") {
        setUnreadCount(customEvent.detail.unreadCount);
      } else {
        fetchUnread();
      }
    };

    // 4. Listen to realtime event from SSE
    const handleRealtimeEvent = () => {
      fetchUnread();
    };

    window.addEventListener("notifications_updated", handleNotificationsUpdated);
    window.addEventListener("vps_realtime_event", handleRealtimeEvent);

    // 5. Periodic polling every 60 seconds
    const interval = setInterval(fetchUnread, 60000);

    return () => {
      window.removeEventListener("notifications_updated", handleNotificationsUpdated);
      window.removeEventListener("vps_realtime_event", handleRealtimeEvent);
      clearInterval(interval);
    };
  }, []);

  const getStatusDisplay = (userStatus: string) => {
    switch (userStatus?.toLowerCase()) {
      case "approved":
      case "active":
        if (daysRemaining !== null && daysRemaining <= 3 && daysRemaining > 0) {
          return {
            label: `Còn ${daysRemaining} ngày`,
            tooltip: `Bản quyền sắp hết hạn (còn ${daysRemaining} ngày)`,
            textColor: "text-[#FCD34D]",
            dotColor: "bg-[#FCD34D] shadow-[0_0_6px_#FCD34D]",
          };
        }
        return {
          label: "Đã duyệt",
          tooltip: "Tài khoản đang hoạt động bình thường",
          textColor: "text-[#4EDEA3]",
          dotColor: "bg-[#4EDEA3]",
        };
      case "expired":
        return {
          label: "Hết hạn",
          tooltip: "Bản quyền tài khoản đã hết hạn",
          textColor: "text-[#FF8477]",
          dotColor: "bg-[#FF8477]",
        };
      case "pending":
        return {
          label: "Chờ duyệt",
          tooltip: "Tài khoản đang chờ duyệt",
          textColor: "text-[#F59E0B]",
          dotColor: "bg-[#F59E0B]",
        };
      case "banned":
      default:
        return {
          label: "Đã khóa",
          tooltip: "Tài khoản đã bị khóa",
          textColor: "text-[#FFB4AB]",
          dotColor: "bg-[#FFB4AB]",
        };
    }
  };

  const statusDisplay = getStatusDisplay(status);

  // Close popover when clicking outside
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (settingsRef.current && !settingsRef.current.contains(event.target as Node)) {
        setIsSettingsOpen(false);
      }
    }
    if (isSettingsOpen) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [isSettingsOpen]);

  const handleLogout = () => {
    setIsLogoutConfirmOpen(false);
    clearAuthSession(true);
  };

  const navItems = [
    {
      href: "/dashboard",
      label: "Bảng điều khiển",
      icon: LayoutDashboard,
      iconSize: 15,
    },
    {
      href: "/accounts",
      label: "Tài khoản Facebook",
      icon: Users,
      iconSize: 16,
    },
    {
      href: "/creator",
      label: "Tạo Fanpage",
      icon: Wand2,
      iconSize: 16,
    },
    {
      href: "/history",
      label: "Lịch sử",
      icon: History,
      iconSize: 15,
    },
  ];

  return (
    <>
      <aside
        className={`w-[256px] min-h-screen h-full shrink-0 flex flex-col justify-between p-[16px] select-none bg-sidebar-grad ${className}`}
      >
        {/* Container (width: 224px, height: 214px, gap: 16px) */}
        <div className="w-[224px] h-[214px] flex flex-col gap-[16px]">
          {/* Brand App Header (width: 224px, height: 44px, padding: 0 0 8px, gap: 8px) */}
          <div className="flex flex-row items-center pb-[8px] gap-[8px] w-[224px] h-[44px]">
            {/* Logo Background (36px x 36px) */}
            <div className="w-[36px] h-[36px] rounded-[12px] flex items-center justify-center relative shrink-0 bg-brand-logo">
              <span className="text-[18px] font-bold leading-[26px] text-[#080E19] font-vietnam">
                f
              </span>
            </div>

            <div className="flex flex-col w-[109.86px] h-[34px]">
              <span className="text-[13px] font-semibold text-[#DDE2F3] tracking-[0.13px] leading-[18px] font-inter">
                FB Page Creator
              </span>
              <div className="flex flex-row items-center gap-[6px] w-[109.86px] h-[16px]">
                <span className="w-[6px] h-[6px] rounded-full bg-[#7BD0FF]"></span>
                <span className="text-[11px] font-semibold text-[#8B90A0] tracking-[0.55px] leading-[16px] font-inter">
                  v3.1.0 Enterprise
                </span>
              </div>
            </div>
          </div>

          {/* Navigation Menu (width: 224px, height: 154px, gap: 6px) */}
          <nav className="flex flex-col gap-[6px] w-[224px] h-[154px]">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive =
                pathname === item.href ||
                (item.href !== "/dashboard" && pathname.startsWith(item.href));

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`flex flex-row items-center px-[16px] py-[8px] gap-[8px] w-[224px] h-[34px] rounded-[12px] text-[13px] tracking-[0.13px] transition-all duration-200 font-inter ${
                    isActive
                      ? "bg-[#4B8EFF] text-[#00285C] font-medium shadow-[0px_4px_16px_rgba(75,142,255,0.3)]"
                      : "text-[#C1C6D6] font-medium hover:bg-white/10 hover:text-white"
                  }`}
                >
                  <Icon
                    style={{
                      width: `${item.iconSize}px`,
                      height: `${item.iconSize}px`,
                      color: isActive ? "#00285C" : "#C1C6D6",
                    }}
                    className="shrink-0"
                  />
                  <span className="truncate">{item.label}</span>
                </Link>
              );
            })}
          </nav>
        </div>

        {/* User Profile & Status Footer (width: 224px, height: 66px, padding: 16px 0 0) */}
        <div className="relative pt-[16px] w-[224px] h-[66px]" ref={settingsRef}>
          {/* Settings Popover Menu */}
          {isSettingsOpen && (
            <div className="absolute bottom-[54px] right-0 w-44 rounded-[14px] p-1.5 shadow-2xl backdrop-blur-md z-50 animate-fadeIn border border-[#2E3748] bg-[#202530]">
              <button
                type="button"
                onClick={() => {
                  setIsSettingsOpen(false);
                  router.push("/profile");
                }}
                className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-[13px] font-medium text-[#DDE2F3] hover:bg-[#2B3547] transition-colors text-left cursor-pointer font-inter"
              >
                <User className="w-4 h-4 text-[#C1C6D6]" />
                <span>Xem hồ sơ</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setIsSettingsOpen(false);
                  setIsLogoutConfirmOpen(true);
                }}
                className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-[13px] font-medium text-[#DDE2F3] hover:text-red-400 hover:bg-[#2B3547] transition-colors text-left cursor-pointer font-inter"
              >
                <LogOut className="w-4 h-4 text-[#C1C6D6] hover:text-red-400" />
                <span>Đăng xuất</span>
              </button>
            </div>
          )}

          {/* Overlay (width: 224px, height: 50px, padding: 8px, gap: 8px) */}
          <div className="w-[224px] h-[50px] p-[8px] rounded-[12px] flex flex-row justify-between items-center shadow-[0px_4px_12px_rgba(0,0,0,0.25)] glass-panel overflow-hidden">
            <div className="flex flex-row items-center gap-[8px] min-w-0 flex-1 h-[34px]">
              <div className="w-[32px] h-[32px] rounded-full bg-[#ADC6FF] flex items-center justify-center shrink-0">
                <User className="w-[12px] h-[12px] text-[#002E69]" />
              </div>
              <div className="min-w-0 flex-1 flex flex-col justify-center overflow-hidden pr-1">
                <div
                  className="font-semibold text-[13px] text-[#DDE2F3] tracking-[0.13px] truncate leading-[18px] font-inter"
                  title={username}
                >
                  {username}
                </div>
                <div
                  className="flex flex-row items-center gap-[4px] leading-[16px] min-w-0"
                  title={statusDisplay.tooltip || statusDisplay.label}
                >
                  <span className={`w-[6px] h-[6px] rounded-full shrink-0 ${statusDisplay.dotColor}`}></span>
                  <span className={`text-[12px] font-medium ${statusDisplay.textColor} tracking-[0.24px] truncate font-inter`}>
                    {statusDisplay.label}
                  </span>
                </div>
              </div>
            </div>

            <div className="flex flex-row items-center gap-[2px] shrink-0">
              {/* Button Bell (width: 30px, height: 34px) */}
              <Link
                href="/notification"
                className={`relative w-[30px] h-[34px] p-[6px] flex items-center justify-center rounded-[8px] transition-colors shrink-0 ${
                  pathname === "/notification"
                    ? "bg-white/15 text-[#ADC6FF]"
                    : "hover:bg-white/10 text-[#64748B] hover:text-[#DDE2F3]"
                }`}
                title={unreadCount > 0 ? `Có ${unreadCount} thông báo chưa đọc` : "Xem thông báo"}
              >
                <Bell
                  className={`w-[15px] h-[16px] transition-colors ${
                    pathname === "/notification" ? "text-[#ADC6FF]" : "currentColor"
                  }`}
                />
                {unreadCount > 0 && (
                  <span
                    data-testid="notification-unread-dot"
                    className="absolute top-[5px] right-[5px] w-[7px] h-[7px] rounded-full bg-[#F43F5E] shadow-[0px_0px_0px_2px_#FFFFFF] animate-pulse"
                  />
                )}
              </Link>

              {/* Button Settings (width: 28px, height: 33px) */}
              <button
                type="button"
                onClick={() => setIsSettingsOpen((prev) => !prev)}
                className="w-[28px] h-[33px] p-[6px] rounded-[8px] hover:bg-white/10 transition-colors text-[#C1C6D6] hover:text-white cursor-pointer flex items-center justify-center shrink-0"
                title="Cài đặt"
              >
                <Settings className="w-[15px] h-[15px]" />
              </button>
            </div>
          </div>
        </div>
      </aside>

      {/* Confirm Logout Dialog */}
      <ConfirmDialog
        isOpen={isLogoutConfirmOpen}
        onClose={() => setIsLogoutConfirmOpen(false)}
        onConfirm={handleLogout}
        title="Xác nhận đăng xuất"
        description="Bạn có chắc chắn muốn đăng xuất khỏi tài khoản FB Page Creator không?"
        confirmText="Đăng xuất"
        cancelText="Hủy bỏ"
        variant="danger"
      />
    </>
  );
}

