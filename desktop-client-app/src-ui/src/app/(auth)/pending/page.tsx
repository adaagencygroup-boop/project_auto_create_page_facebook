"use client";

import React, { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useToast } from "@/components/common/Alert";
import { AuthEventData } from "@/types/auth";
import { PendingStatusHeader } from "./_components/PendingStatusHeader";
import { PendingSupportCards } from "./_components/PendingSupportCards";
import { PendingFooter } from "./_components/PendingFooter";

export default function PendingPage() {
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
      localStorage.getItem("pending_username") ||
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
        if (data.action === "approved") {
          if (data.access_token) {
            localStorage.setItem("user_token", data.access_token);
            localStorage.setItem("username", savedUser);
            localStorage.removeItem("pending_username");
          }
          toast.success(
            "Tài khoản của bạn đã được Quản trị viên kích hoạt thành công! Đang vào ứng dụng...",
            "KÍCH HOẠT THÀNH CÔNG"
          );
          setTimeout(() => {
            router.push("/dashboard");
          }, 1000);
        } else if (data.action === "rejected" || (data as any)?.status === "rejected") {
          localStorage.setItem("rejected_username", savedUser);
          localStorage.removeItem("pending_username");
          toast.error("Tài khoản của bạn đã bị từ chối! Đang chuyển hướng...", "TÀI KHOẢN TỪ CHỐI");
          setTimeout(() => {
            router.push("/rejected");
          }, 1000);
        } else if (data.action === "banned" || (data as any)?.status === "banned") {
          localStorage.setItem("locked_username", savedUser);
          localStorage.removeItem("pending_username");
          toast.error("Tài khoản của bạn đã bị khóa! Đang chuyển hướng...", "TÀI KHOẢN KHÓA");
          setTimeout(() => {
            router.push("/lock-account");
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
    const targetUser = username || localStorage.getItem("pending_username") || "";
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
          toast.success("Tài khoản của bạn đã được phê duyệt! Đang chuyển đến trang đăng nhập...", "ĐÃ ĐƯỢC DUYỆT");
          localStorage.removeItem("pending_username");
          setTimeout(() => {
            router.push("/login");
          }, 1000);
          return;
        } else if (profile.status === "rejected") {
          toast.error("Tài khoản của bạn đã bị từ chối! Đang chuyển hướng...", "TÀI KHOẢN TỪ CHỐI");
          localStorage.setItem("rejected_username", targetUser);
          localStorage.removeItem("pending_username");
          setTimeout(() => {
            router.push("/rejected");
          }, 1000);
          return;
        } else if (profile.status === "banned" || profile.status === "locked") {
          toast.error("Tài khoản của bạn đã bị khóa! Đang chuyển hướng...", "TÀI KHOẢN KHÓA");
          localStorage.setItem("locked_username", targetUser);
          localStorage.removeItem("pending_username");
          setTimeout(() => {
            router.push("/lock-account");
          }, 1000);
          return;
        } else {
          toast.info("Tài khoản vẫn đang trong trạng thái chờ Quản trị viên phê duyệt.", "CHỜ DUYỆT");
        }
      } else {
        toast.info("Đã kiểm tra máy chủ, tài khoản vẫn đang chờ duyệt.", "CHỜ DUYỆT");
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
          <PendingStatusHeader />

          <PendingSupportCards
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
      <PendingFooter
        refreshing={refreshing}
        onRefresh={handleManualRefresh}
      />
    </div>
  );
}

