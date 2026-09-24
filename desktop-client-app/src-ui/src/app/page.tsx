"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

export default function DesktopRootPage() {
  const router = useRouter();

  useEffect(() => {
    const token = localStorage.getItem("user_token");
    if (token) {
      router.replace("/dashboard/accounts");
    } else {
      router.replace("/login");
    }
  }, [router]);

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#0d1117] text-gray-400 text-xs">
      Đang chuyển hướng...
    </div>
  );
}
