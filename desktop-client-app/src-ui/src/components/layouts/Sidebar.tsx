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
import { clearAuthSession } from "@/lib/auth";

interface SidebarProps {
  className?: string;
}

export default function Sidebar({ className = "" }: SidebarProps) {
  const pathname = usePathname();
  const router = useRouter();

  const [username, setUsername] = useState<string>("Nguyễn Văn A");
  const [isSettingsOpen, setIsSettingsOpen] = useState<boolean>(false);
  const [isLogoutConfirmOpen, setIsLogoutConfirmOpen] = useState<boolean>(false);
  const settingsRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const storedUser = localStorage.getItem("username");
    if (storedUser && storedUser.trim()) {
      setUsername(storedUser);
    }
  }, []);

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
        className={`w-[256px] min-h-screen h-full shrink-0 flex flex-col justify-between p-[16px] select-none ${className}`}
        style={{
          background: "linear-gradient(360deg, #2F313A 0%, #6D6F77 100%)",
        }}
      >
        {/* Container (width: 224px, height: 214px, gap: 16px) */}
        <div className="w-[224px] h-[214px] flex flex-col gap-[16px]">
          {/* Brand App Header (width: 224px, height: 44px, padding: 0 0 8px, gap: 8px) */}
          <div className="flex flex-row items-center pb-[8px] gap-[8px] w-[224px] h-[44px]">
            {/* Logo Background (36px x 36px) */}
            <div
              className="w-[36px] h-[36px] rounded-[12px] flex items-center justify-center relative shrink-0"
              style={{
                background: "linear-gradient(45deg, #005BC0 0%, #4B8EFF 100%)",
                boxShadow:
                  "0px 10px 15px -3px rgba(75, 142, 255, 0.2), 0px 4px 6px -4px rgba(75, 142, 255, 0.2)",
              }}
            >
              <span
                className="text-[18px] font-bold leading-[26px] text-[#080E19]"
                style={{ fontFamily: "'Be Vietnam Pro', sans-serif" }}
              >
                f
              </span>
            </div>

            <div className="flex flex-col w-[109.86px] h-[34px]">
              <span
                className="text-[13px] font-semibold text-[#DDE2F3] tracking-[0.13px] leading-[18px]"
                style={{ fontFamily: "'Inter', sans-serif" }}
              >
                FB Page Creator
              </span>
              <div className="flex flex-row items-center gap-[6px] w-[109.86px] h-[16px]">
                <span className="w-[6px] h-[6px] rounded-full bg-[#7BD0FF]"></span>
                <span
                  className="text-[11px] font-semibold text-[#8B90A0] tracking-[0.55px] leading-[16px]"
                  style={{ fontFamily: "'Inter', sans-serif" }}
                >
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
                  className={`flex flex-row items-center px-[16px] py-[8px] gap-[8px] w-[224px] h-[34px] rounded-[12px] text-[13px] tracking-[0.13px] transition-all duration-200 ${
                    isActive
                      ? "bg-[#4B8EFF] text-[#00285C] font-medium shadow-[0px_4px_16px_rgba(75,142,255,0.3)]"
                      : "text-[#C1C6D6] font-medium hover:bg-white/10 hover:text-white"
                  }`}
                  style={{ fontFamily: "'Inter', sans-serif" }}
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
          {/* Settings Popover Menu (Ảnh 3) */}
          {isSettingsOpen && (
            <div
              className="absolute bottom-[54px] right-0 w-44 rounded-[14px] p-1.5 shadow-2xl backdrop-blur-md z-50 animate-fadeIn border border-[#2E3748]"
              style={{ background: "#202530" }}
            >
              <button
                type="button"
                onClick={() => {
                  setIsSettingsOpen(false);
                  router.push("/profile");
                }}
                className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-[13px] font-medium text-[#DDE2F3] hover:bg-[#2B3547] transition-colors text-left cursor-pointer"
                style={{ fontFamily: "'Inter', sans-serif" }}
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
                className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-[13px] font-medium text-[#DDE2F3] hover:text-red-400 hover:bg-[#2B3547] transition-colors text-left cursor-pointer"
                style={{ fontFamily: "'Inter', sans-serif" }}
              >
                <LogOut className="w-4 h-4 text-[#C1C6D6] hover:text-red-400" />
                <span>Đăng xuất</span>
              </button>
            </div>
          )}

          {/* Overlay (width: 224px, height: 50px, padding: 8px, gap: 8px) */}
          <div
            className="w-[224px] h-[50px] p-[8px] rounded-[12px] flex flex-row justify-between items-center shadow-[0px_4px_12px_rgba(0,0,0,0.25)] backdrop-blur-[6px]"
            style={{ background: "rgba(36, 42, 54, 0.6)" }}
          >
            <div className="flex flex-row items-center gap-[8px] w-[136px] h-[33.5px]">
              <div className="w-[32px] h-[32px] rounded-full bg-[#ADC6FF] flex items-center justify-center shrink-0">
                <User className="w-[12px] h-[12px] text-[#002E69]" />
              </div>
              <div className="w-[96px] h-[33.5px] flex flex-col justify-center">
                <div
                  className="font-semibold text-[13px] text-[#DDE2F3] tracking-[0.13px] truncate max-w-[91.7px] leading-[18px]"
                  style={{ fontFamily: "'Inter', sans-serif" }}
                  title={username}
                >
                  {username}
                </div>
                <div className="flex flex-row items-center gap-[4px] leading-[16px]">
                  <span className="w-[4.75px] h-[6px] rounded-full bg-[#4EDEA3]"></span>
                  <span
                    className="text-[12px] font-medium text-[#4EDEA3] tracking-[0.24px] whitespace-nowrap"
                    style={{ fontFamily: "'Inter', sans-serif" }}
                  >
                    Active License
                  </span>
                </div>
              </div>
            </div>

            <div className="flex flex-row items-center gap-[4px] shrink-0">
              {/* Button Bell (width: 31.76px, height: 34px, padding: 8px) */}
              <div className="relative w-[31.76px] h-[34px] p-[8px] flex items-center justify-center">
                <Bell className="w-[15.76px] h-[18px] text-[#64748B] hover:text-[#DDE2F3] transition-colors cursor-pointer" />
                <span className="absolute top-[6px] right-[6px] w-[8px] h-[8px] rounded-full bg-[#F43F5E] shadow-[0px_0px_0px_2px_#FFFFFF]"></span>
              </div>

              {/* Button Settings (width: 27.08px, height: 33px) */}
              <button
                type="button"
                onClick={() => setIsSettingsOpen((prev) => !prev)}
                className="w-[27.08px] h-[33px] p-[6px] rounded-[8px] hover:bg-white/10 transition-colors text-[#C1C6D6] hover:text-white cursor-pointer flex items-center justify-center"
                title="Cài đặt"
              >
                <Settings className="w-[15.07px] h-[15px]" />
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
