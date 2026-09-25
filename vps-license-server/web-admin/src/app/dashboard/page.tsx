"use client";

import React, { useState, useEffect } from "react";
import { api, Stats } from "@/lib/api";
import Link from "next/link";
import "./dashboard-home.css";

export default function DashboardOverviewPage() {
  const [stats, setStats] = useState<Stats | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .getStats()
      .then(setStats)
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return <div className="dh-loading">Đang tải thông số tổng quan...</div>;
  }

  const cards = [
    {
      title: "TỔNG SỐ",
      value: stats?.total_users ?? 0,
      icon: "/icons/users-stat-users.svg",
      iconClass: "dh-card-icon--blue",
      valueClass: "dh-card-value--dark",
    },
    {
      title: "ĐANG HOẠT ĐỘNG",
      value: stats?.approved ?? 0,
      icon: "/icons/users-stat-shield.svg",
      iconClass: "dh-card-icon--green",
      valueClass: "dh-card-value--green",
    },
    {
      title: "CHỜ DUYỆT",
      value: stats?.pending ?? 0,
      icon: "/icons/users-stat-pending.svg",
      iconClass: "dh-card-icon--amber",
      valueClass: "dh-card-value--amber",
    },
    {
      title: "ĐÃ KHÓA",
      value: stats?.banned ?? 0,
      icon: "/icons/users-lock.svg",
      iconClass: "dh-card-icon--slate",
      valueClass: "dh-card-value--slate",
    },
    {
      title: "SẮP HẾT HẠN",
      value: stats?.expiring_soon ?? 0,
      icon: "/icons/users-calendar.svg",
      iconClass: "dh-card-icon--rose",
      valueClass: "dh-card-value--rose",
    },
    {
      title: "THÔNG BÁO",
      value: stats?.unread_notifications ?? 0,
      icon: "/icons/users-bell.svg",
      iconClass: "dh-card-icon--blue",
      valueClass: "dh-card-value--blue",
    },
  ];

  return (
    <div className="dh-page">
      <div>
        <h1 className="dh-title">Quản lý Admin</h1>
        <p className="dh-subtitle">
          Báo cáo tình trạng bản quyền và danh sách chờ phê duyệt người dùng.
        </p>
      </div>

      <div className="dh-grid">
        {cards.map((card) => (
          <div key={card.title} className="dh-card">
            <div className={`dh-card-icon ${card.iconClass}`}>
              <img src={card.icon} alt="" />
            </div>
            <div>
              <div className="dh-card-label">{card.title}</div>
              <div className={`dh-card-value ${card.valueClass}`}>
                {card.value.toLocaleString("en-US")}
              </div>
            </div>
          </div>
        ))}
      </div>

      {stats && stats.pending > 0 && (
        <div className="dh-banner">
          <div>
            <h3>Có {stats.pending} tài khoản đang chờ duyệt</h3>
            <p>Khách hàng đã gửi thông tin đăng ký và đang đợi cấp phép sử dụng.</p>
          </div>
          <Link href="/dashboard/users?status=pending" className="dh-banner-btn">
            Duyệt ngay
          </Link>
        </div>
      )}
    </div>
  );
}
