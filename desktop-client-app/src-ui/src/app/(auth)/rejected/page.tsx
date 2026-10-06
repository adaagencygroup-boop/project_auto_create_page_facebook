"use client";

import React, { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useToast } from "@/components/common/Alert";
import { AuthEventData } from "@/types/auth";
import { RejectedStatusHeader } from "./_components/RejectedStatusHeader";
import { RejectedSupportCards } from "./_components/RejectedSupportCards";
import { RejectedFooter } from "./_components/RejectedFooter";

export default function RejectedPage() {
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
      localStorage.getItem("rejected_username") ||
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
            localStorage.removeItem("rejected_username");
          }
          toast.success(
            "Tài khoản của bạn đã được Quản trị viên kích hoạt lại! Đang vào ứng dụng...",
            "KÍCH HOẠT THÀNH CÔNG"
          );
          setTimeout(() => {
            router.push("/dashboard");
          }, 1000);
        } else if (data.action === "pending" || (data as any)?.status === "pending") {
          localStorage.setItem("pending_username", savedUser);
          localStorage.removeItem("rejected_username");
          toast.info("Tài khoản của bạn đã được chuyển về trạng thái chờ duyệt! Đang chuyển hướng...", "CHỜ DUYỆT");
          setTimeout(() => {
            router.push("/pending");
          }, 1000);
        } else if (data.action === "banned" || (data as any)?.status === "banned") {
          localStorage.setItem("locked_username", savedUser);
          localStorage.removeItem("rejected_username");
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
    const targetUser = username || localStorage.getItem("rejected_username") || "";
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
          toast.success("Tài khoản đã được phê duyệt! Đang chuyển đến trang đăng nhập...", "ĐÃ ĐƯỢC DUYỆT");
          localStorage.removeItem("rejected_username");
          setTimeout(() => {
            router.push("/login");
          }, 1000);
          return;
        } else if (profile.status === "pending") {
          toast.info("Tài khoản đã được chuyển về trạng thái chờ duyệt! Đang chuyển hướng...", "CHỜ DUYỆT");
          localStorage.setItem("pending_username", targetUser);
          localStorage.removeItem("rejected_username");
          setTimeout(() => {
            router.push("/pending");
          }, 1000);
          return;
        } else if (profile.status === "banned" || profile.status === "locked") {
          toast.error("Tài khoản của bạn đã bị khóa! Đang chuyển hướng...", "TÀI KHOẢN KHÓA");
          localStorage.setItem("locked_username", targetUser);
          localStorage.removeItem("rejected_username");
          setTimeout(() => {
            router.push("/lock-account");
          }, 1000);
          return;
        } else {
          toast.error("Tài khoản vẫn đang ở trạng thái bị từ chối phê duyệt.", "BỊ TỪ CHỐI");
        }
      } else {
        toast.info("Đã kiểm tra máy chủ, tài khoản vẫn ở trạng thái bị từ chối.", "BỊ TỪ CHỐI");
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
      <div className="flex-1 flex flex-col items-center justify-center p-4 sm:p-6 lg:p-8 max-w-4xl mx-auto w-full my-auto">
        <div className="w-full bg-[#162032]/90 border border-[#2B3954] backdrop-blur-md rounded-3xl p-6 sm:p-8 lg:p-10 shadow-[0_20px_50px_rgba(0,0,0,0.6)] flex flex-col items-center">
          <RejectedStatusHeader />
          <RejectedSupportCards
            zaloPhone={zaloPhone}
            rawZaloPhone={rawZaloPhone}
            telegramHandle={telegramHandle}
            copiedPhone={copiedPhone}
            copiedTele={copiedTele}
            onCopyPhone={handleCopyPhone}
            onCopyTele={handleCopyTele}
          />
        </div>
      </div>

      {/* Footer Navigation Bar */}
      <RejectedFooter
        refreshing={refreshing}
        onRefresh={handleManualRefresh}
      />
    </div>
  );
}
