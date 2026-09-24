"use client";

import React, { useState, useEffect } from "react";
import { api, Stats } from "@/lib/api";
import { Users, Clock, CheckCircle, Ban, ShieldAlert, Bell, ArrowRight } from "lucide-react";
import Link from "next/link";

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
    return (
      <div className="flex items-center justify-center min-h-[400px] text-gray-400 text-sm">
        Đang tải thông số tổng quan...
      </div>
    );
  }

  const statCards = [
    {
      title: "Tổng Khách Hàng",
      value: stats?.total_users ?? 0,
      icon: Users,
      color: "from-blue-500/10 to-indigo-500/10 text-blue-400 border-blue-500/20",
    },
    {
      title: "Chờ Duyệt Kích Hoạt",
      value: stats?.pending ?? 0,
      icon: Clock,
      color: "from-amber-500/10 to-orange-500/10 text-amber-400 border-amber-500/20",
    },
    {
      title: "Đang Hoạt Động",
      value: stats?.approved ?? 0,
      icon: CheckCircle,
      color: "from-emerald-500/10 to-teal-500/10 text-emerald-400 border-emerald-500/20",
    },
    {
      title: "Tài Khoản Đã Khóa",
      value: stats?.banned ?? 0,
      icon: Ban,
      color: "from-red-500/10 to-rose-500/10 text-red-400 border-red-500/20",
    },
    {
      title: "Sắp Hết Hạn (<=3 ngày)",
      value: stats?.expiring_soon ?? 0,
      icon: ShieldAlert,
      color: "from-purple-500/10 to-pink-500/10 text-purple-400 border-purple-500/20",
    },
    {
      title: "Thông Báo Chưa Đọc",
      value: stats?.unread_notifications ?? 0,
      icon: Bell,
      color: "from-cyan-500/10 to-sky-500/10 text-cyan-400 border-cyan-500/20",
    },
  ];

  return (
    <div className="space-y-8">
      <div>
        <h2 className="text-2xl font-extrabold text-white tracking-tight">Tổng Quan Hệ Thống</h2>
        <p className="text-xs text-gray-400 mt-1">
          Báo cáo tình trạng bản quyền và danh sách chờ phê duyệt người dùng VPS
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {statCards.map((card, idx) => {
          const Icon = card.icon;
          return (
            <div
              key={idx}
              className={`p-6 rounded-2xl bg-gradient-to-br ${card.color} border backdrop-blur-sm relative overflow-hidden transition-all hover:scale-[1.02]`}
            >
              <div className="flex items-center justify-between mb-4">
                <span className="text-xs font-semibold uppercase tracking-wider opacity-80">
                  {card.title}
                </span>
                <Icon className="w-6 h-6 opacity-90" />
              </div>
              <div className="text-4xl font-extrabold text-white tracking-tight">{card.value}</div>
            </div>
          );
        })}
      </div>

      {/* Quick Action Banner */}
      {stats && stats.pending > 0 && (
        <div className="p-6 rounded-2xl bg-gradient-to-r from-amber-950/40 via-amber-900/20 to-gray-900 border border-amber-800/50 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <div className="p-3 rounded-xl bg-amber-500/20 text-amber-400 border border-amber-500/30 animate-pulse">
              <Clock className="w-6 h-6" />
            </div>
            <div>
              <h3 className="font-bold text-white text-base">Có {stats.pending} tài khoản đang chờ bạn duyệt!</h3>
              <p className="text-xs text-amber-300/80 mt-0.5">Khách hàng đã gửi thông tin đăng ký và đang đợi cấp phép sử dụng.</p>
            </div>
          </div>
          <Link
            href="/dashboard/users?status=pending"
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-gray-950 font-bold text-xs shadow-lg shadow-amber-500/20 transition-all shrink-0"
          >
            <span>Duyệt Ngay</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      )}
    </div>
  );
}
