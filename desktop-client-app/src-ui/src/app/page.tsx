"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { isTokenValid, getAuthToken, clearAuthSession } from "@/lib/auth";

export default function DesktopRootPage() {
  const router = useRouter();

  useEffect(() => {
    const token = getAuthToken();
    if (token && isTokenValid(token)) {
      router.replace("/dashboard");
    } else {
      clearAuthSession(true);
    }
  }, [router]);

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#0d1117] text-gray-400 text-xs">
      Đang chuyển hướng...
    </div>
  );
}
