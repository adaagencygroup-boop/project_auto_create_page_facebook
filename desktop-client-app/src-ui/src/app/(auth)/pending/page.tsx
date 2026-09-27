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
      process.env.NEXT_PUBLIC_VPS_API_URL || "http://localhost:8000";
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

  const handleManualRefresh = () => {
    setRefreshing(true);
    toast.info("Đang kiểm tra lại trạng thái giấy phép trên máy chủ...", "LÀM MỚI");
    setTimeout(() => {
      setRefreshing(false);
    }, 1200);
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

