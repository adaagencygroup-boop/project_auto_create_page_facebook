"use client";

import React, { useEffect, useState } from "react";
import { useRouter, usePathname } from "next/navigation";
import Link from "next/link";
import NotificationBell from "@/components/NotificationBell";
import "./dashboard-layout.css";

const NAV = [
  { href: "/dashboard/users", label: "Quản lý người dùng" },
  { href: "/dashboard/admins", label: "Quản lý Admin" },
  { href: "/dashboard/notifications", label: "Nhật ký hoạt động" },
];

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    const token = localStorage.getItem("admin_token");
    if (!token) router.push("/login");
  }, [router]);

  const handleLogout = () => {
    localStorage.removeItem("admin_token");
    router.push("/login");
  };

  return (
    <div className="dash-shell">
      <header className="dash-header">
        <div className="dash-header-inner">
          <div className="dash-header-left">
            <div className="dash-brand">
              <div className="dash-brand-icon">
                <img src="/icons/users-brand-bolt.svg" alt="" />
              </div>
              <span className="dash-brand-title">FB Tool Admin</span>
            </div>

            <nav className="dash-nav">
              {NAV.map((item) => {
                const active =
                  item.href === "/dashboard"
                    ? pathname === "/dashboard"
                    : pathname.startsWith(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`dash-nav-link${active ? " dash-nav-link--active" : ""}`}
                  >
                    {item.label}
                  </Link>
                );
              })}
            </nav>
          </div>

          <div className="dash-header-right">
            <NotificationBell />
            <div className="dash-divider" />
            <div className="dash-profile">
              <button type="button" onClick={() => setMenuOpen((v) => !v)} className="dash-profile-btn">
                <div className="dash-avatar">
                  <img src="/icons/users-avatar.svg" alt="" />
                </div>
                <div className="dash-profile-meta">
                  <span className="dash-profile-name">Super Admin</span>
                  <span className="dash-profile-email">root@fbtool.internal</span>
                </div>
                <img src="/icons/users-chevron-down.svg" alt="" className="dash-profile-chevron" />
              </button>
              {menuOpen && (
                <div className="dash-profile-menu">
                  <button type="button" onClick={handleLogout} className="dash-profile-logout">
                    Đăng xuất
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </header>

      <main className="dash-main">{children}</main>
    </div>
  );
}
