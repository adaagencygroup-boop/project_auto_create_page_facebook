"use client";

import React, { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useToast } from "@/components/common/Alert";
import { AuthEventData } from "@/types/auth";
import { LockStatusHeader } from "./_components/LockStatusHeader";
import { LockSupportCards } from "./_components/LockSupportCards";
import { LockFooter } from "./_components/LockFooter";

export default function LockAccountPage() {
  const router = useRouter();
  const toast = useToast();
  const [username, setUsername] = useState<string>("");
  const [copiedPhone, setCopiedPhone] = useState(false);
  const [copiedTele, setCopiedTele] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const zaloPhone = "0988.888.247";
  const rawZaloPhone = "0988888247";
  const telegramHandle = "@admin_support";

  useEffect(() => {
    const savedUser =
      localStorage.getItem("locked_username") ||
      localStorage.getItem("username") ||
      "";
    setUsername(savedUser);

    if (!savedUser) return;

    const VPS_BASE =
      process.env.NEXT_PUBLIC_VPS_API_URL || "https://vps-license-server.onrender.com";
    const es = new EventSource(
      `${VPS_BASE}/api/v1/auth/events?username=${encodeURIComponent(savedUser)}`
    );

    es.onmessage = (event) => {
      try {
        const data: AuthEventData = JSON.parse(event.data);
        if (data.action === "approved" || data.action === "unbanned") {
          if (data.access_token) {
            localStorage.setItem("user_token", data.access_token);
            localStorage.setItem("username", savedUser);
            localStorage.removeItem("locked_username");
          }
          toast.success(
            "Tài khoản của bạn đã được mở khóa và kích hoạt lại! Đang vào ứng dụng...",
            "MỞ KHÓA THÀNH CÔNG"
          );
          setTimeout(() => {
            router.push("/dashboard");
          }, 1000);
        } else if (data.action === "pending" || (data as any)?.status === "pending") {
          localStorage.setItem("pending_username", savedUser);
          localStorage.removeItem("locked_username");
          toast.info("Tài khoản của bạn đã được chuyển về trạng thái chờ duyệt! Đang chuyển hướng...", "CHỜ DUYỆT");
          setTimeout(() => {
            router.push("/pending");
          }, 1000);
        }
      } catch (e) {
        console.error("SSE parse error", e);
      }
    };

    return () => {
      es.close();
    };
  }, [router, toast]);

  const handleCopyPhone = () => {
    navigator.clipboard.writeText(rawZaloPhone);
    setCopiedPhone(true);
    toast.success("Đã sao chép số Zalo Hotline: " + zaloPhone, "SAO CHÉP THÀNH CÔNG");
    setTimeout(() => setCopiedPhone(false), 2000);
  };

  const handleCopyTele = () => {
    navigator.clipboard.writeText(telegramHandle);
    setCopiedTele(true);
    toast.success("Đã sao chép Telegram Tag: " + telegramHandle, "SAO CHÉP THÀNH CÔNG");
    setTimeout(() => setCopiedTele(false), 2000);
  };

  const handleManualRefresh = async () => {
    setRefreshing(true);
    const targetUser = username || localStorage.getItem("locked_username") || "";
    if (!targetUser) {
      toast.info("Không tìm thấy thông tin tài khoản cần kiểm tra.", "KIỂM TRA");
      setRefreshing(false);
      return;
    }

    try {
      const VPS_BASE = process.env.NEXT_PUBLIC_VPS_API_URL || "https://vps-license-server.onrender.com";
      const res = await fetch(`${VPS_BASE}/api/v1/auth/me?username=${encodeURIComponent(targetUser)}`);
      if (res.ok) {
        const profile = await res.json();
        if (profile.status === "approved") {
          toast.success("Tài khoản của bạn đã được mở khóa! Đang chuyển đến trang đăng nhập...", "ĐÃ MỞ KHÓA");
          localStorage.removeItem("locked_username");
          setTimeout(() => {
            router.push("/login");
          }, 1000);
          return;
        } else if (profile.status === "pending") {
          toast.info("Tài khoản của bạn đã được chuyển về trạng thái chờ duyệt! Đang chuyển hướng...", "CHỜ DUYỆT");
          localStorage.setItem("pending_username", targetUser);
          localStorage.removeItem("locked_username");
          setTimeout(() => {
            router.push("/pending");
          }, 1000);
          return;
        } else {
          toast.error("Tài khoản vẫn đang bị khóa bởi Quản trị viên hệ thống.", "TÀI KHOẢN KHÓA");
        }
      } else {
        toast.error("Đã kiểm tra máy chủ, tài khoản vẫn đang bị khóa.", "TÀI KHOẢN KHÓA");
      }
    } catch {
      toast.error("Không thể kết nối tới máy chủ bản quyền VPS.", "LỖI KẾT NỐI");
    } finally {
      setTimeout(() => setRefreshing(false), 600);
    }
  };

  return (
    <div className="w-full min-h-screen lg:h-screen flex flex-col justify-between bg-[#51535B] select-none font-jakarta text-white overflow-y-auto">
      {/* Main Content Area */}
      <main className="flex-1 flex flex-col items-center justify-center p-4 sm:p-6 lg:p-8 max-w-[960px] mx-auto w-full my-auto">
        <div className="w-full flex flex-col items-center text-center py-4 lg:py-0">
          <LockStatusHeader />

          <LockSupportCards
            zaloPhone={zaloPhone}
            rawZaloPhone={rawZaloPhone}
            telegramHandle={telegramHandle}
            copiedPhone={copiedPhone}
            copiedTele={copiedTele}
            onCopyPhone={handleCopyPhone}
            onCopyTele={handleCopyTele}
          />
        </div>
      </main>

      {/* Fixed Bottom Footer Bar */}
      <LockFooter
        refreshing={refreshing}
        onRefresh={handleManualRefresh}
      />
    </div>
  );
}

