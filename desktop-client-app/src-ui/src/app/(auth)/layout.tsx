"use client";

import React, { useEffect, useState } from "react";
import { useRouter, usePathname } from "next/navigation";
import { isTokenValid, getAuthToken, getAuthUser } from "@/lib/auth";

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const [isChecking, setIsChecking] = useState<boolean>(true);

  useEffect(() => {
    const token = getAuthToken();
    const user = getAuthUser();

    // Guest Guard: Nếu người dùng đã có token hợp lệ trên máy
    // Tự động chuyển thẳng vào Dashboard, chặn mở lại trang Login/Register
    if (token && user && isTokenValid(token)) {
      if (pathname !== "/pending" && pathname !== "/lock-account" && pathname !== "/expired") {
        window.location.replace("/dashboard");
        return;
      }
    }

    setIsChecking(false);
  }, [pathname, router]);

  // Hiển thị màn hình chờ tối giản trong lúc kiểm tra phiên để tránh nhấp nháy form
  if (isChecking) {
    return (
      <div className="min-h-screen w-screen flex items-center justify-center bg-[#0D1117] text-[#C1C6D6] select-none">
        <div className="w-7 h-7 rounded-full border-2 border-t-transparent border-[#4B8EFF] animate-spin" />
      </div>
    );
  }

  return <>{children}</>;
}
